-- ─────────────────────────────────────────
-- RPC: find_nearest_cluster
-- Used by clustering.ts to find the most similar existing cluster
-- for a given article embedding.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION find_nearest_cluster(
  query_embedding   VECTOR(1536),
  niche_id_param    INT,
  match_threshold   FLOAT,
  match_count       INT DEFAULT 1
)
RETURNS TABLE (
  cluster_id  UUID,
  similarity  FLOAT
)
LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT
    tc.id AS cluster_id,
    1 - (a.embedding <=> query_embedding) AS similarity
  FROM trend_clusters tc
  JOIN article_cluster_map acm ON acm.cluster_id = tc.id
  JOIN articles a ON a.id = acm.article_id
  WHERE
    tc.niche_id = niche_id_param
    AND tc.is_active = TRUE
    AND a.embedding IS NOT NULL
    AND 1 - (a.embedding <=> query_embedding) >= match_threshold
  ORDER BY similarity DESC
  LIMIT match_count;
END;
$$;

-- ─────────────────────────────────────────
-- RPC: update_cluster_stats
-- Recomputes article_count, source_count, last_updated_at
-- for a single cluster after a new article is added.
-- ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_cluster_stats(cluster_id_param UUID)
RETURNS VOID
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE trend_clusters
  SET
    article_count   = (
      SELECT COUNT(*) FROM article_cluster_map
      WHERE cluster_id = cluster_id_param
    ),
    source_count    = (
      SELECT COUNT(DISTINCT a.feed_source_id)
      FROM article_cluster_map acm
      JOIN articles a ON a.id = acm.article_id
      WHERE acm.cluster_id = cluster_id_param
    ),
    last_updated_at = NOW()
  WHERE id = cluster_id_param;
END;
$$;
