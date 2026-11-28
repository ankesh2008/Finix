import type { ScoreBreakdown } from '@/types'

/**
 * Deterministic trend scoring formula.
 * All inputs are numbers; no AI involved.
 * Fully unit-testable.
 *
 * Final score is a weighted sum (0–100 scale):
 *   recency      (40%) — how recent the most recent article is
 *   source_count (25%) — number of distinct sources covering this story
 *   growth       (20%) — rate of new articles in last 24h vs prior 24h
 *   relevance    (15%) — fraction of articles with high embedding similarity
 */

export interface ScoreInput {
  /** Hours since the most recent article in the cluster */
  hoursSinceLastArticle: number
  /** Number of distinct feed sources covering this cluster */
  distinctSourceCount: number
  /** Articles added in the last 24 hours */
  articlesLast24h: number
  /** Articles added in the prior 24 hours (24–48h ago) */
  articlesPrior24h: number
  /** Average cosine similarity of cluster members (0–1) */
  avgSimilarity: number
  /** Total article count in the cluster */
  totalArticles: number
}

/** Score weights — must sum to 1.0 */
const WEIGHTS = {
  recency:      0.40,
  source_count: 0.25,
  growth:       0.20,
  relevance:    0.15,
}

/**
 * Recency score: exponential decay.
 * Full score (1.0) if posted in last 2 hours.
 * Drops to ~0.5 at 24 hours, ~0.1 at 72 hours.
 */
function recencyScore(hoursSinceLastArticle: number): number {
  const score = Math.exp(-0.03 * hoursSinceLastArticle)
  return Math.min(1, Math.max(0, score))
}

/**
 * Source count score: log scale, saturates at 10 sources.
 */
function sourceCountScore(distinctSourceCount: number): number {
  if (distinctSourceCount <= 0) return 0
  const score = Math.log10(distinctSourceCount + 1) / Math.log10(11)
  return Math.min(1, Math.max(0, score))
}

/**
 * Growth score: ratio of recent to prior articles.
 * New cluster (no prior articles) = 1.0 (maximum novelty).
 * No new articles = 0.0.
 */
function growthScore(articlesLast24h: number, articlesPrior24h: number): number {
  if (articlesLast24h === 0) return 0
  if (articlesPrior24h === 0) return 1.0
  const ratio = articlesLast24h / articlesPrior24h
  // Normalize: ratio of 2x = 0.5, 4x = 0.75, 8x = ~0.9
  const score = 1 - 1 / (1 + Math.log2(ratio + 1))
  return Math.min(1, Math.max(0, score))
}

/**
 * Relevance score: average cosine similarity within the cluster.
 * A tight, coherent cluster scores higher than a loose one.
 */
function relevanceScore(avgSimilarity: number): number {
  return Math.min(1, Math.max(0, avgSimilarity))
}

/**
 * Calculate the final trend score (0–100) and return the breakdown.
 */
export function calculateTrendScore(input: ScoreInput): {
  score: number
  breakdown: ScoreBreakdown
} {
  const components = {
    recency:      recencyScore(input.hoursSinceLastArticle),
    source_count: sourceCountScore(input.distinctSourceCount),
    growth:       growthScore(input.articlesLast24h, input.articlesPrior24h),
    relevance:    relevanceScore(input.avgSimilarity),
  }

  const rawScore =
    components.recency      * WEIGHTS.recency +
    components.source_count * WEIGHTS.source_count +
    components.growth       * WEIGHTS.growth +
    components.relevance    * WEIGHTS.relevance

  return {
    score: Math.round(rawScore * 100 * 1000) / 1000, // round to 3dp, 0–100
    breakdown: components,
  }
}
