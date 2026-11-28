/**
 * Post Opportunity Scoring
 *
 * Deterministic — no AI involved.
 * Answers three questions:
 *   1. How good is this trend to post about right now? (post_score 0–100)
 *   2. What platform fits best?
 *   3. Is the window opening, peak, or closing?
 *
 * Platform fit heuristics (topic-keyword based):
 *   LinkedIn  — business, funding, careers, enterprise, regulation, strategy
 *   YouTube   — tutorial, how-to, review, deep-dive, visual, demo, build
 *   Newsletter — research, analysis, policy, long-form, weekly, report
 */

export interface PostOpportunityInput {
  trend_score: number
  article_count: number
  source_count: number
  /** Hours since the most recent article in this cluster */
  recency_hours: number
  /** Articles added in the last 24 hours */
  articles_last_24h: number
  /** Articles added in the prior 24 hours (24–48h ago) */
  articles_prior_24h: number
  /** Cluster title + summary concatenated — used for platform fit */
  topic_text: string
  niche_slug: string
}

export interface PostOpportunityOutput {
  post_score: number
  urgency: 'now' | 'soon' | 'fading'
  best_platform: 'linkedin' | 'newsletter' | 'youtube'
  reason: string
  signals: {
    velocity_score: number
    source_diversity: number
    recency_hours: number
    audience_fit: number
  }
}

// ── Platform keyword maps ────────────────────────────────────────

const LINKEDIN_KEYWORDS = [
  'funding', 'raises', 'launch', 'hire', 'layoff', 'ipo', 'acquisition',
  'partnership', 'enterprise', 'regulation', 'policy', 'strategy', 'career',
  'startup', 'ceo', 'leadership', 'revenue', 'growth', 'business', 'market',
  'investment', 'series', 'valuation', 'breach', 'compliance', 'gdpr',
]

const YOUTUBE_KEYWORDS = [
  'how to', 'tutorial', 'review', 'demo', 'build', 'install', 'setup',
  'guide', 'explained', 'deep dive', 'hands on', 'vs ', 'benchmark',
  'performance', 'test', 'showcase', 'walkthrough', 'video', 'watch',
]

const NEWSLETTER_KEYWORDS = [
  'research', 'analysis', 'report', 'study', 'data', 'survey', 'findings',
  'update', 'weekly', 'roundup', 'digest', 'trend', 'forecast', 'outlook',
  'insight', 'breakdown', 'explained', 'why', 'what it means', 'implications',
]

// Niche → default platform when no strong keyword match
const NICHE_DEFAULT_PLATFORM: Record<string, 'linkedin' | 'newsletter' | 'youtube'> = {
  'ai':            'linkedin',
  'cybersecurity': 'newsletter',
  'startups':      'linkedin',
  'web3':          'newsletter',
  'climate-tech':  'newsletter',
  'marketing':     'linkedin',
}

function countKeywordMatches(text: string, keywords: string[]): number {
  const lower = text.toLowerCase()
  return keywords.filter(k => lower.includes(k)).length
}

function bestPlatform(
  topicText: string,
  nicheSlug: string
): { platform: 'linkedin' | 'newsletter' | 'youtube'; fit: number } {
  const li = countKeywordMatches(topicText, LINKEDIN_KEYWORDS)
  const yt = countKeywordMatches(topicText, YOUTUBE_KEYWORDS)
  const nl = countKeywordMatches(topicText, NEWSLETTER_KEYWORDS)

  const total = li + yt + nl
  if (total === 0) {
    return {
      platform: NICHE_DEFAULT_PLATFORM[nicheSlug] ?? 'linkedin',
      fit: 0.5,
    }
  }

  const scores = { linkedin: li, youtube: yt, newsletter: nl }
  const best = (Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0]) as
    'linkedin' | 'newsletter' | 'youtube'

  return { platform: best, fit: Math.min(1, scores[best] / total) }
}

function velocityScore(articlesLast24h: number, recencyHours: number): number {
  // Articles per hour in a 24h window, normalised to 0–1 (saturates at 5/hr)
  const perHour = recencyHours < 1 ? articlesLast24h : articlesLast24h / Math.min(recencyHours, 24)
  return Math.min(1, perHour / 5)
}

function urgencyLabel(
  recencyHours: number,
  velocity: number,
  growthRatio: number
): 'now' | 'soon' | 'fading' {
  if (recencyHours <= 6 && velocity > 0.3) return 'now'
  if (recencyHours <= 24 && growthRatio >= 1) return 'now'
  if (recencyHours <= 48) return 'soon'
  return 'fading'
}

function buildReason(
  urgency: 'now' | 'soon' | 'fading',
  platform: 'linkedin' | 'newsletter' | 'youtube',
  sourceCount: number,
  recencyHours: number,
  velocity: number
): string {
  const platformLabel = { linkedin: 'LinkedIn', newsletter: 'newsletter', youtube: 'YouTube' }[platform]
  const timeLabel = recencyHours < 2 ? 'in the last hour'
    : recencyHours < 24 ? `${Math.round(recencyHours)}h ago`
    : `${Math.round(recencyHours / 24)}d ago`

  if (urgency === 'now') {
    return `This story is breaking — ${sourceCount} source${sourceCount !== 1 ? 's' : ''} covered it, with the latest update ${timeLabel}. Posting on ${platformLabel} now puts you ahead of the conversation.`
  }
  if (urgency === 'soon') {
    return `Coverage is building across ${sourceCount} source${sourceCount !== 1 ? 's' : ''} (last update ${timeLabel}). The window to post on ${platformLabel} before saturation is open for another day or two.`
  }
  return `This story peaked ${timeLabel}. It still has ${platformLabel} value as a recap or analysis piece, but the first-mover advantage has passed.`
}

// ── Main export ──────────────────────────────────────────────────

export function scorePostOpportunity(
  input: PostOpportunityInput
): PostOpportunityOutput {
  const velocity = velocityScore(input.articles_last_24h, input.recency_hours)

  const sourceDiversity = input.article_count > 0
    ? Math.min(1, input.source_count / input.article_count)
    : 0

  const growthRatio = input.articles_prior_24h > 0
    ? input.articles_last_24h / input.articles_prior_24h
    : input.articles_last_24h > 0 ? 2 : 0

  const { platform, fit: audienceFit } = bestPlatform(input.topic_text, input.niche_slug)

  const urgency = urgencyLabel(input.recency_hours, velocity, growthRatio)

  // Post score: weighted combination
  // trend_score already encodes recency + source + growth, so we use it as a base
  // and layer in audience fit and velocity
  const base = input.trend_score / 100  // normalise to 0–1
  const postScore = Math.round(
    (base * 0.50 + velocity * 0.25 + audienceFit * 0.15 + sourceDiversity * 0.10) * 100 * 100
  ) / 100

  const reason = buildReason(urgency, platform, input.source_count, input.recency_hours, velocity)

  return {
    post_score: Math.min(100, postScore),
    urgency,
    best_platform: platform,
    reason,
    signals: {
      velocity_score:   Math.round(velocity * 100) / 100,
      source_diversity: Math.round(sourceDiversity * 100) / 100,
      recency_hours:    Math.round(input.recency_hours * 10) / 10,
      audience_fit:     Math.round(audienceFit * 100) / 100,
    },
  }
}
