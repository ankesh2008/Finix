'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import type { TrendCardData } from '@/types'
import { CopyPostPanel } from './CopyPostPanel'
import type { Platform } from '@/lib/ai/post-generator'

interface TrendCardProps {
  data: TrendCardData
  onRegenerate?: (clusterId: string) => Promise<void>
  onToggleSave?: (clusterId: string, currentlySaved: boolean) => Promise<void>
}

const IDEA_ICONS: Record<string, string>  = { linkedin: '💼', newsletter: '📧', youtube: '▶️' }
const IDEA_LABELS: Record<string, string> = { linkedin: 'LinkedIn', newsletter: 'Newsletter', youtube: 'YouTube' }

export function TrendCard({ data, onRegenerate, onToggleSave }: TrendCardProps) {
  const { cluster, niche, articles, is_saved = false } = data
  const [showCopyPanel, setShowCopyPanel] = useState(false)
  const [copyPlatform, setCopyPlatform]   = useState<Platform>('linkedin')
  const [regenerating, setRegenerating]   = useState(false)
  const [saving, setSaving]               = useState(false)

  const score = Math.round(cluster.trend_score)
  const coverImage = cluster.cover_image_url ?? articles.find(a => a.image_url)?.image_url ?? null

  const scoreColor =
    score >= 70 ? 'text-emerald-400' :
    score >= 40 ? 'text-yellow-400' :
    'text-zinc-400'

  async function handleRegenerate() {
    if (!onRegenerate) return
    setRegenerating(true)
    await onRegenerate(cluster.id)
    setRegenerating(false)
  }

  async function handleToggleSave() {
    if (!onToggleSave || saving) return
    setSaving(true)
    await onToggleSave(cluster.id, is_saved)
    setSaving(false)
  }

  function openCopyPanel(platform: Platform) {
    setCopyPlatform(platform)
    setShowCopyPanel(true)
  }

  return (
    <article className="rounded-2xl border border-zinc-800 bg-zinc-900 overflow-hidden flex flex-col">

      {/* Cover image */}
      {coverImage && (
        <div className="relative h-40 w-full overflow-hidden bg-zinc-800">
          <Image
            src={coverImage}
            alt={cluster.title ?? 'Trend image'}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 400px"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
            unoptimized
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-900/80 to-transparent" />
          {/* Score badge over image */}
          <div className="absolute bottom-2 right-3">
            <span className={`text-sm font-bold tabular-nums ${scoreColor}`}>{score}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="p-5 pb-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-400">
              {niche.label}
            </span>
            {!coverImage && (
              <span className={`text-sm font-bold tabular-nums ${scoreColor}`}>{score}</span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-zinc-600">
              {cluster.source_count} source{cluster.source_count !== 1 ? 's' : ''} ·{' '}
              {cluster.article_count} article{cluster.article_count !== 1 ? 's' : ''}
            </span>
            {onToggleSave && (
              <button
                type="button"
                onClick={handleToggleSave}
                disabled={saving}
                aria-label={is_saved ? 'Remove bookmark' : 'Save trend'}
                title={is_saved ? 'Saved' : 'Save trend'}
                className={`rounded-md px-1.5 py-0.5 text-xs transition-colors disabled:opacity-50 ${
                  is_saved
                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-700'
                    : 'text-zinc-500 hover:text-zinc-200 border border-zinc-800'
                }`}
              >
                {is_saved ? '★ Saved' : '☆ Save'}
              </button>
            )}
          </div>
        </div>

        <h2 className="mb-2 text-base font-semibold leading-snug text-white">
          {cluster.title ?? 'Analysing trend…'}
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
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-600">Key insights</h3>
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
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-600">Sources</h3>
          <ul className="space-y-1.5">
            {articles.slice(0, 3).map((article) => (
              <li key={article.id} className="flex items-center gap-2">
                {article.image_url && (
                  <div className="relative h-8 w-12 shrink-0 overflow-hidden rounded bg-zinc-800">
                    <Image
                      src={article.image_url}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="48px"
                      unoptimized
                      onError={(e) => { (e.currentTarget as HTMLImageElement).parentElement!.style.display = 'none' }}
                    />
                  </div>
                )}
                <a
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-w-0 flex-1 items-baseline gap-2 text-sm hover:text-white transition-colors"
                >
                  <span className="shrink-0 text-xs text-zinc-600">{article.source_name}</span>
                  <span className="truncate text-zinc-400 hover:text-zinc-200">{article.title}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Copy post panel (expanded inline) */}
      {showCopyPanel && (
        <div className="border-t border-zinc-800 p-4">
          <CopyPostPanel
            clusterId={cluster.id}
            clusterTitle={cluster.title ?? ''}
            defaultPlatform={copyPlatform}
            onClose={() => setShowCopyPanel(false)}
          />
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto border-t border-zinc-800 px-5 py-3">
        {/* Platform quick-copy buttons */}
        <div className="mb-3 flex gap-2">
          {(['linkedin', 'newsletter', 'youtube'] as Platform[]).map((p) => (
            <button
              key={p}
              onClick={() => openCopyPanel(p)}
              className={`flex-1 rounded-lg border py-1.5 text-xs font-medium transition-all ${
                showCopyPanel && copyPlatform === p
                  ? 'border-emerald-600 bg-emerald-950 text-emerald-300'
                  : 'border-zinc-700 text-zinc-500 hover:border-zinc-500 hover:text-zinc-200'
              }`}
            >
              {IDEA_ICONS[p]} {IDEA_LABELS[p]}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between">
          <Link
            href={`/trend/${cluster.id}`}
            className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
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
      </div>
    </article>
  )
}
