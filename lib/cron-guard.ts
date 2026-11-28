import { NextRequest, NextResponse } from 'next/server'

/**
 * Verify that a cron request includes the correct CRON_SECRET header.
 * Returns a 401 response if the secret is missing or wrong.
 * Returns null if the request is authorized.
 *
 * Usage:
 *   const unauthorized = verifyCronSecret(request)
 *   if (unauthorized) return unauthorized
 */
export function verifyCronSecret(request: NextRequest): NextResponse | null {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.error('[Cron] CRON_SECRET env var is not set')
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 })
  }

  const authHeader = request.headers.get('authorization')
  const provided = authHeader?.replace('Bearer ', '').trim()

  if (provided !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  return null
}
