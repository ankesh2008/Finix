import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'

/**
 * GET /api/dashboard?q=...
 *
 * Returns the top trend clusters for the authenticated user's subscribed niches.
 * Ordered by trend_score DESC. Optionally filters by search query `q`.
 *
 * Response: DashboardResponse
 */
export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const q = request.nextUrl.searchParams.get('q')?.trim().toLowerCase() ?? ''

  // Verify auth
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Load user's subscribed niche IDs and saved cluster IDs in parallel
  const [nichesResult, savedResult] = await Promise.all([
    supabase.from('user_niches').select('niche_id').eq('user_id', user.id),
    supabase.from('user_saved_trends').select('cluster_id, notes').eq('user_id', user.id),
  ])

  if (nichesResult.error) {
    return NextResponse.json({ error: nichesResult.error.message }, { status: 500 })
  }

  const userNiches = nichesResult.data
  if (!userNiches || userNiches.length === 0) {
    return NextResponse.json({ trends: [], last_updated: new Date().toISOString() })
  }

  const nicheIds = userNiches.map((n) => n.niche_id)
  const savedMap = new Map(
    (savedResult.data ?? []).map((s) => [s.cluster_id, s.notes ?? null])
  )

  const fetchLimit = q ? 100 : 60

  // Load top clusters for subscribed niches (include image_url when migration 005 is applied)
  let { data: clusters, error: clustersError } = await supabase
    .from('trend_clusters')
    .select(`
      *,
      niches ( id, slug, label, description, is_active ),
      article_cluster_map (
        articles (
          id, title, url, published_at, image_url,
          feed_sources ( name )
        )
      ),
      content_ideas ( id, cluster_id, idea_type, content, generated_at, model_used )
    `)
    .in('niche_id', nicheIds)
    .eq('is_active', true)
    .not('title', 'is', null)
    .order('trend_score', { ascending: false })
    .limit(fetchLimit)

  // Fallback query without image_url if migration 005 has not been applied yet
  if (clustersError && clustersError.message.includes('image_url')) {
    const fallback = await supabase
      .from('trend_clusters')
      .select(`
        *,
        niches ( id, slug, label, description, is_active ),
        article_cluster_map (
          articles (
            id, title, url, published_at,
            feed_sources ( name )
          )
        ),
        content_ideas ( id, cluster_id, idea_type, content, generated_at, model_used )
      `)
      .in('niche_id', nicheIds)
      .eq('is_active', true)
      .not('title', 'is', null)
      .order('trend_score', { ascending: false })
      .limit(fetchLimit)
    clusters = fallback.data
    clustersError = fallback.error
  }

  if (clustersError) {
    return NextResponse.json({ error: clustersError.message }, { status: 500 })
  }

  // Shape the response
  let trends = (clusters ?? []).map((cluster: Record<string, unknown>) => {
    const clusterNiche = cluster['niches'] as {
      id: number
      slug: string
      label: string
      description: string | null
      is_active: boolean
    }
    const articleMaps =
      (cluster['article_cluster_map'] as Array<{
        articles: {
          id: string
          title: string
          url: string
          published_at: string | null
          image_url?: string | null
          feed_sources: { name: string } | null
        }
      }>) ?? []
    const contentIdeas =
      (cluster['content_ideas'] as Array<{
        id: string
        cluster_id: string
        idea_type: string
        content: string
        generated_at: string
        model_used: string | null
      }>) ?? []

    const clusterId = cluster['id'] as string

    return {
      cluster: {
        id: clusterId,
        niche_id: cluster['niche_id'],
        title: cluster['title'] as string | null,
        summary: cluster['summary'] as string | null,
        key_insights: cluster['key_insights'] as string[] | null,
        trend_score: cluster['trend_score'],
        article_count: cluster['article_count'],
        source_count: cluster['source_count'],
        first_seen_at: cluster['first_seen_at'],
        last_updated_at: cluster['last_updated_at'],
        score_breakdown: cluster['score_breakdown'],
        ai_generated_at: cluster['ai_generated_at'],
        post_opportunity: cluster['post_opportunity'] ?? null,
        cover_image_url: (cluster['cover_image_url'] as string | null | undefined) ?? null,
        is_active: cluster['is_active'],
      },
      niche: clusterNiche,
      articles: articleMaps
        .map((m) => m.articles)
        .filter(Boolean)
        .slice(0, 5)
        .map((a) => ({
          id: a.id,
          title: a.title,
          url: a.url,
          source_name: a.feed_sources?.name ?? 'Unknown',
          published_at: a.published_at,
          image_url: a.image_url ?? null,
        })),
      content_ideas: contentIdeas,
      is_saved: savedMap.has(clusterId),
      saved_notes: savedMap.get(clusterId) ?? null,
    }
  })

  if (q) {
    trends = trends
      .filter((t) => {
        const haystack = [
          t.cluster.title ?? '',
          t.cluster.summary ?? '',
          t.niche?.label ?? '',
          ...(t.cluster.key_insights ?? []),
          ...t.articles.map((a) => `${a.title} ${a.source_name}`),
        ]
          .join(' ')
          .toLowerCase()
        return haystack.includes(q)
      })
      .slice(0, 60)
  }

  return NextResponse.json({
    trends,
    last_updated: new Date().toISOString(),
  })
}
