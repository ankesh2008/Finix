import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { z } from 'zod'

/**
 * GET /api/niches
 * Returns all active niches. No auth required — niches are public.
 * If the user is authenticated, also returns which niches they subscribe to.
 *
 * POST /api/niches
 * Update the authenticated user's niche subscriptions.
 * Body: { niche_ids: number[] }
 */

const UpdateNichesSchema = z.object({
  niche_ids: z.array(z.number().int().positive()).min(1).max(10),
})

export async function GET(_request: NextRequest) {
  const supabase = await createSupabaseServerClient()

  // Niches are public — fetch them regardless of auth state
  const { data: nichesData, error: nichesError } = await supabase
    .from('niches')
    .select('*')
    .eq('is_active', true)
    .order('label')

  if (nichesError) {
    return NextResponse.json({ error: nichesError.message }, { status: 500 })
  }

  // Optionally enrich with subscription state if the user is logged in
  const { data: { user } } = await supabase.auth.getUser()

  let subscribedIds = new Set<number>()
  if (user) {
    const { data: userNiches } = await supabase
      .from('user_niches')
      .select('niche_id')
      .eq('user_id', user.id)
    subscribedIds = new Set((userNiches ?? []).map((n) => n.niche_id))
  }

  const niches = (nichesData ?? []).map((n) => ({
    ...n,
    subscribed: subscribedIds.has(n.id),
  }))

  return NextResponse.json({ niches })
}

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient()

  // POST requires auth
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

  const parsed = UpdateNichesSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten() },
      { status: 400 }
    )
  }

  const { niche_ids } = parsed.data

  // Ensure user_profiles row exists (in case user signed up before trigger setup)
  const { error: profileError } = await supabase
    .from('user_profiles')
    .upsert(
      {
        id: user.id,
        email: user.email ?? '',
        display_name:
          (user.user_metadata?.display_name as string | undefined) ?? null,
      },
      { onConflict: 'id' }
    )

  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 500 })
  }

  // Replace all subscriptions atomically
  const { error: deleteError } = await supabase
    .from('user_niches')
    .delete()
    .eq('user_id', user.id)

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 })
  }

  const rows = niche_ids.map((id) => ({ user_id: user.id, niche_id: id }))
  const { error: insertError } = await supabase.from('user_niches').insert(rows)

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, subscribed: niche_ids })
}
