import type { SupabaseClient } from '@supabase/supabase-js'

const DEDUP_THRESHOLD = 0.95   // cosine similarity → mark as duplicate
const CLUSTER_THRESHOLD = 0.75 // cosine similarity → same cluster

/**
 * Assign newly embedded articles to clusters (or create new clusters).
 *
 * Algorithm per article:
 *   1. Find the most similar existing cluster centroid (via pgvector ANN).
 *   2. If similarity >= DEDUP_THRESHOLD → mark as duplicate of an existing article.
 *   3. Else if similarity >= CLUSTER_THRESHOLD → add to that cluster.
 *   4. If no cluster matches → create a new singleton cluster.
 *
 * Returns the number of clusters created or updated.
 */
export async function assignArticlesToClusters(
  supabase: SupabaseClient,
  nicheId: number
): Promise<number> {
  // Fetch unassigned articles that have embeddings
  const { data: articles, error } = await supabase
    .from('articles')
    .select('id, embedding, title, published_at, feed_source_id')
    .eq('niche_id', nicheId)
    .eq('is_duplicate', false)
    .not('embedding', 'is', null)
    .limit(100)

  if (error || !articles || articles.length === 0) {
    if (error) console.error('[Clustering] Query error:', error.message)
    return 0
  }

  // Filter to articles not yet mapped to any cluster
  const { data: mapped } = await supabase
    .from('article_cluster_map')
    .select('article_id')
    .in('article_id', articles.map((a) => a.id))

  const mappedIds = new Set((mapped ?? []).map((m) => m.article_id))
  const unassigned = articles.filter((a) => !mappedIds.has(a.id))

  if (unassigned.length === 0) return 0

  let clustersAffected = 0

  for (const article of unassigned) {
    if (!article.embedding) continue

    // Find nearest cluster using pgvector cosine similarity
    const { data: nearest } = await supabase.rpc('find_nearest_cluster', {
      query_embedding: article.embedding,
      niche_id_param: nicheId,
      match_threshold: CLUSTER_THRESHOLD,
      match_count: 1,
    })

    if (nearest && nearest.length > 0 && nearest[0].similarity >= DEDUP_THRESHOLD) {
      // Near-duplicate of an existing clustered article
      const clusterId = nearest[0].cluster_id
      const { data: rep } = await supabase
        .from('article_cluster_map')
        .select('article_id')
        .eq('cluster_id', clusterId)
        .limit(1)
        .maybeSingle()

      await supabase
        .from('articles')
        .update({
          is_duplicate: true,
          duplicate_of: rep?.article_id ?? null,
        })
        .eq('id', article.id)
      continue
    }

    if (nearest && nearest.length > 0 && nearest[0].similarity >= CLUSTER_THRESHOLD) {
      // Add to existing cluster
      const clusterId = nearest[0].cluster_id

      await supabase.from('article_cluster_map').upsert({
        article_id: article.id,
        cluster_id: clusterId,
        similarity: nearest[0].similarity,
        is_primary: true,
      })

      // Update cluster stats
      await supabase.rpc('update_cluster_stats', { cluster_id_param: clusterId })
      clustersAffected++
    } else {
      // Create a new singleton cluster
      const { data: newCluster, error: clusterError } = await supabase
        .from('trend_clusters')
        .insert({
          niche_id: nicheId,
          title: article.title,   // placeholder; LLM will overwrite
          article_count: 1,
          source_count: 1,
          first_seen_at: article.published_at ?? new Date().toISOString(),
          last_updated_at: new Date().toISOString(),
        })
        .select('id')
        .single()

      if (clusterError || !newCluster) {
        console.error('[Clustering] Failed to create cluster:', clusterError?.message)
        continue
      }

      await supabase.from('article_cluster_map').insert({
        article_id: article.id,
        cluster_id: newCluster.id,
        similarity: 1.0,
        is_primary: true,
      })

      clustersAffected++
    }
  }

  return clustersAffected
}
