'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { TrendCard } from '@/components/dashboard/TrendCard'
import { NicheFilter } from '@/components/dashboard/NicheFilter'
import { Navbar } from '@/components/ui/Navbar'
import type { TrendCardData, DashboardResponse } from '@/types'

export default function DashboardPage() {
  const router = useRouter()
  const [data, setData] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncStatus, setSyncStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeNicheId, setActiveNicheId] = useState<number | null>(null)
  const [savedOnly, setSavedOnly] = useState(false)
  const hasFetched = useRef(false)

  const fetchDashboard = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/dashboard')
      if (res.status === 401) {
        router.push('/login')
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json: DashboardResponse = await res.json()
      setData(json)
    } catch (err) {
      setError('Failed to load your dashboard. Please try again.')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [router])

  // Initial load — runs once on mount
  useEffect(() => {
    if (hasFetched.current) return
    hasFetched.current = true
    void fetchDashboard()
  }, [fetchDashboard])

  async function handleSyncNews() {
    setSyncing(true)
    setError(null)
    setSyncStatus(null)
    try {
      const res = await fetch('/api/sync', { method: 'POST' })
      if (res.status === 401) {
        router.push('/login')
        return
      }
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.error ?? `HTTP ${res.status}`)
      }
      setSyncStatus(
        `Synced ${json.articles_new ?? 0} new article${json.articles_new === 1 ? '' : 's'} · ${json.summarized ?? 0} trend${json.summarized === 1 ? '' : 's'} summarised`
      )
      await fetchDashboard()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch latest news.')
    } finally {
      setSyncing(false)
    }
  }

  async function handleRegenerate(clusterId: string) {
    try {
      const res = await fetch('/api/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cluster_id: clusterId }),
      })
      if (res.ok) await fetchDashboard()
    } catch (err) {
      console.error('[Regenerate] Failed:', err)
    }
  }

  async function handleToggleSave(clusterId: string, currentlySaved: boolean) {
    // Optimistic update
    setData((prev) =>
      prev
        ? {
            ...prev,
            trends: prev.trends.map((t) =>
              t.cluster.id === clusterId ? { ...t, is_saved: !currentlySaved } : t
            ),
          }
        : prev
    )

    try {
      const res = await fetch('/api/saved', {
        method: currentlySaved ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cluster_id: clusterId }),
      })
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
    } catch (err) {
      console.error('[Save] Failed:', err)
      // Revert on failure
      setData((prev) =>
        prev
          ? {
              ...prev,
              trends: prev.trends.map((t) =>
                t.cluster.id === clusterId ? { ...t, is_saved: currentlySaved } : t
              ),
            }
          : prev
      )
    }
  }

  // Collect unique niches from trends for the filter
  const niches = data
    ? Array.from(new Map(data.trends.map((t) => [t.niche.id, t.niche])).values())
    : []

  const savedCount = data ? data.trends.filter((t) => t.is_saved).length : 0

  const filteredTrends = data
    ? data.trends.filter((t) => {
        if (savedOnly && !t.is_saved) return false
        if (activeNicheId && t.niche.id !== activeNicheId) return false
        return true
      })
    : []

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Your briefing</h1>
            {data?.last_updated && (
              <p className="mt-1 text-sm text-zinc-600">
                Updated {new Date(data.last_updated).toLocaleTimeString()}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => void handleSyncNews()}
              disabled={syncing || loading}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 transition-colors"
            >
              {syncing ? 'Fetching news…' : '✦ Fetch latest news'}
            </button>
            <button
              onClick={() => void fetchDashboard()}
              disabled={loading || syncing}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 hover:border-zinc-500 hover:text-white disabled:opacity-50 transition-colors"
            >
              {loading ? 'Loading…' : '↻ Refresh'}
            </button>
          </div>
        </div>

        {syncStatus && (
          <div className="mb-4 rounded-xl border border-emerald-800 bg-emerald-950/60 px-4 py-2.5 text-sm text-emerald-300">
            {syncStatus}
          </div>
        )}

        {/* Niche & Saved filters */}
        {data && data.trends.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            {niches.length > 1 ? (
              <NicheFilter
                niches={niches}
                activeNicheId={activeNicheId}
                onChange={setActiveNicheId}
              />
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={() => setSavedOnly((prev) => !prev)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                savedOnly
                  ? 'bg-emerald-500 text-white'
                  : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              ★ Saved{savedCount > 0 ? ` (${savedCount})` : ''}
            </button>
          </div>
        )}

        {/* States */}
        {error && (
          <div className="rounded-xl border border-red-800 bg-red-950 px-5 py-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {loading && !data && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-72 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900"
              />
            ))}
          </div>
        )}

        {!loading && !error && filteredTrends.length === 0 && (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-12 text-center">
            <p className="text-zinc-400">
              {data?.trends.length === 0
                ? 'No trends yet — check your subscribed niches or wait for the next ingestion run.'
                : savedOnly
                  ? 'No saved trends match your current filter.'
                  : 'No trends match the selected filter.'}
            </p>
            {data?.trends.length === 0 && (
              <Link
                href="/onboarding"
                className="mt-4 inline-block rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors"
              >
                Manage niches →
              </Link>
            )}
          </div>
        )}

        {filteredTrends.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTrends.map((trend: TrendCardData) => (
              <TrendCard
                key={trend.cluster.id}
                data={trend}
                onRegenerate={handleRegenerate}
                onToggleSave={handleToggleSave}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
