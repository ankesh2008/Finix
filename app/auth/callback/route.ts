import { NextRequest, NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createSupabaseServerClient, createSupabaseAdminClient } from '@/lib/supabase/server'

function getSafeNextPath(nextParam: string | null): string {
  if (!nextParam || !nextParam.startsWith('/') || nextParam.startsWith('//')) {
    return '/onboarding'
  }
  return nextParam
}

function getPublicBaseUrl(request: NextRequest, fallbackOrigin: string): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https'
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`
  }
  return fallbackOrigin
}

/**
 * GET /auth/callback
 *
 * Handles the redirect from Supabase email confirmation links (PKCE code or OTP token_hash).
 * Uses x-forwarded-host behind Render/Vercel proxies so redirects land on the public domain.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const baseUrl = getPublicBaseUrl(request, origin)

  const errParam = searchParams.get('error')
  const errCode = searchParams.get('error_code')
  const errDesc = searchParams.get('error_description')

  if (errParam || errCode) {
    const loginParams = new URLSearchParams()
    if (errParam) loginParams.set('error', errParam)
    if (errCode) loginParams.set('error_code', errCode)
    if (errDesc) loginParams.set('error_description', errDesc)
    return NextResponse.redirect(`${baseUrl}/login?${loginParams.toString()}`)
  }

  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = getSafeNextPath(searchParams.get('next'))

  const supabase = await createSupabaseServerClient()
  let user = null
  let authErrorMsg: string | null = null

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    user = data.user
    authErrorMsg = error?.message ?? null
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    user = data.user
    authErrorMsg = error?.message ?? null
  } else {
    authErrorMsg = 'Missing verification code or token'
  }

  if (authErrorMsg || !user) {
    console.error('[Auth Callback] Verification failed:', authErrorMsg)
    return NextResponse.redirect(`${baseUrl}/login?error=auth_callback_failed`)
  }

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
  }

  return NextResponse.redirect(`${baseUrl}${next}`)
}
