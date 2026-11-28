import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { createSupabaseAdminClient } from '@/lib/supabase/server'

/**
 * GET /auth/callback
 *
 * Handles the redirect from Supabase email confirmation links.
 * 1. Exchanges the one-time code for a session cookie.
 * 2. Guarantees a user_profiles row exists (safety net if trigger failed).
 * 3. Redirects to /onboarding (or ?next= param).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/onboarding'

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=confirmation_failed`)
  }

  const supabase = await createSupabaseServerClient()
  const { data: sessionData, error: sessionError } = await supabase.auth.exchangeCodeForSession(code)

  if (sessionError || !sessionData.user) {
    console.error('[Auth Callback] exchangeCodeForSession error:', sessionError?.message)
    return NextResponse.redirect(`${origin}/login?error=confirmation_failed`)
  }

  const user = sessionData.user

  // Safety net: ensure user_profiles row exists regardless of trigger state
  const admin = createSupabaseAdminClient()
  const { error: profileError } = await admin
    .from('user_profiles')
    .upsert(
      {
        id: user.id,
        email: user.email ?? '',
        display_name: (user.user_metadata?.display_name as string | undefined) ?? null,
      },
      { onConflict: 'id', ignoreDuplicates: true }
    )

  if (profileError) {
    console.error('[Auth Callback] Profile upsert failed:', profileError.message)
    // Non-fatal — continue to onboarding anyway
  }

  return NextResponse.redirect(`${origin}${next}`)
}
