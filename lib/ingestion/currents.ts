import { cleanContent, normalizeDate, sanitizeUrl, isValidRawArticle } from './normalizer'
import type { FeedSource, RawArticle } from '@/types'

const CURRENTS_BASE = 'https://api.currentsapi.services/v1'

/** Niche slug → Currents API category mapping */
const NICHE_TO_CATEGORY: Record<string, string> = {
  'ai':            'technology',
  'cybersecurity': 'technology',
  'startups':      'technology',
  'web3':          'technology',
  'climate-tech':  'environment',
  'marketing':     'business',
}

interface CurrentsArticle {
  id: string
  title: string
  description: string
  url: string
  author: string
  image: string
  language: string
  category: string[]
  published: string
}

interface CurrentsResponse {
  status: string
  news: CurrentsArticle[]
}

/**
 * Fetch articles from Currents API for a given niche.
 * Returns up to 20 articles normalized to RawArticle.
 * Falls back to empty array on any error.
 */
export async function fetchCurrentsForNiche(
  nicheSlug: string,
  nicheId: number,
  source: FeedSource
): Promise<RawArticle[]> {
  const apiKey = process.env.CURRENTS_API_KEY
  if (!apiKey) {
    console.warn('[Currents] CURRENTS_API_KEY not set — skipping')
    return []
  }

  const category = NICHE_TO_CATEGORY[nicheSlug] ?? 'technology'
  const url = `${CURRENTS_BASE}/latest-news?language=en&category=${category}&apiKey=${apiKey}`

  let data: CurrentsResponse
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'Finix/1.0' },
      signal: AbortSignal.timeout(10000),
    })

    if (!response.ok) {
      console.error(`[Currents] HTTP ${response.status} for niche ${nicheSlug}`)
      return []
    }

    data = await response.json()
  } catch (err) {
    console.error(`[Currents] Fetch failed for niche ${nicheSlug}:`, err)
    return []
  }

  if (data.status !== 'ok' || !Array.isArray(data.news)) {
    console.error(`[Currents] Unexpected response for niche ${nicheSlug}`)
    return []
  }

  const articles: RawArticle[] = []

  for (const item of data.news.slice(0, 20)) {
    const cleanUrl = sanitizeUrl(item.url)
    if (!cleanUrl) continue

    const candidate: Partial<RawArticle> = {
      url: cleanUrl,
      title: (item.title ?? '').trim().slice(0, 500) || undefined,
      author: item.author || undefined,
      published_at: normalizeDate(item.published),
      raw_content: cleanContent(item.description ?? ''),
      feed_source_id: source.id,
      niche_id: nicheId,
    }

    if (isValidRawArticle(candidate)) {
      articles.push(candidate)
    }
  }

  return articles
}
