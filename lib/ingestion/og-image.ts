/**
 * OG Image fetcher
 *
 * Extracts the og:image or twitter:image meta tag from an article URL.
 * Returns null on any error — image fetching is always best-effort and
 * must never block or fail an ingestion run.
 *
 * Rules:
 * - Hard timeout: 6 seconds per URL
 * - Only accepts HTTP/HTTPS image URLs
 * - Rejects data: URIs and relative paths
 * - Max 5 concurrent fetches at a time (caller's responsibility)
 */

const OG_PATTERNS = [
  /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
  /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
  /<meta[^>]+name=["']twitter:image:src["'][^>]+content=["']([^"']+)["']/i,
]

function sanitizeImageUrl(raw: string | undefined): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw)
    if (!['http:', 'https:'].includes(u.protocol)) return null
    return u.toString()
  } catch {
    return null
  }
}

export async function fetchOgImage(articleUrl: string): Promise<string | null> {
  try {
    const res = await fetch(articleUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Finix/1.0; +https://finix.app)',
        'Accept': 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(6000),
    })

    if (!res.ok) return null

    // Only read the first 50KB — og tags are always in <head>
    const reader = res.body?.getReader()
    if (!reader) return null

    let html = ''
    let bytes = 0
    while (bytes < 50_000) {
      const { done, value } = await reader.read()
      if (done) break
      html += new TextDecoder().decode(value)
      bytes += value?.length ?? 0
      // Stop once we've passed </head>
      if (html.includes('</head>')) break
    }
    reader.cancel().catch(() => {})

    for (const pattern of OG_PATTERNS) {
      const match = html.match(pattern)
      const url = sanitizeImageUrl(match?.[1])
      if (url) return url
    }

    return null
  } catch {
    return null
  }
}

/**
 * Fetch OG images for a batch of articles concurrently.
 * Returns a map of article URL → image URL (null if not found).
 */
export async function fetchOgImagesBatch(
  articleUrls: string[],
  concurrency = 5
): Promise<Map<string, string | null>> {
  const results = new Map<string, string | null>()

  for (let i = 0; i < articleUrls.length; i += concurrency) {
    const batch = articleUrls.slice(i, i + concurrency)
    const settled = await Promise.allSettled(
      batch.map(async (url) => {
        const img = await fetchOgImage(url)
        return { url, img }
      })
    )
    for (const r of settled) {
      if (r.status === 'fulfilled') {
        results.set(r.value.url, r.value.img)
      }
    }
  }

  return results
}
