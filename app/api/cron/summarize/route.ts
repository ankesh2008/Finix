import { NextRequest, NextResponse } from 'next/server'
import { verifyCronSecret } from '@/lib/cron-guard'
import { createSupabaseAdminClient } from '@/lib/supabase/server'
import { summarizeCluster } from '@/lib/ai/provider'
import type { TrendCluster, ClusterInput } from '@/types'

/**
 * GET /api/cron/summarize
 *
 * Triggered by Vercel Cron 30 minutes after ingestion.
 * Finds clusters that:
 *   - Have no AI summary yet (ai_generated_at IS NULL), OR
 *   - Have been updated since their last summary (last_updated_at > ai_generated_at)
 * Generates summaries using Gemini Flash-Lite with Groq fallback.
 * Protected by CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const unauthorized = verifyCronSecret(request)
  if (unauthorized) return unauthorized

  const supabase = createSupabaseAdminClient()

  // Find clusters needing summarization (max 20 per run to control costs)
  const { data: clusters, error } = await supabase
    .from('trend_clusters')
    .select('*')
    .eq('is_active', true)
    .or('ai_generated_at.is.null,last_updated_at.gt.ai_generated_at')
    .order('trend_score', { ascending: false })
    .limit(20)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!clusters || clusters.length === 0) {
    return NextResponse.json({ ok: true, summarized: 0, message: 'No clusters to summarize' })
  }

  let summarized = 0
  let failed = 0

  for (const cluster of clusters as TrendCluster[]) {
    try {
      // Load articles for this cluster
      const { data: articleMaps } = await supabase
        .from('article_cluster_map')
        .select(`
          articles (
            title,
            cleaned_text,
            published_at,
            feed_sources ( name )
          )
        `)
        .eq('cluster_id', cluster.id)
        .limit(10)

      if (!articleMaps || articleMaps.length === 0) continue

      // Build niche label
      const { data: niche } = await supabase
        .from('niches')
        .select('label')
        .eq('id', cluster.niche_id)
        .single()

      const articles = (articleMaps as unknown as Array<{
        articles: {
          title: string
          cleaned_text: string | null
          published_at: string | null
          feed_sources: { name: string } | null
        } | null
      }>)
        .map((m) => m.articles)
        .filter((a): a is NonNullable<typeof a> => a !== null)
        .map((a) => ({
          title: a.title,
          source: a.feed_sources?.name ?? 'Unknown',
          published_at: a.published_at ?? new Date().toISOString(),
          summary: (a.cleaned_text ?? '').slice(0, 300),
        }))

      const input: ClusterInput = {
        articles,
        niche: niche?.label ?? 'Technology',
      }

      const output = await summarizeCluster(input)

      // Write summary + content ideas to DB
      await supabase
        .from('trend_clusters')
        .update({
          title: output.cluster_title,
          summary: output.summary,
          key_insights: output.key_insights,
          ai_generated_at: new Date().toISOString(),
        })
        .eq('id', cluster.id)

      // Upsert content ideas
      const ideaRows = [
        { cluster_id: cluster.id, idea_type: 'linkedin',   content: output.content_ideas.linkedin,   model_used: 'gemini-2.0-flash-lite' },
        { cluster_id: cluster.id, idea_type: 'newsletter', content: output.content_ideas.newsletter, model_used: 'gemini-2.0-flash-lite' },
        { cluster_id: cluster.id, idea_type: 'youtube',    content: output.content_ideas.youtube,    model_used: 'gemini-2.0-flash-lite' },
      ]

      await supabase.from('content_ideas').upsert(ideaRows, {
        onConflict: 'cluster_id,idea_type',
        ignoreDuplicates: false,
      })

      summarized++
    } catch (err) {
      console.error(`[Cron/Summarize] Cluster ${cluster.id} failed:`, err)
      failed++
    }
  }

  return NextResponse.json({ ok: true, summarized, failed })
}
