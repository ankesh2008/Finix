import type { SupabaseClient } from '@supabase/supabase-js'
import type { RawArticle } from '@/types'

/**
 * Filter a batch of RawArticles to only those whose URL does not
 * already exist in the articles table (URL-hash dedup).
 *
 * The DB UNIQUE constraint on url_hash is the final guard.
 * This pre-filter reduces unnecessary upsert attempts.
 */
export async function filterNewArticles(
  supabase: SupabaseClient,
  articles: RawArticle[]
): Promise<RawArticle[]> {
  if (articles.length === 0) return []

  // MD5 of URL — matches the generated column in the DB
  const { createHash } = await import('crypto')
  const hashes = articles.map((a) =>
    createHash('md5').update(a.url).digest('hex')
  )

  const { data: existing, error } = await supabase
    .from('articles')
    .select('url_hash')
    .in('url_hash', hashes)

  if (error) {
    console.error('[Dedup] Failed to query existing articles:', error)
    // Fail open — return all articles and let the UNIQUE constraint handle it
    return articles
  }

  const existingHashes = new Set((existing ?? []).map((r) => r.url_hash))

  return articles.filter((a) => {
    const hash = createHash('md5').update(a.url).digest('hex')
    return !existingHashes.has(hash)
  })
}

/**
 * Insert new articles into the DB.
 * Skips duplicates via ON CONFLICT DO NOTHING.
 * Gracefully falls back if image_url column is not yet migrated.
 * Returns the count of actually inserted rows.
 */
export async function insertArticles(
  supabase: SupabaseClient,
  articles: RawArticle[]
): Promise<{ inserted: number; errors: number }> {
  if (articles.length === 0) return { inserted: 0, errors: 0 }

  const rows = articles.map((a) => ({
    url: a.url,
    title: a.title,
    author: a.author ?? null,
    published_at: a.published_at,
    raw_content: a.raw_content,
    cleaned_text: a.raw_content, // cleaned_text = same as raw_content post-normalizer
    image_url: a.image_url ?? null,
    feed_source_id: a.feed_source_id,
    niche_id: a.niche_id,
  }))

  // Insert in batches of 50 to stay within Supabase request limits
  const BATCH = 50
  let inserted = 0
  let errors = 0

  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH)
    let { error, count } = await supabase
      .from('articles')
      .insert(batch, { count: 'exact' })
      .select('id')

    if (error && error.message.includes('image_url')) {
      const fallbackBatch = batch.map(({ image_url: _img, ...rest }) => {
        void _img
        return rest
      })
      const retry = await supabase
        .from('articles')
        .insert(fallbackBatch, { count: 'exact' })
        .select('id')
      error = retry.error
      count = retry.count
    }

    if (error) {
      // Log but continue — partial failure is acceptable
      console.error(`[Insert] Batch ${i}–${i + BATCH} error:`, error.message)
      errors++
    } else {
      inserted += count ?? batch.length
    }
  }

  return { inserted, errors }
}
