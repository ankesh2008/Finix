// Test OG extraction across different feed sources
const urls = [
  'https://www.theverge.com/ai-artificial-intelligence',
  'https://krebsonsecurity.com/',
  'https://decrypt.co/',
  'https://cleantechnica.com/',
]

for (const url of urls) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Finix/1.0)' },
      signal: AbortSignal.timeout(6000)
    })
    const html = await res.text()
    const og = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
            ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)
    console.log(url.split('/')[2], '->', og?.[1]?.slice(0,80) ?? 'NOT FOUND')
  } catch (e) {
    console.log(url.split('/')[2], '-> ERROR:', e.message.slice(0,50))
  }
}
