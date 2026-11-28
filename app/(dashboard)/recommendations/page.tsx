'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Navbar } from '@/components/ui/Navbar'
import { RecommendationCard } from '@/components/dashboard/RecommendationCard'
import type { RecommendationItem, RecommendationsResponse } from '@/types'

const URGENCY_TABS = [
  { id: 'all',    label: 'All' },
  { id: 'now',    label: '🔴 Post now' },
  { id: 'soon',   label: '🟡 Post soon' },
  { id: 'fading', label: '⚫ Fading' },
] as const

type UrgencyFilter = 'all' | 'now' | 'soon' | 'fading'

export default function RecommendationsPage() {
  const router = useRouter()
  const [data, setData] = useState<RecommendationsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('all')
  const [platformFilter, setPlatformFilter] = useState<string>('all')
  const hasFetched = useRef(false)

  const fetchRecommendations = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/recommendations')
      if (res.status === 401) { router.push('/login'); return }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setData(await res.json())
    } catch (err) {
      setError('Failed to load recommendations.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    if (hasFetched.current) return
    hasFetched.current = true
    void fetchRecommendations()
  }, [fetchRecommendations])

  const items: RecommendationItem[] = data?.recommendations ?? []

  const filtered = items.filter((item) => {
    if (urgencyFilter !== 'all' && item.urgency !== urgencyFilter) return false
    if (platformFilter !== 'all' && item.best_platform !== platformFilter) return false
    return true
  })

  const counts = {
    now:    items.filter(i => i.urgency === 'now').length,
    soon:   items.filter(i => i.urgency === 'soon').length,
    fading: items.filter(i => i.urgency === 'fading').length,
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-4xl px-6 py-8">
        {/* Header */}
        <div className="mb-6">
          <div className="mb-1 flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">Best to post</h1>
            {counts.now > 0 && (
              <span className="rounded-full bg-emerald-900 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                {counts.now} trending now
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-500">
            Ranked by post opportunity score — a mix of trend velocity, source spread, recency, and platform fit.
            {data?.generated_at && (
              <span className="ml-2 text-zinc-700">
                Updated {new Date(data.generated_at).toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>

        {/* Filters */}
        <div className="mb-6 flex flex-wrap gap-4">
          {/* Urgency tabs */}
          <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
            {URGENCY_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setUrgencyFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  urgencyFilter === tab.id
                    ? 'bg-zinc-700 text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {tab.label}
                {tab.id !== 'all' && counts[tab.id] > 0 && (
                  <span className="ml-1.5 text-zinc-600">{counts[tab.id]}</span>
                )}
              </button>
            ))}
          </div>

          {/* Platform filter */}
          <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
            {[
              { id: 'all',        label: 'All platforms' },
              { id: 'linkedin',   label: '💼 LinkedIn' },
              { id: 'newsletter', label: '📧 Newsletter' },
              { id: 'youtube',    label: '▶️ YouTube' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setPlatformFilter(p.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  platformFilter === p.id
                    ? 'bg-zinc-700 text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => void fetchRecommendations()}
            disabled={loading}
            className="ml-auto rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 hover:border-zinc-500 hover:text-white disabled:opacity-50 transition-colors"
          >
            {loading ? 'Loading…' : '↻ Refresh'}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-800 bg-red-950 px-5 py-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* Skeleton */}
        {loading && !data && (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-48 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && filtered.length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-16 text-center">
            <div className="mb-3 text-4xl">📭</div>
            <p className="text-zinc-400">
              {items.length === 0
                ? 'No recommendations yet — make sure you have selected niches and data has been ingested.'
                : 'No trends match the selected filters.'}
            </p>
          </div>
        )}

        {/* Recommendation cards */}
        {filtered.length > 0 && (
          <div className="space-y-4">
            {filtered.map((item, i) => (
              <RecommendationCard key={item.cluster_id} item={item} rank={i + 1} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
