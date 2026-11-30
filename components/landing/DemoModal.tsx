'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { X, Zap, BarChart3, Sparkles, ArrowRight } from 'lucide-react'
import { FinixLogo } from './FinixLogo'

interface DemoModalProps {
  open: boolean
  onClose: () => void
}

export function DemoModal({ open, onClose }: DemoModalProps) {
  const [stats, setStats] = useState({ niches_count: 6, sources_count: 34 })

  useEffect(() => {
    if (!open) return
    let active = true
    fetch('/api/preview')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { stats?: { niches_count: number; sources_count: number } } | null) => {
        if (active && data?.stats) {
          setStats(data.stats)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="FINIX platform walkthrough"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-purple-500/35 bg-[#0c0a1d] p-6 shadow-[0_0_60px_rgba(139,92,246,0.4)] sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <FinixLogo iconSize={24} />
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/10 bg-white/5 p-2 text-zinc-300 transition-colors hover:border-purple-400/50 hover:text-white"
            aria-label="Close demo preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mb-2 text-xl font-bold text-white sm:text-2xl">
          How FINIX turns breaking news into your next story
        </h3>
        <p className="mb-6 text-sm text-zinc-400">
          Every 4 hours, FINIX ingests {stats.sources_count}+ trusted sources across{' '}
          {stats.niches_count} niches, clusters emerging topics, scores trend velocity, and drafts
          tailored content angles.
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: <Zap className="h-5 w-5 text-purple-300" />,
              step: '01 · Ingest',
              title: 'Real-Time Signals',
              desc: 'Deduplicated stories from top RSS & news APIs.',
            },
            {
              icon: <BarChart3 className="h-5 w-5 text-cyan-300" />,
              step: '02 · Score',
              title: 'Velocity & Clustering',
              desc: 'AI ranks topics by momentum and cross-source reach.',
            },
            {
              icon: <Sparkles className="h-5 w-5 text-fuchsia-300" />,
              step: '03 · Create',
              title: 'Writer-Ready Angles',
              desc: 'Instant LinkedIn, Newsletter, and YouTube hooks.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-purple-500/20 bg-white/[0.03] p-4"
            >
              <div className="mb-2 flex items-center justify-between">
                {item.icon}
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-300/80">
                  {item.step}
                </span>
              </div>
              <h4 className="mb-1 text-sm font-semibold text-white">{item.title}</h4>
              <p className="text-xs leading-relaxed text-zinc-400">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:border-white/30 hover:text-white"
          >
            Close
          </button>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-cyan-500 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_0_25px_rgba(147,51,234,0.5)] transition-transform hover:scale-[1.02]"
          >
            <span>Open Live Dashboard</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
