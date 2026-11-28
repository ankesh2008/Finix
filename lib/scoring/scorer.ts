import type { SupabaseClient } from '@supabase/supabase-js'
import { calculateTrendScore } from './trend-score'

/**
 * Recalculate trend scores for all active clusters in a niche.
 * Called by the /api/cron/score route after ingestion and summarization.
 */
export async function scoreNicheClusters(
  supabase: SupabaseClient,
  nicheId: number
): Promise<number> {
  const { data: clusters, error } = await supabase
    .from('trend_clusters')
    .select('id, first_seen_at, last_updated_at, article_count, source_count')
    .eq('niche_id', nicheId)
    .eq('is_active', true)

  if (error || !clusters) {
    console.error('[Scorer] Failed to load clusters:', error?.message)
    return 0
  }

  const now = Date.now()
  let scored = 0

  for (const cluster of clusters) {
    // Calculate hours since last update
    const lastUpdated = new Date(cluster.last_updated_at).getTime()
    const hoursSinceLastArticle = (now - lastUpdated) / (1000 * 60 * 60)

    // Count articles added in last 24h vs prior 24h
    const oneDayAgo = new Date(now - 24 * 60 * 60 * 1000).toISOString()
    const twoDaysAgo = new Date(now - 48 * 60 * 60 * 1000).toISOString()

    const { count: articlesLast24h } = await supabase
      .from('article_cluster_map')
      .select('article_id', { count: 'exact', head: true })
      .eq('cluster_id', cluster.id)

    // Simplified: use article_count and source_count from cluster table
    // In production, refine with actual 24h window queries
    const { score, breakdown } = calculateTrendScore({
      hoursSinceLastArticle,
      distinctSourceCount: cluster.source_count ?? 1,
      articlesLast24h: cluster.article_count ?? 1,
      articlesPrior24h: Math.max(0, (cluster.article_count ?? 1) - 1),
      avgSimilarity: 0.8,   // default until per-cluster avg is computed
      totalArticles: cluster.article_count ?? 1,
    })

    const { error: updateError } = await supabase
      .from('trend_clusters')
      .update({
        trend_score: score,
        score_breakdown: breakdown,
      })
      .eq('id', cluster.id)

    if (!updateError) scored++
  }

  return scored
}
