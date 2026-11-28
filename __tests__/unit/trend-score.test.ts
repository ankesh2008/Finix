import { calculateTrendScore } from '@/lib/scoring/trend-score'
import type { ScoreInput } from '@/lib/scoring/trend-score'

describe('calculateTrendScore', () => {
  const baseInput: ScoreInput = {
    hoursSinceLastArticle: 2,
    distinctSourceCount: 5,
    articlesLast24h: 10,
    articlesPrior24h: 5,
    avgSimilarity: 0.85,
    totalArticles: 15,
  }

  it('returns a score between 0 and 100', () => {
    const { score } = calculateTrendScore(baseInput)
    expect(score).toBeGreaterThanOrEqual(0)
    expect(score).toBeLessThanOrEqual(100)
  })

  it('gives a high score for a fresh, multi-source, growing trend', () => {
    const { score } = calculateTrendScore(baseInput)
    expect(score).toBeGreaterThan(60)
  })

  it('gives a lower score for old articles', () => {
    const old = { ...baseInput, hoursSinceLastArticle: 120 }
    const fresh = { ...baseInput, hoursSinceLastArticle: 1 }
    expect(calculateTrendScore(old).score).toBeLessThan(calculateTrendScore(fresh).score)
  })

  it('gives a lower score for fewer distinct sources', () => {
    const few = { ...baseInput, distinctSourceCount: 1 }
    const many = { ...baseInput, distinctSourceCount: 10 }
    expect(calculateTrendScore(few).score).toBeLessThan(calculateTrendScore(many).score)
  })

  it('gives a high growth score when no prior articles exist (new trend)', () => {
    const newTrend = { ...baseInput, articlesPrior24h: 0, articlesLast24h: 5 }
    const { breakdown } = calculateTrendScore(newTrend)
    expect(breakdown.growth).toBe(1.0)
  })

  it('gives zero growth when no recent articles', () => {
    const noGrowth = { ...baseInput, articlesLast24h: 0 }
    const { breakdown } = calculateTrendScore(noGrowth)
    expect(breakdown.growth).toBe(0)
  })

  it('returns a score_breakdown with all four components', () => {
    const { breakdown } = calculateTrendScore(baseInput)
    expect(breakdown).toHaveProperty('recency')
    expect(breakdown).toHaveProperty('source_count')
    expect(breakdown).toHaveProperty('growth')
    expect(breakdown).toHaveProperty('relevance')
  })

  it('all breakdown components are between 0 and 1', () => {
    const { breakdown } = calculateTrendScore(baseInput)
    for (const value of Object.values(breakdown)) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })

  it('handles zero similarity gracefully', () => {
    const { score } = calculateTrendScore({ ...baseInput, avgSimilarity: 0 })
    expect(score).toBeGreaterThanOrEqual(0)
  })

  it('is deterministic — same input always produces the same score', () => {
    const a = calculateTrendScore(baseInput)
    const b = calculateTrendScore(baseInput)
    expect(a.score).toBe(b.score)
  })
})
