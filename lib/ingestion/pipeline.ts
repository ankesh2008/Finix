/**
 * Main ingestion pipeline — called by the cron job.
 *
 * Sequence per niche:
 *   1. Fetch RSS feeds
 *   2. Fetch Currents API
 *   3. Filter out URL duplicates
 *   4. Insert new articles
 *   5. Generate embeddings for new articles
 *   6. Assign articles to clusters (or create new clusters)
 *   7. Update ingestion run log
 */

import { createSupabaseAdminClient } from '@/lib/supabase/server'
import { fetchAllRssFeeds } from './rss'
import { fetchCurrentsForNiche } from './currents'
import { filterNewArticles, insertArticles } from './dedup'
import { embedNewArticles } from '@/lib/scoring/embedder'
import { assignArticlesToClusters } from '@/lib/scoring/clustering'
import type { FeedSource, Niche } from '@/types'

export interface PipelineResult {
  niche_id: number
  articles_fetched: number
  articles_new: number
  clusters_updated: number
  status: 'completed' | 'failed'
  error_message?: string
}

export async function runIngestionPipeline(niche: Niche): Promise<PipelineResult> {
  const supabase = createSupabaseAdminClient()

  // Start ingestion run log
  const { data: run } = await supabase
    .from('ingestion_runs')
    .insert({ niche_id: niche.id, status: 'running' })
    .select('id')
    .single()

  const runId: string | null = run?.id ?? null

  const result: PipelineResult = {
    niche_id: niche.id,
    articles_fetched: 0,
    articles_new: 0,
    clusters_updated: 0,
    status: 'completed',
  }

  try {
    // 1. Load active feed sources for this niche
    const { data: sources, error: sourcesError } = await supabase
      .from('feed_sources')
      .select('*')
      .eq('niche_id', niche.id)
      .eq('is_active', true)

    if (sourcesError || !sources) {
      throw new Error(`Failed to load feed sources: ${sourcesError?.message}`)
    }

    const rssSources = sources.filter((s: FeedSource) => s.source_type === 'rss')
    const currentsSources = sources.filter((s: FeedSource) => s.source_type === 'currents')

    // 2. Fetch articles from all sources concurrently
    const [rssArticles, currentsArticles] = await Promise.all([
      fetchAllRssFeeds(rssSources),
      currentsSources.length > 0
        ? fetchCurrentsForNiche(niche.slug, niche.id, currentsSources[0])
        : Promise.resolve([]),
    ])

    const allArticles = [...rssArticles, ...currentsArticles]
    result.articles_fetched = allArticles.length

    // 3. Filter out URL duplicates
    const newArticles = await filterNewArticles(supabase, allArticles)

    // 4. Insert new articles
    const { inserted } = await insertArticles(supabase, newArticles)
    result.articles_new = inserted

    // 5. Mark feed sources as fetched
    await supabase
      .from('feed_sources')
      .update({ last_fetched_at: new Date().toISOString() })
      .in('id', sources.map((s: FeedSource) => s.id))

    // 6. Generate embeddings for articles that don't have them yet
    const embeddedCount = await embedNewArticles(supabase, niche.id)
    console.log(`[Pipeline] ${niche.slug}: embedded ${embeddedCount} articles`)

    // 7. Assign articles to clusters
    const clustersUpdated = await assignArticlesToClusters(supabase, niche.id)
    result.clusters_updated = clustersUpdated

  } catch (err) {
    result.status = 'failed'
    result.error_message = err instanceof Error ? err.message : String(err)
    console.error(`[Pipeline] ${niche.slug} failed:`, result.error_message)
  }

  // Update run log
  if (runId) {
    await supabase
      .from('ingestion_runs')
      .update({
        finished_at: new Date().toISOString(),
        articles_fetched: result.articles_fetched,
        articles_new: result.articles_new,
        clusters_updated: result.clusters_updated,
        status: result.status,
        error_message: result.error_message ?? null,
      })
      .eq('id', runId)
  }

  return result
}
