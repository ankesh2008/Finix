-- Migration 004: Post recommendations feature
--
-- Adds:
--   1. post_opportunity JSONB column on trend_clusters
--      Stores the full recommendation object so it is computed once
--      and served cheaply from the DB.
--   2. UNIQUE constraint on content_ideas (cluster_id, idea_type)
--      Required for the upsert ON CONFLICT to work correctly.

-- 1. Add post_opportunity column to trend_clusters
ALTER TABLE trend_clusters
  ADD COLUMN IF NOT EXISTS post_opportunity JSONB;

-- 2. Add missing unique constraint on content_ideas
ALTER TABLE content_ideas
  DROP CONSTRAINT IF EXISTS content_ideas_cluster_id_idea_type_key;

ALTER TABLE content_ideas
  ADD CONSTRAINT content_ideas_cluster_id_idea_type_key
  UNIQUE (cluster_id, idea_type);
