import { scorePostOpportunity } from '@/lib/scoring/post-opportunity'
import type { PostOpportunityInput } from '@/lib/scoring/post-opportunity'

const base: PostOpportunityInput = {
  trend_score: 72,
  article_count: 8,
  source_count: 5,
  recency_hours: 3,
  articles_last_24h: 8,
  articles_prior_24h: 2,
  topic_text: 'OpenAI raises $6B in funding round led by Thrive Capital',
  niche_slug: 'ai',
}

describe('scorePostOpportunity', () => {
  it('returns a score between 0 and 100', () => {
    const { post_score } = scorePostOpportunity(base)
    expect(post_score).toBeGreaterThanOrEqual(0)
    expect(post_score).toBeLessThanOrEqual(100)
  })

  it('returns urgency "now" for a fresh, fast-moving story', () => {
    const { urgency } = scorePostOpportunity(base)
    expect(urgency).toBe('now')
  })

  it('returns urgency "fading" for an old story', () => {
    const { urgency } = scorePostOpportunity({ ...base, recency_hours: 72, articles_last_24h: 0 })
    expect(urgency).toBe('fading')
  })

  it('returns urgency "soon" for a 30h old story with moderate growth', () => {
    const { urgency } = scorePostOpportunity({
      ...base,
      recency_hours: 30,
      articles_last_24h: 3,
      articles_prior_24h: 2,
    })
    expect(urgency).toBe('soon')
  })

  it('picks linkedin for a funding/business story', () => {
    const { best_platform } = scorePostOpportunity({
      ...base,
      topic_text: 'Startup raises $50M Series B funding round led by a16z for enterprise growth strategy',
    })
    expect(best_platform).toBe('linkedin')
  })

  it('picks newsletter for a research/analysis story', () => {
    const { best_platform } = scorePostOpportunity({
      ...base,
      topic_text: 'Weekly analysis report: climate data findings and policy research breakdown',
      niche_slug: 'climate-tech',
    })
    expect(best_platform).toBe('newsletter')
  })

  it('picks youtube for a tutorial/demo story', () => {
    const { best_platform } = scorePostOpportunity({
      ...base,
      topic_text: 'How to build a full-stack app with AI: step-by-step tutorial and demo walkthrough',
    })
    expect(best_platform).toBe('youtube')
  })

  it('gives a higher score to a fresher story vs a stale one', () => {
    const fresh = scorePostOpportunity({ ...base, recency_hours: 2 })
    const stale = scorePostOpportunity({ ...base, recency_hours: 60 })
    expect(fresh.post_score).toBeGreaterThan(stale.post_score)
  })

  it('populates all signals fields', () => {
    const { signals } = scorePostOpportunity(base)
    expect(signals).toHaveProperty('velocity_score')
    expect(signals).toHaveProperty('source_diversity')
    expect(signals).toHaveProperty('recency_hours')
    expect(signals).toHaveProperty('audience_fit')
  })

  it('is deterministic', () => {
    expect(scorePostOpportunity(base)).toEqual(scorePostOpportunity(base))
  })

  it('handles zero articles gracefully', () => {
    const result = scorePostOpportunity({
      ...base,
      article_count: 0,
      source_count: 0,
      articles_last_24h: 0,
      articles_prior_24h: 0,
    })
    expect(result.post_score).toBeGreaterThanOrEqual(0)
  })

  it('includes a non-empty reason string', () => {
    const { reason } = scorePostOpportunity(base)
    expect(typeof reason).toBe('string')
    expect(reason.length).toBeGreaterThan(20)
  })
})
