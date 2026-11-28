-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- ─────────────────────────────────────────
-- User profiles (extends Supabase auth.users)
-- ─────────────────────────────────────────
CREATE TABLE user_profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name  TEXT,
  email         TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner only" ON user_profiles
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO user_profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ─────────────────────────────────────────
-- Niches
-- ─────────────────────────────────────────
CREATE TABLE niches (
  id          SERIAL PRIMARY KEY,
  slug        TEXT UNIQUE NOT NULL,
  label       TEXT NOT NULL,
  description TEXT,
  is_active   BOOLEAN DEFAULT TRUE
);

-- Public read (niches are not user-specific)
ALTER TABLE niches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read" ON niches
  FOR SELECT USING (TRUE);

INSERT INTO niches (slug, label, description) VALUES
  ('ai',            'Artificial Intelligence', 'Latest developments in AI, machine learning, and large language models'),
  ('cybersecurity',  'Cybersecurity',           'Threats, vulnerabilities, data breaches, and security research'),
  ('startups',       'Startups',                'Funding rounds, founder stories, and emerging companies'),
  ('web3',           'Web3',                    'Crypto, blockchain, DeFi, and NFTs'),
  ('climate-tech',   'Climate Tech',            'Clean energy, carbon capture, and climate innovation'),
  ('marketing',      'Marketing',               'SEO, content marketing, social media, and digital advertising');

-- ─────────────────────────────────────────
-- User ↔ Niche subscriptions
-- ─────────────────────────────────────────
CREATE TABLE user_niches (
  user_id    UUID REFERENCES user_profiles(id) ON DELETE CASCADE,
  niche_id   INT  REFERENCES niches(id)        ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, niche_id)
);

ALTER TABLE user_niches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner only" ON user_niches
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ─────────────────────────────────────────
-- Feed sources
-- ─────────────────────────────────────────
CREATE TABLE feed_sources (
  id              SERIAL PRIMARY KEY,
  niche_id        INT  REFERENCES niches(id),
  name            TEXT NOT NULL,
  url             TEXT NOT NULL,
  source_type     TEXT NOT NULL CHECK (source_type IN ('rss', 'currents', 'other')),
  is_active       BOOLEAN DEFAULT TRUE,
  last_fetched_at TIMESTAMPTZ
);

ALTER TABLE feed_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read" ON feed_sources
  FOR SELECT USING (auth.role() = 'authenticated');

-- Seed: AI
INSERT INTO feed_sources (niche_id, name, url, source_type) VALUES
  (1, 'OpenAI News',           'https://openai.com/news/rss.xml',                                            'rss'),
  (1, 'Google DeepMind Blog',  'https://deepmind.google/blog/rss.xml',                                       'rss'),
  (1, 'Hugging Face Blog',     'https://huggingface.co/blog/feed.xml',                                       'rss'),
  (1, 'TechCrunch AI',         'https://techcrunch.com/category/artificial-intelligence/feed/',               'rss'),
  (1, 'The Verge AI',          'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',           'rss'),
  (1, 'MIT Technology Review', 'https://www.technologyreview.com/topic/artificial-intelligence/feed',         'rss');

-- Seed: Cybersecurity
INSERT INTO feed_sources (niche_id, name, url, source_type) VALUES
  (2, 'Krebs on Security',       'https://krebsonsecurity.com/feed/',                  'rss'),
  (2, 'The Hacker News',         'https://feeds.feedburner.com/TheHackersNews',         'rss'),
  (2, 'Schneier on Security',    'https://www.schneier.com/feed/',                      'rss'),
  (2, 'Dark Reading',            'https://www.darkreading.com/rss.xml',                 'rss'),
  (2, 'Cisco Talos Intelligence','https://blog.talosintelligence.com/rss/',              'rss'),
  (2, 'Troy Hunt',               'https://www.troyhunt.com/rss/',                       'rss');

-- Seed: Startups
INSERT INTO feed_sources (niche_id, name, url, source_type) VALUES
  (3, 'TechCrunch Startups', 'https://techcrunch.com/category/startups/feed/', 'rss'),
  (3, 'Crunchbase News',     'https://news.crunchbase.com/feed/',               'rss'),
  (3, 'Y Combinator Blog',   'https://www.ycombinator.com/blog/rss/',           'rss'),
  (3, 'a16z',                'https://a16z.com/feed/',                          'rss'),
  (3, 'Inc42',               'https://inc42.com/feed/',                         'rss');

-- Seed: Web3
INSERT INTO feed_sources (niche_id, name, url, source_type) VALUES
  (4, 'CoinDesk',      'https://www.coindesk.com/arc/outboundfeeds/rss/', 'rss'),
  (4, 'Cointelegraph', 'https://cointelegraph.com/rss',                   'rss'),
  (4, 'Decrypt',       'https://decrypt.co/feed',                         'rss'),
  (4, 'The Block',     'https://www.theblock.co/feed',                    'rss'),
  (4, 'CryptoSlate',   'https://cryptoslate.com/feed/',                   'rss');

-- Seed: Climate Tech
INSERT INTO feed_sources (niche_id, name, url, source_type) VALUES
  (5, 'Canary Media',          'https://www.canarymedia.com/rss.rss',                    'rss'),
  (5, 'CleanTechnica',         'https://cleantechnica.com/feed/',                        'rss'),
  (5, 'TechCrunch Climate',    'https://techcrunch.com/tag/climate-tech/feed/',          'rss'),
  (5, 'Trellis Group',         'https://trellis.net/feed/',                              'rss'),
  (5, 'Carbon Brief',          'https://www.carbonbrief.org/feed/',                      'rss'),
  (5, 'Electrek',              'https://electrek.co/feed/',                              'rss');

-- Seed: Marketing
INSERT INTO feed_sources (niche_id, name, url, source_type) VALUES
  (6, 'Search Engine Land',    'https://searchengineland.com/feed',                  'rss'),
  (6, 'Search Engine Journal', 'https://www.searchenginejournal.com/feed/',           'rss'),
  (6, 'HubSpot Marketing',     'https://blog.hubspot.com/marketing/rss.xml',          'rss'),
  (6, 'Digiday',               'https://digiday.com/feed/',                           'rss'),
  (6, 'Social Media Today',    'https://www.socialmediatoday.com/feeds/news/',         'rss'),
  (6, 'Ahrefs Blog',           'https://ahrefs.com/blog/feed/',                       'rss');

-- ─────────────────────────────────────────
-- Articles
-- ─────────────────────────────────────────
CREATE TABLE articles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_source_id  INT  REFERENCES feed_sources(id),
  niche_id        INT  REFERENCES niches(id),
  url             TEXT NOT NULL,
  url_hash        TEXT GENERATED ALWAYS AS (md5(url)) STORED,
  title           TEXT NOT NULL,
  title_hash      TEXT GENERATED ALWAYS AS (md5(lower(trim(title)))) STORED,
  author          TEXT,
  published_at    TIMESTAMPTZ,
  fetched_at      TIMESTAMPTZ DEFAULT NOW(),
  raw_content     TEXT,
  cleaned_text    TEXT,
  embedding       VECTOR(1536),
  is_duplicate    BOOLEAN DEFAULT FALSE,
  duplicate_of    UUID REFERENCES articles(id)
);

CREATE UNIQUE INDEX articles_url_hash_idx   ON articles (url_hash);
CREATE INDEX articles_niche_published_idx   ON articles (niche_id, published_at DESC);
CREATE INDEX articles_title_hash_idx        ON articles (title_hash);
CREATE INDEX articles_embedding_hnsw_idx    ON articles USING hnsw (embedding vector_cosine_ops);

ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read" ON articles
  FOR SELECT USING (auth.role() = 'authenticated');

-- ─────────────────────────────────────────
-- Trend clusters
-- ─────────────────────────────────────────
CREATE TABLE trend_clusters (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  niche_id        INT  REFERENCES niches(id),
  title           TEXT,
  summary         TEXT,
  key_insights    TEXT[],
  trend_score     NUMERIC(6,3) DEFAULT 0,
  article_count   INT DEFAULT 0,
  source_count    INT DEFAULT 0,
  first_seen_at   TIMESTAMPTZ DEFAULT NOW(),
  last_updated_at TIMESTAMPTZ DEFAULT NOW(),
  score_breakdown JSONB,
  ai_generated_at TIMESTAMPTZ,
  is_active       BOOLEAN DEFAULT TRUE
);

CREATE INDEX trend_clusters_niche_score_idx ON trend_clusters (niche_id, trend_score DESC);

ALTER TABLE trend_clusters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read" ON trend_clusters
  FOR SELECT USING (auth.role() = 'authenticated');

-- ─────────────────────────────────────────
-- Article → Cluster mapping
-- ─────────────────────────────────────────
CREATE TABLE article_cluster_map (
  article_id  UUID REFERENCES articles(id)       ON DELETE CASCADE,
  cluster_id  UUID REFERENCES trend_clusters(id) ON DELETE CASCADE,
  similarity  NUMERIC(5,4),
  is_primary  BOOLEAN DEFAULT TRUE,
  PRIMARY KEY (article_id, cluster_id)
);

ALTER TABLE article_cluster_map ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read" ON article_cluster_map
  FOR SELECT USING (auth.role() = 'authenticated');

-- ─────────────────────────────────────────
-- Content ideas
-- ─────────────────────────────────────────
CREATE TABLE content_ideas (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cluster_id   UUID REFERENCES trend_clusters(id) ON DELETE CASCADE,
  idea_type    TEXT NOT NULL CHECK (idea_type IN ('linkedin', 'newsletter', 'youtube')),
  content      TEXT NOT NULL,
  generated_at TIMESTAMPTZ DEFAULT NOW(),
  model_used   TEXT
);

ALTER TABLE content_ideas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authenticated read" ON content_ideas
  FOR SELECT USING (auth.role() = 'authenticated');

-- ─────────────────────────────────────────
-- User saved trends
-- ─────────────────────────────────────────
CREATE TABLE user_saved_trends (
  user_id    UUID REFERENCES user_profiles(id)   ON DELETE CASCADE,
  cluster_id UUID REFERENCES trend_clusters(id)  ON DELETE CASCADE,
  saved_at   TIMESTAMPTZ DEFAULT NOW(),
  notes      TEXT,
  PRIMARY KEY (user_id, cluster_id)
);

ALTER TABLE user_saved_trends ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner only" ON user_saved_trends
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ─────────────────────────────────────────
-- Ingestion run log
-- ─────────────────────────────────────────
CREATE TABLE ingestion_runs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  niche_id         INT  REFERENCES niches(id),
  started_at       TIMESTAMPTZ DEFAULT NOW(),
  finished_at      TIMESTAMPTZ,
  articles_fetched INT DEFAULT 0,
  articles_new     INT DEFAULT 0,
  clusters_updated INT DEFAULT 0,
  status           TEXT DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
  error_message    TEXT
);
-- Service role only — no user-facing RLS
