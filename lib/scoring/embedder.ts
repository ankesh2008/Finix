import type { SupabaseClient } from '@supabase/supabase-js'
import { embed } from '@/lib/ai/provider'

/**
 * Find articles with no embedding and generate + store them.
 * Processes in batches of 20 to respect Gemini rate limits.
 * Returns the number of articles successfully embedded.
 */
export async function embedNewArticles(
  supabase: SupabaseClient,
  nicheId: number
): Promise<number> {
  const BATCH_SIZE = 20

  // Fetch articles missing embeddings (limit 100 per run to control cost)
  const { data: articles, error } = await supabase
    .from('articles')
    .select('id, cleaned_text, title')
    .eq('niche_id', nicheId)
    .is('embedding', null)
    .eq('is_duplicate', false)
    .order('fetched_at', { ascending: false })
    .limit(100)

  if (error || !articles || articles.length === 0) {
    if (error) console.error('[Embedder] Query error:', error.message)
    return 0
  }

  let embedded = 0

  for (let i = 0; i < articles.length; i += BATCH_SIZE) {
    const batch = articles.slice(i, i + BATCH_SIZE)

    // Build text for embedding: title + cleaned content
    const texts = batch.map(
      (a) => `${a.title}\n\n${(a.cleaned_text ?? '').slice(0, 500)}`
    )

    let vectors: number[][]
    try {
      vectors = await embed(texts)
    } catch (err) {
      console.error('[Embedder] Embedding failed for batch:', err)
      continue
    }

    // Update each article with its embedding
    const updates = batch.map((article, idx) =>
      supabase
        .from('articles')
        .update({ embedding: vectors[idx] })
        .eq('id', article.id)
    )

    const results = await Promise.allSettled(updates)
    const successCount = results.filter((r) => r.status === 'fulfilled').length
    embedded += successCount

    // Brief pause between batches
    if (i + BATCH_SIZE < articles.length) {
      await new Promise((r) => setTimeout(r, 300))
    }
  }

  return embedded
}
