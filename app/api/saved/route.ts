import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { z } from 'zod'

const SaveTrendSchema = z.object({
  cluster_id: z.string().uuid(),
  notes: z.string().max(2000).optional().nullable(),
})

/**
 * GET /api/saved
 * Returns the authenticated user's saved trend cluster IDs and notes.
 */
export async function GET() {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data, error } = await supabase
    .from('user_saved_trends')
    .select('cluster_id, saved_at, notes')
    .eq('user_id', user.id)
    .order('saved_at', { ascending: false })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    saved_ids: (data ?? []).map((r) => r.cluster_id),
    saved: data ?? [],
  })
}

/**
 * POST /api/saved
 * Bookmarks a trend cluster (and optional notes) for the current user.
 */
export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = SaveTrendSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 }
    )
  }

  const { cluster_id, notes } = parsed.data

  // Ensure user_profiles row exists (FK requirement on user_saved_trends)
  await supabase.from('user_profiles').upsert(
    {
      id: user.id,
      email: user.email ?? '',
      display_name:
        (user.user_metadata?.display_name as string | undefined) ?? null,
    },
    { onConflict: 'id' }
  )

  const { error } = await supabase.from('user_saved_trends').upsert(
    {
      user_id: user.id,
      cluster_id,
      notes: notes ?? null,
      saved_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,cluster_id' }
  )

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, cluster_id })
}

/**
 * DELETE /api/saved
 * Removes a saved trend cluster for the current user.
 */
export async function DELETE(request: NextRequest) {
  const supabase = await createSupabaseServerClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let clusterId = request.nextUrl.searchParams.get('cluster_id')
  if (!clusterId) {
    try {
      const body = (await request.json()) as { cluster_id?: string }
      clusterId = body.cluster_id ?? null
    } catch {
      clusterId = null
    }
  }

  const idParsed = z.string().uuid().safeParse(clusterId)
  if (!idParsed.success) {
    return NextResponse.json({ error: 'Invalid cluster_id' }, { status: 400 })
  }

  const { error } = await supabase
    .from('user_saved_trends')
    .delete()
    .eq('user_id', user.id)
    .eq('cluster_id', idParsed.data)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, cluster_id: idParsed.data })
}
