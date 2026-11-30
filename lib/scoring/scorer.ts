import type { SupabaseClient } from '@supabase/supabase-js'
import { calculateTrendScore } from './trend-score'
import { scorePostOpportunity } from './post-opportunity'

/**
 * Recalculate trend scores and post opportunity metadata for all active clusters in a niche.
 * Called by the /api/cron/score route after ingestion and summarization.
 */
export async function scoreNicheClusters(
  supabase: SupabaseClient,
  nicheId: number
): Promise<number> {
  const [{ data: niche }, { data: clusters, error }] = await Promise.all([
    supabase.from('niches').select('slug').eq('id', nicheId).single(),
    supabase
      .from('trend_clusters')
      .select('id, title, summary, first_seen_at, last_updated_at, article_count, source_count')
      .eq('niche_id', nicheId)
      .eq('is_active', true),
  ])

  if (error || !clusters) {
    console.error('[Scorer] Failed to load clusters:', error?.message)
    return 0
  }

  const now = Date.now()
  const oneDayAgoMs = now - 24 * 60 * 60 * 1000
  const twoDaysAgoMs = now - 48 * 60 * 60 * 1000
  const nicheSlug = niche?.slug ?? 'ai'
  let scored = 0

  for (const cluster of clusters) {
    const { data: maps } = await supabase
      .from('article_cluster_map')
      .select('similarity, articles(published_at)')
      .eq('cluster_id', cluster.id)

    type MapRow = {
      similarity: number | null
      articles: { published_at: string | null } | null
    }
    const rows = (maps ?? []) as unknown as MapRow[]

    let latestArticleMs = new Date(cluster.last_updated_at).getTime()
    let articlesLast24h = 0
    let articlesPrior24h = 0
    let simSum = 0
    let simCount = 0

    for (const row of rows) {
      if (typeof row.similarity === 'number') {
        simSum += row.similarity
        simCount++
      }
      const pub = row.articles?.published_at
      if (pub) {
        const pubMs = new Date(pub).getTime()
        if (!Number.isNaN(pubMs)) {
          if (pubMs > latestArticleMs) latestArticleMs = pubMs
          if (pubMs >= oneDayAgoMs) articlesLast24h++
          else if (pubMs >= twoDaysAgoMs) articlesPrior24h++
        }
      }
    }

    const hoursSinceLastArticle = Math.max(0, (now - latestArticleMs) / (1000 * 60 * 60))
    const avgSimilarity = simCount > 0 ? simSum / simCount : 0.8

    const { score, breakdown } = calculateTrendScore({
      hoursSinceLastArticle,
      distinctSourceCount: cluster.source_count ?? 1,
      articlesLast24h,
      articlesPrior24h,
      avgSimilarity,
      totalArticles: cluster.article_count ?? rows.length,
    })

    const postOpp = scorePostOpportunity({
      trend_score: score,
      article_count: cluster.article_count ?? rows.length,
      source_count: cluster.source_count ?? 1,
      recency_hours: hoursSinceLastArticle,
      articles_last_24h: articlesLast24h,
      articles_prior_24h: articlesPrior24h,
      topic_text: `${cluster.title ?? ''} ${cluster.summary ?? ''}`,
      niche_slug: nicheSlug,
    })

    let { error: updateError } = await supabase
      .from('trend_clusters')
      .update({
        trend_score: score,
        score_breakdown: breakdown,
        post_opportunity: postOpp,
      })
      .eq('id', cluster.id)

    // Fallback if migration 004/005 (post_opportunity column) hasn't been applied yet
    if (updateError && updateError.message.includes('post_opportunity')) {
      const retry = await supabase
        .from('trend_clusters')
        .update({
          trend_score: score,
          score_breakdown: breakdown,
        })
        .eq('id', cluster.id)
      updateError = retry.error
    }

    if (!updateError) scored++
  }

  return scored
}
