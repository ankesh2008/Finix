import { NextResponse } from 'next/server'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'
import { runIngestionPipeline } from '@/lib/ingestion/pipeline'
import { scoreNicheClusters } from '@/lib/scoring/scorer'
import { summarizeClusterWithMeta } from '@/lib/ai/provider'
import { upsertContentIdeas } from '@/lib/supabase/content-ideas'
import type { ClusterInput, Niche, TrendCluster } from '@/types'

/**
 * POST /api/sync
 *
 * On-demand sync for the authenticated user's subscribed niches:
 *   1. Ingests latest RSS + Currents articles, embeds & clusters them
 *   2. Re-scores all active clusters in those niches (decaying stale scores)
 *   3. Summarizes top unsummarized / updated clusters (via Groq for speed)
 */
export async function POST() {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: userNiches, error: unErr } = await supabase
    .from('user_niches')
    .select('niche_id')
    .eq('user_id', user.id)

  if (unErr) {
    return NextResponse.json({ error: unErr.message }, { status: 500 })
  }

  if (!userNiches || userNiches.length === 0) {
    return NextResponse.json(
      { error: 'Please select at least one niche first.' },
      { status: 400 }
    )
  }

  const admin = createSupabaseAdminClient()
  const nicheIds = userNiches.map((n) => n.niche_id)

  const { data: niches, error: nichesErr } = await admin
    .from('niches')
    .select('*')
    .in('id', nicheIds)
    .eq('is_active', true)

  if (nichesErr || !niches) {
    return NextResponse.json({ error: nichesErr?.message ?? 'Failed to load niches' }, { status: 500 })
  }

  // 1. Run ingestion pipeline for subscribed niches
  const ingestResults = await Promise.all(
    (niches as Niche[]).map((niche) => runIngestionPipeline(niche))
  )

  const articlesFetched = ingestResults.reduce((sum, r) => sum + r.articles_fetched, 0)
  const articlesNew = ingestResults.reduce((sum, r) => sum + r.articles_new, 0)
  const clustersUpdated = ingestResults.reduce((sum, r) => sum + r.clusters_updated, 0)

  // 2. Re-score clusters so stale stories decay and fresh news rises
  const scoredCounts = await Promise.all(
    nicheIds.map((id) => scoreNicheClusters(admin, id))
  )
  const clustersScored = scoredCounts.reduce((sum, c) => sum + c, 0)

  // 3. Summarize top unsummarized/updated clusters (or clusters missing title)
  const { data: toSummarize } = await admin
    .from('trend_clusters')
    .select('*')
    .in('niche_id', nicheIds)
    .eq('is_active', true)
    .or('ai_generated_at.is.null,title.is.null,last_updated_at.gt.ai_generated_at')
    .order('trend_score', { ascending: false })
    .limit(10)

  const nicheLabelMap = Object.fromEntries(
    (niches as Niche[]).map((n) => [n.id, n.label])
  )

  let summarized = 0
  for (const cluster of (toSummarize ?? []) as TrendCluster[]) {
    try {
      const { data: articleMaps } = await admin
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
        .limit(8)

      const articles = ((articleMaps ?? []) as unknown as Array<{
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

      if (articles.length === 0) continue

      const input: ClusterInput = {
        articles,
        niche: nicheLabelMap[cluster.niche_id ?? 0] ?? 'Technology',
      }

      const { output, model_used } = await summarizeClusterWithMeta(input, {
        forceProvider: 'groq',
      })

      await admin
        .from('trend_clusters')
        .update({
          title: output.cluster_title,
          summary: output.summary,
          key_insights: output.key_insights,
          ai_generated_at: new Date().toISOString(),
        })
        .eq('id', cluster.id)

      await upsertContentIdeas(admin, [
        { cluster_id: cluster.id, idea_type: 'linkedin',   content: output.content_ideas.linkedin,   model_used },
        { cluster_id: cluster.id, idea_type: 'newsletter', content: output.content_ideas.newsletter, model_used },
        { cluster_id: cluster.id, idea_type: 'youtube',    content: output.content_ideas.youtube,    model_used },
      ])

      summarized++
    } catch (err) {
      console.error(`[Sync] Summarize cluster ${cluster.id} failed:`, err)
    }
  }

  return NextResponse.json({
    ok: true,
    articles_fetched: articlesFetched,
    articles_new: articlesNew,
    clusters_updated: clustersUpdated,
    clusters_scored: clustersScored,
    summarized,
  })
}
