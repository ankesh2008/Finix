'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { RecommendationItem } from '@/types'

interface RecommendationCardProps {
  item: RecommendationItem
  rank: number
}

const URGENCY_CONFIG = {
  now: {
    label: 'Post now',
    dot: 'bg-emerald-400 animate-pulse',
    badge: 'border-emerald-700 bg-emerald-950 text-emerald-300',
  },
  soon: {
    label: 'Post soon',
    dot: 'bg-yellow-400',
    badge: 'border-yellow-700 bg-yellow-950 text-yellow-300',
  },
  fading: {
    label: 'Window closing',
    dot: 'bg-zinc-500',
    badge: 'border-zinc-700 bg-zinc-800 text-zinc-400',
  },
}

const PLATFORM_CONFIG = {
  linkedin:   { icon: '💼', label: 'LinkedIn' },
  newsletter: { icon: '📧', label: 'Newsletter' },
  youtube:    { icon: '▶️', label: 'YouTube' },
}

export function RecommendationCard({ item, rank }: RecommendationCardProps) {
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const urgency = URGENCY_CONFIG[item.urgency]
  const platform = PLATFORM_CONFIG[item.best_platform]
  const score = Math.round(item.post_score)

  const scoreColor =
    score >= 70 ? 'text-emerald-400' :
    score >= 45 ? 'text-yellow-400' :
    'text-zinc-500'

  async function copyIdea() {
    if (!item.content_idea) return
    await navigator.clipboard.writeText(item.content_idea.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 overflow-hidden">
      {/* Header row */}
      <div className="flex items-start gap-3 p-5 pb-3">
        {/* Rank */}
        <div className="mt-0.5 shrink-0 flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-xs font-bold text-zinc-400">
          {rank}
        </div>

        <div className="flex-1 min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {/* Urgency badge */}
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${urgency.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${urgency.dot}`} />
              {urgency.label}
            </span>

            {/* Platform badge */}
            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs text-zinc-400">
              {platform.icon} {platform.label}
            </span>

            {/* Niche */}
            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs text-zinc-500">
              {item.niche_label}
            </span>

            {/* Post score */}
            <span className={`ml-auto text-sm font-bold tabular-nums ${scoreColor}`}>
              {score}
            </span>
          </div>

          {/* Title */}
          <h3 className="text-sm font-semibold leading-snug text-white">
            {item.title ?? 'Untitled trend'}
          </h3>
        </div>
      </div>

      {/* Reason */}
      <div className="px-5 pb-3">
        <p className="text-sm leading-relaxed text-zinc-400">{item.reason}</p>
      </div>

      {/* Content idea */}
      {item.content_idea && (
        <div className="mx-5 mb-4 rounded-xl border border-zinc-700 bg-zinc-800 p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-500">
              {platform.icon} Suggested {platform.label} angle
            </span>
            <button
              onClick={copyIdea}
              className="text-xs text-zinc-600 hover:text-zinc-300 transition-colors"
            >
              {copied ? '✓ Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">
            {item.content_idea.content}
          </p>
        </div>
      )}

      {/* Signals (expandable) */}
      <div className="border-t border-zinc-800">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex w-full items-center justify-between px-5 py-2.5 text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
        >
          <span>Why this score?</span>
          <span>{expanded ? '▲' : '▼'}</span>
        </button>

        {expanded && (
          <div className="grid grid-cols-2 gap-2 px-5 pb-4">
            {[
              { label: 'Velocity',         value: `${Math.round(item.signals.velocity_score * 100)}%`,  hint: 'How fast coverage is growing' },
              { label: 'Source spread',    value: `${Math.round(item.signals.source_diversity * 100)}%`, hint: 'Distinct sources / total articles' },
              { label: 'Recency',          value: `${item.signals.recency_hours.toFixed(1)}h ago`,       hint: 'Time since most recent article' },
              { label: 'Audience fit',     value: `${Math.round(item.signals.audience_fit * 100)}%`,     hint: `Topic match for ${platform.label}` },
            ].map(({ label, value, hint }) => (
              <div key={label} className="rounded-lg bg-zinc-800 p-2.5">
                <div className="text-xs font-medium text-zinc-300">{value}</div>
                <div className="text-xs text-zinc-600">{label}</div>
                <div className="mt-0.5 text-xs text-zinc-700">{hint}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-2.5">
        <Link
          href={`/trend/${item.cluster_id}`}
          className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
        >
          View full trend →
        </Link>
        <span className="text-xs text-zinc-700">
          {new Date(item.last_updated_at).toLocaleDateString()}
        </span>
      </div>
    </div>
  )
}
