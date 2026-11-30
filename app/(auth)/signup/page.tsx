'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

export default function SignupPage() {
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [needsConfirmation, setNeedsConfirmation] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setResendMessage(null)
    setLoading(true)

    const cleanName = name.trim()
    const cleanEmail = email.trim()

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      setLoading(false)
      return
    }

    const emailRedirectTo = `${window.location.origin}/auth/callback?next=/onboarding`
    const supabase = createSupabaseBrowserClient()

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { display_name: cleanName },
        emailRedirectTo,
      },
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    // Supabase returns empty identities when an account with this email already exists
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setError('An account with this email already exists. Please sign in instead.')
      setLoading(false)
      return
    }

    // If Supabase issued a live session (email confirmation disabled), proceed immediately
    if (data.session) {
      router.replace('/onboarding')
      router.refresh()
      return
    }

    // Otherwise email confirmation is required before a session exists
    setEmail(cleanEmail)
    setNeedsConfirmation(true)
    setLoading(false)
  }

  async function handleResend() {
    setResending(true)
    setError(null)
    setResendMessage(null)

    const supabase = createSupabaseBrowserClient()
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
      },
    })

    if (error) {
      setError(error.message)
    } else {
      setResendMessage('Confirmation email sent. Please check your inbox and spam folder.')
    }
    setResending(false)
  }

  if (needsConfirmation) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center">
          <div className="mb-3 text-3xl">✉️</div>
          <h1 className="mb-2 text-2xl font-bold text-white">Check your email</h1>
          <p className="mb-6 text-sm leading-relaxed text-zinc-400">
            We sent a confirmation link to <span className="font-medium text-white">{email}</span>.
            Open the link to activate your account and pick your niches.
          </p>

          {error && (
            <p className="mb-4 rounded-lg border border-red-800 bg-red-950 px-4 py-2.5 text-sm text-red-400">
              {error}
            </p>
          )}

          {resendMessage && (
            <p className="mb-4 rounded-lg border border-emerald-800 bg-emerald-950 px-4 py-2.5 text-sm text-emerald-300">
              {resendMessage}
            </p>
          )}

          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="mb-3 w-full rounded-lg border border-zinc-700 py-2.5 text-sm font-medium text-zinc-200 hover:border-zinc-500 disabled:opacity-50 transition-colors"
          >
            {resending ? 'Sending…' : 'Resend confirmation email'}
          </button>

          <Link
            href="/login"
            className="block w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors"
          >
            Go to sign in
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 block text-center text-sm text-zinc-500 hover:text-zinc-300">
          ← Back to Finix
        </Link>

        <h1 className="mb-6 text-2xl font-bold text-white">Create account</h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm text-zinc-400">
              Name
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-white placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
              placeholder="Your name"
            />
          </div>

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
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-white placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
              placeholder="Min. 8 characters"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-800 bg-red-950 px-4 py-2.5 text-sm text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-500 py-2.5 font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-500">
          Already have an account?{' '}
          <Link href="/login" className="text-emerald-400 hover:text-emerald-300">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  )
}
