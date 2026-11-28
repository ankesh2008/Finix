import { NextRequest, NextResponse } from 'next/server'
import { verifyCronSecret } from '@/lib/cron-guard'
import { createSupabaseAdminClient } from '@/lib/supabase/server'
import { scoreNicheClusters } from '@/lib/scoring/scorer'
import type { Niche } from '@/types'

/**
 * GET /api/cron/score
 *
 * Triggered by Vercel Cron 45 minutes after ingestion.
 * Recalculates trend scores for all active clusters.
 * Protected by CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const unauthorized = verifyCronSecret(request)
  if (unauthorized) return unauthorized

  const supabase = createSupabaseAdminClient()

  const { data: niches, error } = await supabase
    .from('niches')
    .select('*')
    .eq('is_active', true)

  if (error || !niches) {
    return NextResponse.json({ error: error?.message }, { status: 500 })
  }

  let totalScored = 0

  for (const niche of niches as Niche[]) {
    const count = await scoreNicheClusters(supabase, niche.id)
    totalScored += count
    console.log(`[Cron/Score] ${niche.slug}: scored ${count} clusters`)
  }

  return NextResponse.json({ ok: true, clusters_scored: totalScored })
}
