'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { TrendCard } from '@/components/dashboard/TrendCard'
import { NicheFilter } from '@/components/dashboard/NicheFilter'
import { Navbar } from '@/components/ui/Navbar'
import type { TrendCardData, DashboardResponse } from '@/types'

export default function DashboardPage() {
  const router = useRouter()
  const [data, setData] = useState<DashboardResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeNicheId, setActiveNicheId] = useState<number | null>(null)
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

  // Collect unique niches from trends for the filter
  const niches = data
    ? Array.from(new Map(data.trends.map((t) => [t.niche.id, t.niche])).values())
    : []

  const filteredTrends = data
    ? activeNicheId
      ? data.trends.filter((t) => t.niche.id === activeNicheId)
      : data.trends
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

          <button
            onClick={() => void fetchDashboard()}
            disabled={loading}
            className="shrink-0 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-400 hover:border-zinc-500 hover:text-white disabled:opacity-50 transition-colors"
          >
            {loading ? 'Loading…' : '↻ Refresh'}
          </button>
        </div>

        {/* Niche filter */}
        {niches.length > 1 && (
          <div className="mb-6">
            <NicheFilter
              niches={niches}
              activeNicheId={activeNicheId}
              onChange={setActiveNicheId}
            />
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
                ? 'No trends yet — the first ingestion run will populate your briefing within 4 hours.'
                : 'No trends match the selected filter.'}
            </p>
          </div>
        )}

        {filteredTrends.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTrends.map((trend: TrendCardData) => (
              <TrendCard
                key={trend.cluster.id}
                data={trend}
                onRegenerate={handleRegenerate}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
