import Parser from 'rss-parser'
import { cleanContent, normalizeDate, sanitizeUrl, isValidRawArticle } from './normalizer'
import type { FeedSource, RawArticle } from '@/types'

const parser = new Parser({
  timeout: 10000,
})

const RSS_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*',
}

/**
 * Fetch and normalize articles from a single RSS feed source.
 * Uses fetch + trimStart() + parseString to handle leading whitespace/BOM and
 * avoid 403 rejections from CDN-protected feeds.
 * Returns an empty array on any fetch/parse error (logged, not thrown).
 * Max 20 items per fetch to control volume.
 */
export async function fetchRssFeed(source: FeedSource): Promise<RawArticle[]> {
  const MAX_ITEMS = 20

  let feed
  try {
    const res = await fetch(source.url, {
      headers: RSS_HEADERS,
      signal: AbortSignal.timeout(10000),
    })

    if (!res.ok) {
      console.error(`[RSS] HTTP ${res.status} for ${source.name} (${source.url})`)
      return []
    }

    const xml = (await res.text()).replace(/^\uFEFF/, '').trimStart()
    if (!xml.startsWith('<')) {
      console.error(`[RSS] Non-XML response from ${source.name} (${source.url})`)
      return []
    }

    feed = await parser.parseString(xml)
  } catch (err) {
    console.error(`[RSS] Failed to fetch ${source.name} (${source.url}):`, err)
    return []
  }

  const articles: RawArticle[] = []

  for (const item of (feed.items ?? []).slice(0, MAX_ITEMS)) {
    const url = sanitizeUrl(item.link ?? item.guid ?? null)
    if (!url) continue

    const raw_content = cleanContent(
      item['content:encoded'] ?? item.content ?? item.summary ?? item.contentSnippet ?? ''
    )

    const candidate: Partial<RawArticle> = {
      url,
      title: (item.title ?? '').trim().slice(0, 500) || undefined,
      author: item.creator ?? item.author ?? undefined,
      published_at: normalizeDate(item.pubDate ?? item.isoDate),
      raw_content,
      feed_source_id: source.id,
      niche_id: source.niche_id,
    }

    if (isValidRawArticle(candidate)) {
      articles.push(candidate)
    }
  }

  return articles
}

/**
 * Fetch articles from all provided RSS sources.
 * Sources are fetched concurrently with a concurrency cap of 5.
 */
export async function fetchAllRssFeeds(sources: FeedSource[]): Promise<RawArticle[]> {
  const CONCURRENCY = 5
  const results: RawArticle[] = []

  for (let i = 0; i < sources.length; i += CONCURRENCY) {
    const batch = sources.slice(i, i + CONCURRENCY)
    const batchResults = await Promise.allSettled(batch.map(fetchRssFeed))

    for (const result of batchResults) {
      if (result.status === 'fulfilled') {
        results.push(...result.value)
      }
    }
  }

  return results
}
