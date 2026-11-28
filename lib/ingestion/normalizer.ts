import * as cheerio from 'cheerio'
import type { RawArticle } from '@/types'

/**
 * Clean raw HTML/text content from an article.
 * Strips tags, collapses whitespace, truncates to 2000 chars.
 */
export function cleanContent(html: string): string {
  if (!html) return ''

  const $ = cheerio.load(html)

  // Remove non-content elements
  $('script, style, noscript, iframe, nav, header, footer, aside').remove()

  const text = $.text()

  return text
    .replace(/\s+/g, ' ')   // collapse all whitespace
    .trim()
    .slice(0, 2000)
}

/**
 * Normalize a date string to ISO 8601.
 * Returns current time as fallback if parsing fails.
 */
export function normalizeDate(dateStr: string | null | undefined): string {
  if (!dateStr) return new Date().toISOString()
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

/**
 * Validate and sanitize a URL.
 * Returns null if the URL is not a valid HTTP/HTTPS URL.
 */
export function sanitizeUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol)) return null
    return parsed.toString()
  } catch {
    return null
  }
}

/**
 * Validate a RawArticle has the minimum required fields.
 */
export function isValidRawArticle(article: Partial<RawArticle>): article is RawArticle {
  return (
    typeof article.url === 'string' &&
    article.url.length > 0 &&
    typeof article.title === 'string' &&
    article.title.length > 0 &&
    typeof article.feed_source_id === 'number' &&
    typeof article.niche_id === 'number'
  )
}
