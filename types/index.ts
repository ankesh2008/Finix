// ─────────────────────────────────────────
// Domain types used across the entire app
// ─────────────────────────────────────────

export interface Niche {
  id: number
  slug: string
  label: string
  description: string | null
  is_active: boolean
}

export interface FeedSource {
  id: number
  niche_id: number
  name: string
  url: string
  source_type: 'rss' | 'currents' | 'other'
  is_active: boolean
  last_fetched_at: string | null
}

/** Normalized shape every ingestor produces before writing to the DB */
export interface RawArticle {
  url: string
  title: string
  author?: string
  published_at: string        // ISO 8601
  raw_content: string
  feed_source_id: number
  niche_id: number
  image_url?: string | null
}

export interface Article {
  id: string
  feed_source_id: number | null
  niche_id: number | null
  url: string
  url_hash: string
  title: string
  title_hash: string
  author: string | null
  published_at: string | null
  fetched_at: string
  raw_content: string | null
  cleaned_text: string | null
  image_url?: string | null
  embedding: number[] | null
  is_duplicate: boolean
  duplicate_of: string | null
}

export interface TrendCluster {
  id: string
  niche_id: number | null
  title: string | null
  summary: string | null
  key_insights: string[] | null
  trend_score: number
  article_count: number
  source_count: number
  first_seen_at: string
  last_updated_at: string
  score_breakdown: ScoreBreakdown | null
  ai_generated_at: string | null
  post_opportunity: PostOpportunityResult | null
  cover_image_url?: string | null
  is_active: boolean
}

export interface PostOpportunityResult {
  post_score: number
  urgency: 'now' | 'soon' | 'fading'
  best_platform: 'linkedin' | 'newsletter' | 'youtube'
  reason: string
  signals: {
    velocity_score: number
    source_diversity: number
    recency_hours: number
    audience_fit: number
  }
}

export interface ScoreBreakdown {
  recency: number
  source_count: number
  growth: number
  relevance: number
}

export interface ContentIdea {
  id: string
  cluster_id: string
  idea_type: 'linkedin' | 'newsletter' | 'youtube'
  content: string
  generated_at: string
  model_used: string | null
  ready_post?: string | null
  ready_post_generated_at?: string | null
}

export interface ArticleClusterMap {
  article_id: string
  cluster_id: string
  similarity: number
  is_primary: boolean
}

export interface IngestionRun {
  id: string
  niche_id: number | null
  started_at: string
  finished_at: string | null
  articles_fetched: number
  articles_new: number
  clusters_updated: number
  status: 'running' | 'completed' | 'failed'
  error_message: string | null
}

// ─────────────────────────────────────────
// AI layer types
// ─────────────────────────────────────────

/** Input to the AI summarization call */
export interface ClusterInput {
  articles: Array<{
    title: string
    source: string
    published_at: string
    summary?: string
  }>
  niche: string
}

/** Validated output from the LLM — written to DB */
export interface ClusterOutput {
  cluster_title: string
  summary: string
  key_insights: string[]
  content_ideas: {
    linkedin: string
    newsletter: string
    youtube: string
  }
}

// ─────────────────────────────────────────
// Dashboard API response types
// ─────────────────────────────────────────

export interface TrendCardData {
  cluster: TrendCluster
  niche: Niche
  articles: Array<{
    id: string
    title: string
    url: string
    source_name: string
    published_at: string | null
    image_url?: string | null
  }>
  content_ideas: ContentIdea[]
  is_saved?: boolean
  saved_notes?: string | null
}

export interface DashboardResponse {
  trends: TrendCardData[]
  last_updated: string
}

// ─────────────────────────────────────────
// Recommendations types
// ─────────────────────────────────────────

export interface RecommendationItem {
  cluster_id: string
  niche_label: string
  title: string | null
  summary: string | null
  key_insights: string[]
  post_score: number
  urgency: 'now' | 'soon' | 'fading'
  best_platform: 'linkedin' | 'newsletter' | 'youtube'
  reason: string
  signals: {
    velocity_score: number
    source_diversity: number
    recency_hours: number
    audience_fit: number
  }
  content_idea: ContentIdea | null
  all_ideas: ContentIdea[]
  last_updated_at: string
}

export interface RecommendationsResponse {
  recommendations: RecommendationItem[]
  generated_at: string
}
