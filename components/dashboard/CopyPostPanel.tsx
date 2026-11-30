'use client'

import { useState } from 'react'
import type { Platform, Tone } from '@/lib/ai/post-generator'

interface CopyPostPanelProps {
  clusterId: string
  clusterTitle: string
  defaultPlatform?: Platform
  onClose?: () => void
}

const PLATFORMS: Array<{ id: Platform; icon: string; label: string }> = [
  { id: 'linkedin',   icon: '💼', label: 'LinkedIn' },
  { id: 'newsletter', icon: '📧', label: 'Newsletter' },
  { id: 'youtube',    icon: '▶️', label: 'YouTube' },
]

const TONES: Array<{ id: Tone; label: string; desc: string }> = [
  { id: 'professional', label: 'Professional', desc: 'Authoritative, data-driven' },
  { id: 'casual',       label: 'Casual',       desc: 'Conversational, friendly' },
  { id: 'bold',         label: 'Bold',         desc: 'Opinionated, strong stance' },
]

export function CopyPostPanel({
  clusterId,
  clusterTitle,
  defaultPlatform = 'linkedin',
  onClose,
}: CopyPostPanelProps) {
  const [platform, setPlatform]   = useState<Platform>(defaultPlatform)
  const [tone, setTone]           = useState<Tone>('professional')
  const [postText, setPostText]   = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [error, setError]         = useState<string | null>(null)
  const [copied, setCopied]       = useState(false)
  const [charCount, setCharCount] = useState(0)
  const [modelUsed, setModelUsed] = useState<string | null>(null)
  const [wasCached, setWasCached] = useState(false)

  async function generate(force = false) {
    setGenerating(true)
    setError(null)
    setCopied(false)

    try {
      const res = await fetch('/api/post', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ cluster_id: clusterId, platform, tone, force }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error((data as { error?: string }).error ?? `HTTP ${res.status}`)
      }

      const data = await res.json()
      setPostText(data.text)
      setCharCount(data.character_count)
      setModelUsed(data.model_used)
      setWasCached(data.cached ?? false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed')
    } finally {
      setGenerating(false)
    }
  }

  async function copyToClipboard() {
    if (!postText) return
    await navigator.clipboard.writeText(postText)
    setCopied(true)
    setTimeout(() => setCopied(false), 3000)
  }

  const platformLimits: Record<Platform, number> = {
    linkedin:   3000,
    newsletter: 99999,
    youtube:    99999,
  }

  const isOverLimit = platform === 'linkedin' && charCount > 3000

  return (
    <div className="rounded-2xl border border-zinc-700 bg-zinc-900 overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-zinc-800 p-5">
        <div>
          <h3 className="text-sm font-semibold text-white">Generate ready-to-post content</h3>
          <p className="mt-0.5 text-xs text-zinc-500 line-clamp-1">{clusterTitle}</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-zinc-600 hover:text-zinc-400 transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="p-5 space-y-4">
        {/* Platform selector */}
        <div>
          <label className="mb-2 block text-xs font-medium text-zinc-500">Platform</label>
          <div className="grid grid-cols-3 gap-2">
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                onClick={() => { setPlatform(p.id); setPostText(null); setWasCached(false); setError(null) }}
                className={`rounded-lg border py-2.5 text-sm font-medium transition-all ${
                  platform === p.id
                    ? 'border-emerald-600 bg-emerald-950 text-emerald-300'
                    : 'border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                }`}
              >
                {p.icon} {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tone selector */}
        <div>
          <label className="mb-2 block text-xs font-medium text-zinc-500">Tone</label>
          <div className="grid grid-cols-3 gap-2">
            {TONES.map((t) => (
              <button
                key={t.id}
                onClick={() => { setTone(t.id); setPostText(null); setWasCached(false); setError(null) }}
                className={`rounded-lg border p-2.5 text-left transition-all ${
                  tone === t.id
                    ? 'border-emerald-600 bg-emerald-950'
                    : 'border-zinc-700 hover:border-zinc-500'
                }`}
              >
                <div className={`text-xs font-semibold ${tone === t.id ? 'text-emerald-300' : 'text-zinc-300'}`}>
                  {t.label}
                </div>
                <div className="mt-0.5 text-xs text-zinc-600">{t.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Generate button */}
        <button
          onClick={() => generate(false)}
          disabled={generating}
          className="w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 transition-colors"
        >
          {generating ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Generating…
            </span>
          ) : postText ? '↻ Regenerate' : '✦ Generate post'}
        </button>

        {error && (
          <p className="rounded-lg border border-red-800 bg-red-950 px-3 py-2 text-xs text-red-400">
            {error}
          </p>
        )}
      </div>

      {/* Post preview */}
      {postText && (
        <div className="border-t border-zinc-800">
          {/* Preview header */}
          <div className="flex items-center justify-between px-5 pt-4 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-500">Preview</span>
              {wasCached && (
                <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-600">cached</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {platform === 'linkedin' && (
                <span className={`text-xs ${isOverLimit ? 'text-red-400' : 'text-zinc-600'}`}>
                  {charCount.toLocaleString()} / {platformLimits.linkedin.toLocaleString()} chars
                </span>
              )}
              {platform !== 'linkedin' && (
                <span className="text-xs text-zinc-600">{charCount.toLocaleString()} chars</span>
              )}
            </div>
          </div>

          {/* Editable post text */}
          <div className="px-5 pb-2">
            <textarea
              value={postText}
              onChange={(e) => { setPostText(e.target.value); setCharCount(e.target.value.length) }}
              rows={12}
              className={`w-full resize-none rounded-xl border bg-zinc-950 p-4 text-sm leading-relaxed text-zinc-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 ${
                isOverLimit ? 'border-red-800' : 'border-zinc-800'
              }`}
            />
            {isOverLimit && (
              <p className="mt-1 text-xs text-red-400">
                Over LinkedIn&apos;s 3,000 character limit — trim before posting.
              </p>
            )}
          </div>

          {/* Action bar */}
          <div className="flex items-center justify-between border-t border-zinc-800 px-5 py-3">
            <div className="text-xs text-zinc-700">
              {modelUsed && `via ${modelUsed.split('/').pop()}`}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => generate(true)}
                disabled={generating}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:border-zinc-500 hover:text-white disabled:opacity-50 transition-colors"
              >
                ↻ New version
              </button>
              <button
                onClick={copyToClipboard}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
                  copied
                    ? 'bg-emerald-700 text-white'
                    : 'bg-emerald-500 text-white hover:bg-emerald-400'
                }`}
              >
                {copied ? '✓ Copied!' : 'Copy post'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
