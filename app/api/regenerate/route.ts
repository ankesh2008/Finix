import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import { summarizeClusterWithMeta } from '@/lib/ai/provider'
import { upsertContentIdeas } from '@/lib/supabase/content-ideas'
import { z } from 'zod'
import type { ClusterInput } from '@/types'

/**
 * POST /api/regenerate
 *
 * On-demand regeneration of a cluster summary + content ideas.
 * Uses Groq (sub-second, safe within Vercel Hobby 10s timeout).
 *
 * Body: { cluster_id: string }
 */

const RegenerateSchema = z.object({
  cluster_id: z.string().uuid(),
})

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = RegenerateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid cluster_id' }, { status: 400 })
  }

  const { cluster_id } = parsed.data

  // Load cluster + its articles
  const { data: cluster, error: clusterError } = await supabase
    .from('trend_clusters')
    .select('id, niche_id, is_active')
    .eq('id', cluster_id)
    .single()

  if (clusterError || !cluster) {
    return NextResponse.json({ error: 'Cluster not found' }, { status: 404 })
  }

  const { data: articleMaps } = await supabase
    .from('article_cluster_map')
    .select(`
      articles (
        title, cleaned_text, published_at,
        feed_sources ( name )
      )
    `)
    .eq('cluster_id', cluster_id)
    .limit(10)

  const { data: niche } = await supabase
    .from('niches')
    .select('label')
    .eq('id', cluster.niche_id)
    .single()

  const articles = ((articleMaps as unknown as Array<{
    articles: {
      title: string
      cleaned_text: string | null
      published_at: string | null
      feed_sources: { name: string } | null
    } | null
  }>) ?? [])
    .map((m) => m.articles)
    .filter((a): a is NonNullable<typeof a> => a !== null)
    .map((a) => ({
      title: a.title,
      source: a.feed_sources?.name ?? 'Unknown',
      published_at: a.published_at ?? new Date().toISOString(),
      summary: (a.cleaned_text ?? '').slice(0, 300),
    }))

  if (articles.length === 0) {
    return NextResponse.json({ error: 'No articles found for cluster' }, { status: 422 })
  }

  const input: ClusterInput = {
    articles,
    niche: niche?.label ?? 'Technology',
  }

  let output
  let modelUsed
  try {
    // Force Groq for on-demand — sub-second, safe within 10s timeout
    const result = await summarizeClusterWithMeta(input, { forceProvider: 'groq' })
    output = result.output
    modelUsed = result.model_used
  } catch (err) {
    console.error('[Regenerate] Failed:', err)
    return NextResponse.json({ error: 'AI generation failed' }, { status: 503 })
  }

  // Write to DB using service role (bypasses RLS for write)
  const admin = createSupabaseAdminClient()

  await admin
    .from('trend_clusters')
    .update({
      title: output.cluster_title,
      summary: output.summary,
      key_insights: output.key_insights,
      ai_generated_at: new Date().toISOString(),
    })
    .eq('id', cluster_id)

  await upsertContentIdeas(admin, [
    { cluster_id, idea_type: 'linkedin',   content: output.content_ideas.linkedin,   model_used: modelUsed },
    { cluster_id, idea_type: 'newsletter', content: output.content_ideas.newsletter, model_used: modelUsed },
    { cluster_id, idea_type: 'youtube',    content: output.content_ideas.youtube,    model_used: modelUsed },
  ])

  return NextResponse.json({ ok: true, output })
}
