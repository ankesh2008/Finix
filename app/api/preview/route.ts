import { NextResponse } from 'next/server'
import { createSupabaseAdminClient } from '@/lib/supabase/server'

/**
 * GET /api/preview
 *
 * Public, read-only endpoint for the landing page's live laptop preview and stats.
 * Returns only non-sensitive top trend headlines, niche labels, and active counts.
 */
export async function GET() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return NextResponse.json({
      trends: [],
      stats: { niches_count: 6, sources_count: 34 },
    })
  }

  const supabase = createSupabaseAdminClient()

  const [clustersRes, nichesRes, sourcesRes] = await Promise.all([
    supabase
      .from('trend_clusters')
      .select('id, title, trend_score, last_updated_at, niches ( label )')
      .eq('is_active', true)
      .not('title', 'is', null)
      .order('trend_score', { ascending: false })
      .limit(4),
    supabase
      .from('niches')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
    supabase
      .from('feed_sources')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
  ])

  type PreviewClusterRow = {
    id: string
    title: string
    trend_score: number
    last_updated_at: string
    niches: { label: string } | null
  }

  const trends = ((clustersRes.data ?? []) as unknown as PreviewClusterRow[]).map(
    (c) => ({
      id: c.id,
      title: c.title,
      trend_score: c.trend_score,
      last_updated_at: c.last_updated_at,
      niche_label: c.niches?.label ?? 'Technology',
    })
  )

  return NextResponse.json({
    trends,
    stats: {
      niches_count: nichesRes.count ?? 6,
      sources_count: sourcesRes.count ?? 34,
    },
  })
}
