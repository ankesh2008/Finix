'use client'

import { useState } from 'react'

interface SaveTrendButtonProps {
  clusterId: string
  initialSaved: boolean
  initialNotes: string | null
}

export function SaveTrendButton({
  clusterId,
  initialSaved,
  initialNotes,
}: SaveTrendButtonProps) {
  const [saved, setSaved] = useState(initialSaved)
  const [notes, setNotes] = useState(initialNotes ?? '')
  const [showNotes, setShowNotes] = useState(Boolean(initialNotes))
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  async function toggleSave() {
    setBusy(true)
    setStatus(null)
    try {
      const res = await fetch('/api/saved', {
        method: saved ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cluster_id: clusterId, notes: notes || null }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const nextSaved = !saved
      setSaved(nextSaved)
      if (!nextSaved) setShowNotes(false)
    } catch {
      setStatus('Failed to update bookmark')
    } finally {
      setBusy(false)
    }
  }

  async function saveNotes() {
    setBusy(true)
    setStatus(null)
    try {
      const res = await fetch('/api/saved', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cluster_id: clusterId, notes: notes.trim() || null }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setSaved(true)
      setStatus('Notes saved')
    } catch {
      setStatus('Failed to save notes')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggleSave}
          disabled={busy}
          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
            saved
              ? 'border-emerald-600 bg-emerald-950 text-emerald-300'
              : 'border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-white'
          }`}
        >
          {saved ? '★ Saved' : '☆ Save trend'}
        </button>

        <button
          type="button"
          onClick={() => setShowNotes((v) => !v)}
          className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
        >
          {showNotes ? 'Hide notes' : 'Add notes'}
        </button>

        {status && <span className="text-xs text-emerald-400">{status}</span>}
      </div>

      {showNotes && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3 space-y-2">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Write your angle or notes for this trend…"
            className="w-full resize-none rounded-lg border border-zinc-800 bg-zinc-950 p-2.5 text-sm text-zinc-200 placeholder-zinc-600 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={saveNotes}
            disabled={busy}
            className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-400 disabled:opacity-50 transition-colors"
          >
            {busy ? 'Saving…' : 'Save notes'}
          </button>
        </div>
      )}
    </div>
  )
}
