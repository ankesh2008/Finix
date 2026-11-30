'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

function getSafeNextPath(nextParam: string | null): string | null {
  if (!nextParam || !nextParam.startsWith('/') || nextParam.startsWith('//')) {
    return null
  }
  return nextParam
}

function getInitialError(
  errorParam: string | null,
  errorCode: string | null,
  errorDescription: string | null
): { message: string | null; showResend: boolean } {
  if (errorCode === 'otp_expired') {
    return {
      message:
        'Your confirmation link has expired or was already used. Enter your email below to request a new link, or sign in if your account is already confirmed.',
      showResend: true,
    }
  }
  if (
    errorParam === 'auth_callback_failed' ||
    errorParam === 'confirmation_failed' ||
    errorParam === 'access_denied'
  ) {
    return {
      message:
        errorDescription ||
        'Email verification link is invalid or expired. Enter your email to resend a new link or sign in.',
      showResend: true,
    }
  }
  return { message: errorDescription, showResend: false }
}

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const initialErr = getInitialError(
    searchParams.get('error'),
    searchParams.get('error_code'),
    searchParams.get('error_description')
  )
  const nextPath = getSafeNextPath(searchParams.get('next'))

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(initialErr.message)
  const [loading, setLoading] = useState(false)
  const [unconfirmedEmail, setUnconfirmedEmail] = useState(initialErr.showResend)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setResendMessage(null)
    setUnconfirmedEmail(false)
    setLoading(true)

    const cleanEmail = email.trim()
    const supabase = createSupabaseBrowserClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    })

    if (error) {
      setError(error.message)
      if (error.message.toLowerCase().includes('email not confirmed')) {
        setUnconfirmedEmail(true)
      }
      setLoading(false)
      return
    }

    let destination = nextPath ?? '/dashboard'
    if (!nextPath && data.user) {
      const { data: niches } = await supabase
        .from('user_niches')
        .select('niche_id')
        .eq('user_id', data.user.id)
        .limit(1)

      if (!niches || niches.length === 0) {
        destination = '/onboarding'
      }
    }

    router.replace(destination)
    router.refresh()
  }

  async function handleResendConfirmation() {
    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Enter your email address in the Email field above, then click Resend confirmation email.')
      return
    }

    setResending(true)
    setResendMessage(null)
    const supabase = createSupabaseBrowserClient()
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
      },
    })

    if (error) {
      setError(error.message)
    } else {
      setError(null)
      setResendMessage('Confirmation email sent. Please check your inbox and spam folder.')
    }
    setResending(false)
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 block text-center text-sm text-zinc-500 hover:text-zinc-300">
          ← Back to Finix
        </Link>

        <h1 className="mb-6 text-2xl font-bold text-white">Sign in</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm text-zinc-400">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-white placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm text-zinc-400">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-white placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-800 bg-red-950 px-4 py-2.5 text-sm text-red-400">
              <p>{error}</p>
              {unconfirmedEmail && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resending}
                  className="mt-2 text-xs font-medium text-emerald-400 underline hover:text-emerald-300 disabled:opacity-50"
                >
                  {resending ? 'Sending confirmation email…' : 'Resend confirmation email'}
                </button>
              )}
            </div>
          )}

          {resendMessage && (
            <p className="rounded-lg border border-emerald-800 bg-emerald-950 px-4 py-2.5 text-sm text-emerald-300">
              {resendMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-500 py-2.5 font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-500">
          No account?{' '}
          <Link href="/signup" className="text-emerald-400 hover:text-emerald-300">
            Sign up
          </Link>
        </p>
      </div>
    </main>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <div className="text-zinc-500">Loading…</div>
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  )
}
