'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { TrendCardData } from '@/types'

interface TrendCardProps {
  data: TrendCardData
  onRegenerate?: (clusterId: string) => Promise<void>
}

const IDEA_ICONS = { linkedin: '💼', newsletter: '📧', youtube: '▶️' }
const IDEA_LABELS = { linkedin: 'LinkedIn', newsletter: 'Newsletter', youtube: 'YouTube' }

export function TrendCard({ data, onRegenerate }: TrendCardProps) {
  const { cluster, niche, articles, content_ideas } = data
  const [activeIdea, setActiveIdea] = useState<string | null>(null)
  const [regenerating, setRegenerating] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

  const score = Math.round(cluster.trend_score)

  async function handleRegenerate() {
    if (!onRegenerate) return
    setRegenerating(true)
    await onRegenerate(cluster.id)
    setRegenerating(false)
  }

  async function copyIdea(content: string, ideaType: string) {
    await navigator.clipboard.writeText(content)
    setCopied(ideaType)
    setTimeout(() => setCopied(null), 2000)
  }

  const scoreColor =
    score >= 70 ? 'text-emerald-400' :
    score >= 40 ? 'text-yellow-400' :
    'text-zinc-400'

  return (
    <article className="rounded-2xl border border-zinc-800 bg-zinc-900 overflow-hidden">
      {/* Header */}
      <div className="p-5 pb-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400">
              {niche.label}
            </span>
            <span className={`text-sm font-bold tabular-nums ${scoreColor}`}>
              {score}
            </span>
          </div>
          <span className="shrink-0 text-xs text-zinc-600">
            {cluster.source_count} source{cluster.source_count !== 1 ? 's' : ''} ·{' '}
            {cluster.article_count} article{cluster.article_count !== 1 ? 's' : ''}
          </span>
        </div>

        <h2 className="mb-2 text-base font-semibold leading-snug text-white">
          {cluster.title ?? 'Analyzing trend…'}
        </h2>

        {cluster.summary && (
          <p className="text-sm leading-relaxed text-zinc-400 line-clamp-3">
            {cluster.summary}
          </p>
        )}
      </div>

      {/* Key insights */}
      {cluster.key_insights && cluster.key_insights.length > 0 && (
        <div className="border-t border-zinc-800 px-5 py-3">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-600">
            Key insights
          </h3>
          <ul className="space-y-1">
            {cluster.key_insights.slice(0, 3).map((insight, i) => (
              <li key={i} className="flex gap-2 text-sm text-zinc-400">
                <span className="mt-0.5 shrink-0 text-emerald-500">→</span>
                {insight}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sources */}
      {articles.length > 0 && (
        <div className="border-t border-zinc-800 px-5 py-3">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-600">
            Sources
          </h3>
          <ul className="space-y-1">
            {articles.slice(0, 3).map((article) => (
              <li key={article.id}>
                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-baseline gap-2 text-sm hover:text-white transition-colors"
                >
                  <span className="shrink-0 text-xs text-zinc-600">{article.source_name}</span>
                  <span className="truncate text-zinc-400 hover:text-zinc-200">
                    {article.title}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Content ideas */}
      {content_ideas.length > 0 && (
        <div className="border-t border-zinc-800 px-5 py-3">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-600">
            Content ideas
          </h3>
          <div className="flex gap-2">
            {content_ideas.map((idea) => (
              <button
                key={idea.idea_type}
                onClick={() =>
                  setActiveIdea(activeIdea === idea.idea_type ? null : idea.idea_type)
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeIdea === idea.idea_type
                    ? 'bg-emerald-900 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {IDEA_ICONS[idea.idea_type as keyof typeof IDEA_ICONS]}{' '}
                {IDEA_LABELS[idea.idea_type as keyof typeof IDEA_LABELS]}
              </button>
            ))}
          </div>

          {activeIdea && (
            <div className="mt-3 rounded-lg bg-zinc-800 p-3">
              <p className="text-sm leading-relaxed text-zinc-300">
                {content_ideas.find((i) => i.idea_type === activeIdea)?.content}
              </p>
              <button
                onClick={() => {
                  const idea = content_ideas.find((i) => i.idea_type === activeIdea)
                  if (idea) copyIdea(idea.content, activeIdea)
                }}
                className="mt-2 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                {copied === activeIdea ? '✓ Copied' : 'Copy'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-3">
        <Link
          href={`/trend/${cluster.id}`}
          className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
        >
          View all articles →
        </Link>
        {onRegenerate && (
          <button
            onClick={handleRegenerate}
            disabled={regenerating}
            className="text-xs text-zinc-600 hover:text-zinc-400 disabled:opacity-50 transition-colors"
          >
            {regenerating ? 'Regenerating…' : '↻ Regenerate'}
          </button>
        )}
      </div>
    </article>
  )
}
