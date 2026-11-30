'use client'

import { Suspense, useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { TrendCard } from '@/components/dashboard/TrendCard'
import { NicheFilter } from '@/components/dashboard/NicheFilter'
import { Navbar } from '@/components/ui/Navbar'
import type { TrendCardData, DashboardResponse } from '@/types'

const PAGE_SIZE = 6

async function requestDashboard(query: string): Promise<
  | { status: 'ok'; data: DashboardResponse }
  | { status: 'unauthorized' }
  | { status: 'error'; message: string }
> {
  try {
    const endpoint = query.trim()
      ? `/api/dashboard?q=${encodeURIComponent(query.trim())}`
      : '/api/dashboard'
    const res = await fetch(endpoint)
    if (res.status === 401) return { status: 'unauthorized' }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json: DashboardResponse = await res.json()
    return { status: 'ok', data: json }
  } catch (err) {
    console.error(err)
    return { status: 'error', message: 'Failed to load your dashboard. Please try again.' }
  }
}

function DashboardInner({ urlQuery }: { urlQuery: string }) {
  const router = useRouter()

  const [data, setData] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [syncStatus, setSyncStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [activeNicheId, setActiveNicheId] = useState<number | null>(null)
  const [savedOnly, setSavedOnly] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [searchInput, setSearchInput] = useState(urlQuery)

  const applyDashboardResult = useCallback(
    (result: Awaited<ReturnType<typeof requestDashboard>>) => {
      if (result.status === 'unauthorized') {
        router.push('/login')
        return
      }
      if (result.status === 'error') {
        setError(result.message)
        setLoading(false)
        return
      }
      setData(result.data)
      setLoading(false)
    },
    [router]
  )

  const fetchDashboard = useCallback(
    async (query: string) => {
      setLoading(true)
      setError(null)
      const result = await requestDashboard(query)
      applyDashboardResult(result)
    },
    [applyDashboardResult]
  )

  useEffect(() => {
    let active = true
    void requestDashboard(urlQuery).then((result) => {
      if (active) applyDashboardResult(result)
    })
    return () => {
      active = false
    }
  }, [applyDashboardResult, urlQuery])

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = searchInput.trim()
    if (trimmed) {
      router.push(`/dashboard?q=${encodeURIComponent(trimmed)}`)
    } else {
      router.push('/dashboard')
    }
  }

  function clearSearch() {
    setSearchInput('')
    router.push('/dashboard')
  }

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
      await fetchDashboard(urlQuery)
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
      if (res.ok) await fetchDashboard(urlQuery)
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

  const totalPages = Math.max(1, Math.ceil(filteredTrends.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = (safePage - 1) * PAGE_SIZE
  const paginatedTrends = filteredTrends.slice(startIndex, startIndex + PAGE_SIZE)

  function goToPage(page: number) {
    const next = Math.max(1, Math.min(page, totalPages))
    setCurrentPage(next)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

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
                {urlQuery ? ` · Filtered by "${urlQuery}"` : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search trends…"
                aria-label="Search trends"
                className="w-44 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none sm:w-56"
              />
              {urlQuery && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="rounded-lg border border-zinc-700 px-2.5 py-2 text-xs text-zinc-400 hover:text-white transition-colors"
                >
                  Clear
                </button>
              )}
            </form>

            <button
              onClick={() => void handleSyncNews()}
              disabled={syncing || loading}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 transition-colors"
            >
              {syncing ? 'Fetching news…' : '✦ Fetch latest news'}
            </button>
            <button
              onClick={() => void fetchDashboard(urlQuery)}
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
                onChange={(id) => {
                  setActiveNicheId(id)
                  setCurrentPage(1)
                }}
              />
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={() => {
                setSavedOnly((prev) => !prev)
                setCurrentPage(1)
              }}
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
              {urlQuery
                ? `No trends matched "${urlQuery}".`
                : data?.trends.length === 0
                  ? 'No trends yet — check your subscribed niches or fetch the latest news.'
                  : savedOnly
                    ? 'No saved trends match your current filter.'
                    : 'No trends match the selected filter.'}
            </p>
            {urlQuery ? (
              <button
                type="button"
                onClick={clearSearch}
                className="mt-4 inline-block rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:border-zinc-500 hover:text-white transition-colors"
              >
                Clear search
              </button>
            ) : data?.trends.length === 0 ? (
              <Link
                href="/onboarding"
                className="mt-4 inline-block rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors"
              >
                Manage niches →
              </Link>
            ) : null}
          </div>
        )}

        {paginatedTrends.length > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {paginatedTrends.map((trend: TrendCardData) => (
                <TrendCard
                  key={trend.cluster.id}
                  data={trend}
                  onRegenerate={handleRegenerate}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-zinc-800 pt-6 sm:flex-row">
                <p className="text-xs text-zinc-500">
                  Showing {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, filteredTrends.length)} of{' '}
                  {filteredTrends.length} trends
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => goToPage(safePage - 1)}
                    disabled={safePage <= 1}
                    className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white disabled:opacity-40 transition-colors"
                  >
                    ← Prev
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => goToPage(page)}
                      aria-current={page === safePage ? 'page' : undefined}
                      className={`min-w-[32px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        page === safePage
                          ? 'bg-emerald-500 text-white'
                          : 'border border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-white'
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => goToPage(safePage + 1)}
                    disabled={safePage >= totalPages}
                    className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-zinc-500 hover:text-white disabled:opacity-40 transition-colors"
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function DashboardContent() {
  const searchParams = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''
  return <DashboardInner key={urlQuery} urlQuery={urlQuery} />
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <Navbar />
          <main className="mx-auto max-w-6xl px-6 py-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-72 animate-pulse rounded-2xl border border-zinc-800 bg-zinc-900"
                />
              ))}
            </div>
          </main>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  )
}
