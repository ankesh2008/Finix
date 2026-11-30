import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import { generateReadyPost } from '@/lib/ai/post-generator'
import { saveReadyPost } from '@/lib/supabase/content-ideas'
import { z } from 'zod'
import type { Platform, Tone } from '@/lib/ai/post-generator'

/**
 * POST /api/post
 *
 * Generate a full ready-to-copy post for a given cluster + platform + tone.
 * Caches the result in content_ideas.ready_post to avoid regenerating on
 * every click. Force-regenerate with { force: true }.
 *
 * Body: { cluster_id, platform, tone, force? }
 * Response: { text, platform, tone, character_count, model_used, cached }
 */

const PostSchema = z.object({
  cluster_id: z.string().uuid(),
  platform:   z.enum(['linkedin', 'newsletter', 'youtube']),
  tone:       z.enum(['professional', 'casual', 'bold']).default('professional'),
  force:      z.boolean().optional().default(false),
})

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try { body = await request.json() }
  catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = PostSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 })
  }

  const { cluster_id, platform, tone, force } = parsed.data

  // Check cache first (only for default professional tone unless force=true)
  if (!force && tone === 'professional') {
    const { data: cached, error: cacheErr } = await supabase
      .from('content_ideas')
      .select('ready_post, model_used, ready_post_generated_at')
      .eq('cluster_id', cluster_id)
      .eq('idea_type', platform)
      .not('ready_post', 'is', null)
      .maybeSingle()

    if (!cacheErr && cached?.ready_post) {
      return NextResponse.json({
        text:            cached.ready_post,
        platform,
        tone,
        character_count: cached.ready_post.length,
        model_used:      cached.model_used ?? 'cached',
        cached:          true,
      })
    }
  }

  // Load cluster data
  const { data: cluster, error: clErr } = await supabase
    .from('trend_clusters')
    .select('id, title, summary, key_insights, niche_id, is_active')
    .eq('id', cluster_id)
    .single()

  if (clErr || !cluster || !cluster.is_active) {
    return NextResponse.json({ error: 'Cluster not found' }, { status: 404 })
  }

  if (!cluster.title || !cluster.summary) {
    return NextResponse.json({ error: 'Cluster not yet summarised — try again shortly' }, { status: 422 })
  }

  // Load articles with their URLs for source attribution
  const { data: maps } = await supabase
    .from('article_cluster_map')
    .select('articles(title, url, feed_sources(name))')
    .eq('cluster_id', cluster_id)
    .limit(8)

  type ArtRow = { title: string; url: string; feed_sources: { name: string } | null }
  const articles = ((maps ?? []) as unknown as Array<{ articles: ArtRow | null }>)
    .map(m => m.articles)
    .filter((a): a is ArtRow => a !== null)
    .map(a => ({ title: a.title, url: a.url, source: a.feed_sources?.name ?? 'Unknown' }))

  // Load niche label
  const { data: niche } = await supabase
    .from('niches')
    .select('label, slug')
    .eq('id', cluster.niche_id)
    .single()

  // Generate
  let result
  try {
    result = await generateReadyPost({
      cluster_title: cluster.title,
      summary:       cluster.summary,
      key_insights:  Array.isArray(cluster.key_insights) ? cluster.key_insights : [],
      articles,
      platform:      platform as Platform,
      tone:          tone as Tone,
      niche:         niche?.label ?? 'Technology',
    })
  } catch (err) {
    console.error('[Post] Generation failed:', err)
    return NextResponse.json({ error: 'Post generation failed — try again' }, { status: 503 })
  }

  // Cache result via admin (bypasses RLS), preserving any existing short content angle
  const admin = createSupabaseAdminClient()
  await saveReadyPost(admin, {
    cluster_id,
    idea_type: platform,
    text: result.text,
    model_used: result.model_used,
  })

  return NextResponse.json({ ...result, cached: false })
}
