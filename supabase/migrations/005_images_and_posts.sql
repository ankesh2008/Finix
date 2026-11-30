-- Migration 005: Images + ready-to-copy posts

-- 1. image_url on articles (og:image fetched at ingest time)
ALTER TABLE articles ADD COLUMN IF NOT EXISTS image_url TEXT;

-- 2. cover_image_url on trend_clusters (best image from member articles)
ALTER TABLE trend_clusters ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

-- 3. post_opportunity JSONB (from migration 004 — idempotent)
ALTER TABLE trend_clusters ADD COLUMN IF NOT EXISTS post_opportunity JSONB;

-- 4. ready_posts JSONB on content_ideas — stores the full drafted post text
ALTER TABLE content_ideas ADD COLUMN IF NOT EXISTS ready_post TEXT;
ALTER TABLE content_ideas ADD COLUMN IF NOT EXISTS ready_post_generated_at TIMESTAMPTZ;

-- 5. Unique constraint on content_ideas (safe to re-run)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'content_ideas_cluster_id_idea_type_key'
  ) THEN
    ALTER TABLE content_ideas
      ADD CONSTRAINT content_ideas_cluster_id_idea_type_key
      UNIQUE (cluster_id, idea_type);
  END IF;
END $$;
