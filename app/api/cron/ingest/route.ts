import { NextRequest, NextResponse } from 'next/server'
import { verifyCronSecret } from '@/lib/cron-guard'
import { createSupabaseAdminClient } from '@/lib/supabase/server'
import { runIngestionPipeline } from '@/lib/ingestion/pipeline'
import type { Niche } from '@/types'

/**
 * GET /api/cron/ingest
 *
 * Triggered by Vercel Cron every 4 hours.
 * Runs the ingestion pipeline for all active niches sequentially.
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
    return NextResponse.json(
      { error: 'Failed to load niches', details: error?.message },
      { status: 500 }
    )
  }

  const results = []

  for (const niche of niches as Niche[]) {
    console.log(`[Cron/Ingest] Starting pipeline for niche: ${niche.slug}`)
    const result = await runIngestionPipeline(niche)
    results.push(result)
    console.log(`[Cron/Ingest] ${niche.slug}: ${JSON.stringify(result)}`)
  }

  const failed = results.filter((r) => r.status === 'failed')

  return NextResponse.json({
    ok: true,
    niches_processed: results.length,
    failed_niches: failed.length,
    results,
  })
}
