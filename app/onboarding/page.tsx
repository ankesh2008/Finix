'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

interface Niche {
  id: number
  slug: string
  label: string
  description: string | null
  subscribed: boolean
}

const NICHE_ICONS: Record<string, string> = {
  ai:            '🤖',
  cybersecurity: '🔒',
  startups:      '🚀',
  web3:          '⛓️',
  'climate-tech': '🌱',
  marketing:     '📢',
}

async function fetchNichesData(): Promise<
  | { status: 'ok'; niches: Niche[] }
  | { status: 'unauthorized' }
  | { status: 'error'; message: string }
> {
  try {
    const res = await fetch('/api/niches')
    if (res.status === 401) return { status: 'unauthorized' }
    const data = await res.json()
    if (!res.ok) {
      return { status: 'error', message: data.error ?? 'Failed to load niches' }
    }
    return { status: 'ok', niches: data.niches ?? [] }
  } catch {
    return { status: 'error', message: 'Failed to load niches. Please try again.' }
  }
}

export default function OnboardingPage() {
  const router = useRouter()
  const [niches, setNiches] = useState<Niche[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const applyNichesResult = useCallback(
    (result: Awaited<ReturnType<typeof fetchNichesData>>) => {
      if (result.status === 'unauthorized') {
        router.replace('/login?next=/onboarding')
        return
      }
      if (result.status === 'error') {
        setError(result.message)
        setLoading(false)
        return
      }
      setNiches(result.niches)
      setSelected(new Set(result.niches.filter((n) => n.subscribed).map((n) => n.id)))
      setLoading(false)
    },
    [router]
  )

  useEffect(() => {
    let active = true
    void fetchNichesData().then((result) => {
      if (active) applyNichesResult(result)
    })
    return () => {
      active = false
    }
  }, [applyNichesResult])

  async function handleRetry() {
    setLoading(true)
    setError(null)
    const result = await fetchNichesData()
    applyNichesResult(result)
  }

  function toggleNiche(id: number) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  async function handleContinue() {
    if (selected.size === 0) {
      setError('Select at least one niche to continue.')
      return
    }

    setSaving(true)
    setError(null)

    const response = await fetch('/api/niches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ niche_ids: Array.from(selected) }),
    })

    if (response.status === 401) {
      router.replace('/login?next=/onboarding')
      return
    }

    if (!response.ok) {
      const data = await response.json()
      setError(data.error ?? 'Failed to save preferences')
      setSaving(false)
      return
    }

    router.push('/dashboard')
    router.refresh()
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="text-zinc-500">Loading…</div>
      </main>
    )
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-xl">
        <div className="mb-2 text-sm text-emerald-400 font-medium">Step 1 of 1</div>
        <h1 className="mb-2 text-3xl font-bold text-white">Pick your niches</h1>
        <p className="mb-8 text-zinc-400">
          Finix will monitor news and surface trends for the topics you choose.
          You can change this anytime.
        </p>

        {niches.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {niches.map((niche) => {
              const isSelected = selected.has(niche.id)
              return (
                <button
                  key={niche.id}
                  type="button"
                  onClick={() => toggleNiche(niche.id)}
                  className={`rounded-xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-950 text-white'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  <div className="mb-1.5 text-2xl">
                    {NICHE_ICONS[niche.slug] ?? '📰'}
                  </div>
                  <div className="font-semibold">{niche.label}</div>
                  {niche.description && (
                    <div className="mt-1 text-xs text-zinc-500 line-clamp-2">
                      {niche.description}
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-center">
            <p className="mb-3 text-sm text-zinc-400">
              No niches could be loaded right now.
            </p>
            <button
              type="button"
              onClick={() => void handleRetry()}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:border-zinc-500 hover:text-white transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-red-800 bg-red-950 px-4 py-2.5 text-sm text-red-400">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleContinue}
          disabled={saving || selected.size === 0}
          className="mt-8 w-full rounded-lg bg-emerald-500 py-3 font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving…' : `Continue with ${selected.size} niche${selected.size !== 1 ? 's' : ''}`}
        </button>
      </div>
    </main>
  )
}
