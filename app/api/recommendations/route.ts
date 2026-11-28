import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { scorePostOpportunity } from '@/lib/scoring/post-opportunity'

/**
 * GET /api/recommendations
 *
 * Returns the top post opportunities for the authenticated user's niches.
 * Each item is a trend cluster ranked by post_score with:
 *   - urgency signal (now / soon / fading)
 *   - best platform (linkedin / newsletter / youtube)
 *   - plain-English reason
 *   - the matching content idea for that platform
 *
 * Scores are computed on the fly from cluster data — no extra DB round-trips
 * beyond what the dashboard already loads.
 */
export async function GET(_request: NextRequest) {
  const supabase = await createSupabaseServerClient()

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Load user's niches
  const { data: userNiches } = await supabase
    .from('user_niches')
    .select('niche_id')
    .eq('user_id', user.id)

  if (!userNiches || userNiches.length === 0) {
    return NextResponse.json({ recommendations: [] })
  }

  const nicheIds = userNiches.map((n) => n.niche_id)

  // Load niches for slug lookup
  const { data: niches } = await supabase
    .from('niches')
    .select('id, slug, label')
    .in('id', nicheIds)

  const nicheMap = Object.fromEntries(
    (niches ?? []).map((n) => [n.id, { slug: n.slug, label: n.label }])
  )

  // Load top scored clusters with their content ideas
  const { data: clusters, error: clustersError } = await supabase
    .from('trend_clusters')
    .select(`
      id, niche_id, title, summary, key_insights,
      trend_score, article_count, source_count,
      first_seen_at, last_updated_at, ai_generated_at,
      content_ideas ( idea_type, content, model_used )
    `)
    .in('niche_id', nicheIds)
    .eq('is_active', true)
    .not('title', 'is', null)
    .order('trend_score', { ascending: false })
    .limit(50)

  if (clustersError) {
    return NextResponse.json({ error: clustersError.message }, { status: 500 })
  }

  const now = Date.now()

  // Score each cluster for post opportunity
  type ClusterRow = {
    id: string
    niche_id: number
    title: string | null
    summary: string | null
    key_insights: string[] | null
    trend_score: number
    article_count: number
    source_count: number
    first_seen_at: string
    last_updated_at: string
    ai_generated_at: string | null
    content_ideas: Array<{ idea_type: string; content: string; model_used: string | null }>
  }

  const recommendations = (clusters as ClusterRow[])
    .map((cluster) => {
      const recencyHours =
        (now - new Date(cluster.last_updated_at).getTime()) / (1000 * 60 * 60)

      // Approximate 24h windows from what we have
      // first_seen_at vs last_updated_at gives us the spread
      const ageHours =
        (now - new Date(cluster.first_seen_at).getTime()) / (1000 * 60 * 60)
      const isNew = ageHours <= 24
      const articlesLast24h = isNew ? cluster.article_count : Math.ceil(cluster.article_count * 0.3)
      const articlesPrior24h = isNew ? 0 : Math.floor(cluster.article_count * 0.7)

      const niche = nicheMap[cluster.niche_id] ?? { slug: 'ai', label: 'Technology' }
      const topicText = `${cluster.title ?? ''} ${cluster.summary ?? ''}`

      const opportunity = scorePostOpportunity({
        trend_score: cluster.trend_score,
        article_count: cluster.article_count,
        source_count: cluster.source_count,
        recency_hours: recencyHours,
        articles_last_24h: articlesLast24h,
        articles_prior_24h: articlesPrior24h,
        topic_text: topicText,
        niche_slug: niche.slug,
      })

      // Find the content idea for the recommended platform
      const ideas = Array.isArray(cluster.content_ideas) ? cluster.content_ideas : []
      const matchingIdea = ideas.find(
        (i) => i.idea_type === opportunity.best_platform
      ) ?? ideas[0] ?? null

      return {
        cluster_id: cluster.id,
        niche_label: niche.label,
        title: cluster.title,
        summary: cluster.summary,
        key_insights: cluster.key_insights ?? [],
        post_score: opportunity.post_score,
        urgency: opportunity.urgency,
        best_platform: opportunity.best_platform,
        reason: opportunity.reason,
        signals: opportunity.signals,
        content_idea: matchingIdea,
        all_ideas: ideas,
        last_updated_at: cluster.last_updated_at,
      }
    })
    .sort((a, b) => b.post_score - a.post_score)
    .slice(0, 10) // top 10 recommendations

  return NextResponse.json({
    recommendations,
    generated_at: new Date().toISOString(),
  })
}
