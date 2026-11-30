'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { Flame, Search, TrendingUp, Lightbulb, FileText, Globe2 } from 'lucide-react'
import { FinixFeatherIcon } from './FinixLogo'

interface PreviewStory {
  id: string | null
  title: string
  time: string
  tag: string
  accent: string
}

const ACCENTS = [
  'from-amber-500/30 to-orange-600/20',
  'from-emerald-500/30 to-cyan-600/20',
  'from-fuchsia-500/30 to-purple-600/20',
]

const FALLBACK_FEATURED: PreviewStory = {
  id: null,
  title: 'AI Takes the Lead: A New Era Begins',
  time: '2h ago',
  tag: 'Artificial Intelligence',
  accent: ACCENTS[0],
}

const FALLBACK_STORIES: PreviewStory[] = [
  {
    id: null,
    title: "India's Growth Story Continues",
    time: '1h ago',
    tag: 'Startups',
    accent: ACCENTS[0],
  },
  {
    id: null,
    title: 'Climate Action Gets Stronger',
    time: '3h ago',
    tag: 'Climate Tech',
    accent: ACCENTS[1],
  },
  {
    id: null,
    title: 'Web3 Infrastructure Hits New Velocity',
    time: '4h ago',
    tag: 'Web3',
    accent: ACCENTS[2],
  },
]

function formatRelativeTime(iso: string, nowMs: number): string {
  const diffHours = Math.max(0, (nowMs - new Date(iso).getTime()) / (1000 * 60 * 60))
  if (diffHours < 1) return 'Just now'
  if (diffHours < 24) return `${Math.round(diffHours)}h ago`
  return `${Math.round(diffHours / 24)}d ago`
}

export function HeroLaptopIllustration() {
  const [featured, setFeatured] = useState<PreviewStory>(FALLBACK_FEATURED)
  const [stories, setStories] = useState<PreviewStory[]>(FALLBACK_STORIES)

  useEffect(() => {
    let active = true
    fetch('/api/preview')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            trends?: Array<{
              id: string
              title: string
              niche_label: string
              last_updated_at: string
            }>
          } | null
        ) => {
          if (!active || !data?.trends || data.trends.length === 0) return
          const nowMs = Date.now()
          const mapped: PreviewStory[] = data.trends.map((t, idx) => ({
            id: t.id,
            title: t.title,
            tag: t.niche_label,
            time: formatRelativeTime(t.last_updated_at, nowMs),
            accent: ACCENTS[idx % ACCENTS.length],
          }))
          setFeatured(mapped[0])
          if (mapped.length > 1) {
            setStories(mapped.slice(1, 4))
          }
        }
      )
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  return (
    <div className="relative mx-auto w-full max-w-[580px] select-none py-6">
      {/* Purple & blue ambient backlight */}
      <div
        className="pointer-events-none absolute -inset-6 rounded-full bg-gradient-to-tr from-purple-600/35 via-violet-500/25 to-cyan-400/20 blur-3xl"
        aria-hidden="true"
      />

      {/* Floating Document Card (Top Left) */}
      <motion.div
        animate={{ y: [-6, 6, -6], rotate: [-6, -3, -6] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute left-4 top-2 z-20 hidden rounded-2xl border border-purple-400/30 bg-[#1a153a]/90 p-3 shadow-[0_12px_30px_rgba(139,92,246,0.35)] backdrop-blur-md sm:block"
      >
        <div className="mb-1.5 flex items-center gap-1.5">
          <FileText className="h-4 w-4 text-purple-300" />
          <span className="h-1.5 w-8 rounded-full bg-purple-400/60" />
        </div>
        <div className="space-y-1">
          <div className="h-1.5 w-12 rounded-full bg-white/30" />
          <div className="h-1.5 w-10 rounded-full bg-white/20" />
          <div className="h-1.5 w-7 rounded-full bg-purple-300/40" />
        </div>
      </motion.div>

      {/* Floating Analytics Chart (Top Right) */}
      <motion.div
        animate={{ y: [5, -7, 5], rotate: [4, 7, 4] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute right-8 top-0 z-20 hidden rounded-2xl border border-indigo-400/30 bg-[#171236]/90 px-3.5 py-2.5 shadow-[0_12px_30px_rgba(99,102,241,0.35)] backdrop-blur-md sm:flex sm:items-end sm:gap-1.5"
      >
        <div className="h-3 w-1.5 rounded-t bg-purple-400/60" />
        <div className="h-5 w-1.5 rounded-t bg-purple-400/80" />
        <div className="h-7 w-1.5 rounded-t bg-fuchsia-400" />
        <TrendingUp className="ml-1 h-4 w-4 text-cyan-300" />
      </motion.div>

      {/* Floating Glowing Lightbulb (Far Right) */}
      <motion.div
        animate={{ y: [-8, 5, -8], scale: [1, 1.06, 1] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-1 top-16 z-20 hidden rounded-full border border-pink-400/40 bg-gradient-to-br from-pink-500/30 to-purple-600/30 p-3 shadow-[0_0_28px_rgba(236,72,153,0.55)] backdrop-blur-md sm:block"
      >
        <Lightbulb className="h-5 w-5 text-pink-200" />
      </motion.div>

      {/* Floating Notebook & Pen (Bottom Left) */}
      <motion.div
        animate={{ y: [6, -6, 6], rotate: [-4, -1, -4] }}
        transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-5 bottom-2 z-30 hidden w-20 rounded-xl border border-purple-300/30 bg-gradient-to-br from-[#e2e0f5] to-[#b9b4de] p-2 shadow-[0_18px_40px_rgba(15,10,40,0.75)] sm:block"
      >
        <div className="mb-2 flex justify-between">
          {[0, 1, 2, 3].map((ring) => (
            <span key={ring} className="h-1.5 w-1.5 rounded-full bg-purple-900/50" />
          ))}
        </div>
        <div className="space-y-1.5">
          <div className="h-1.5 w-full rounded bg-purple-900/25" />
          <div className="h-1.5 w-4/5 rounded bg-purple-900/20" />
          <div className="h-1.5 w-full rounded bg-purple-900/20" />
          <div className="h-1.5 w-3/5 rounded bg-purple-900/25" />
        </div>
        {/* Stylus pen */}
        <div className="absolute -right-2.5 bottom-2 h-14 w-2 rotate-12 rounded-full bg-gradient-to-b from-slate-700 via-purple-600 to-slate-900 shadow-md" />
      </motion.div>

      {/* 3D Tilted Laptop Container */}
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="relative z-10 mx-auto w-[92%] sm:w-[88%]"
        style={{ perspective: '1400px' }}
      >
        <div
          className="relative rounded-2xl border border-purple-300/25 bg-gradient-to-b from-[#2b2748] via-[#121024] to-[#0b0a18] p-2.5 shadow-[0_28px_70px_rgba(0,0,0,0.75),0_0_45px_rgba(139,92,246,0.3)]"
          style={{ transform: 'rotateY(-8deg) rotateX(4deg)' }}
        >
          {/* Laptop Screen */}
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#090818]">
            {/* Mini App Header */}
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0e0c22] px-3.5 py-2">
              <div className="flex items-center gap-1.5">
                <FinixFeatherIcon size={15} />
                <span className="text-xs font-bold tracking-wide text-white">FINIX</span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard"
                  className="rounded-full bg-white/5 p-1 text-zinc-400 hover:text-white transition-colors"
                  aria-label="Open dashboard"
                >
                  <Search className="h-3 w-3" />
                </Link>
                <span className="h-4 w-4 rounded-full bg-gradient-to-tr from-purple-500 to-cyan-400 ring-1 ring-white/30" />
              </div>
            </div>

            {/* Dashboard Content */}
            <div className="p-3 sm:p-4">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-white">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                <span>Trending News Today</span>
              </div>

              <div className="grid grid-cols-12 gap-2.5">
                {/* Featured Left Card */}
                <Link
                  href={featured.id ? `/trend/${featured.id}` : '/dashboard'}
                  className="col-span-7 relative flex min-h-[155px] flex-col justify-between overflow-hidden rounded-xl border border-purple-400/25 bg-gradient-to-br from-[#1b1644] via-[#131032] to-[#0d1936] p-3 transition-colors hover:border-purple-400/60"
                >
                  <div className="absolute right-2 top-2 opacity-80">
                    <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-blue-500/30 via-purple-500/35 to-cyan-400/30 ring-1 ring-cyan-300/30">
                      <Globe2 className="h-9 w-9 text-cyan-200/80" />
                    </div>
                  </div>
                  <span className="inline-flex w-fit items-center gap-1 rounded-full bg-purple-500/25 px-2 py-0.5 text-[9px] font-semibold text-purple-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    LIVE TREND
                  </span>
                  <div className="relative z-10 mt-8">
                    <h4 className="line-clamp-3 text-xs font-bold leading-snug text-white sm:text-sm">
                      {featured.title}
                    </h4>
                    <div className="mt-1.5 flex items-center gap-2 text-[10px] text-zinc-300">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-purple-200">
                        {featured.tag}
                      </span>
                      <span>{featured.time}</span>
                    </div>
                  </div>
                </Link>

                {/* Right Stacked Stories */}
                <div className="col-span-5 flex flex-col gap-2">
                  {stories.map((story) => (
                    <Link
                      key={story.id ?? story.title}
                      href={story.id ? `/trend/${story.id}` : '/dashboard'}
                      className={`rounded-lg border border-white/10 bg-gradient-to-r ${story.accent} p-2 backdrop-blur-sm transition-colors hover:border-purple-400/45`}
                    >
                      <p className="line-clamp-2 text-[10px] font-semibold leading-tight text-white">
                        {story.title}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[9px] text-zinc-300">
                        <span className="truncate">{story.tag}</span>
                        <span className="shrink-0 ml-1">{story.time}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Laptop Metallic Base */}
        <div
          className="mx-auto -mt-0.5 h-3.5 w-[104%] -translate-x-[2%] rounded-b-xl border-t border-white/25 bg-gradient-to-b from-slate-300 via-slate-400 to-slate-600 shadow-[0_12px_30px_rgba(124,58,237,0.45)]"
          style={{ transform: 'rotateY(-8deg) rotateX(18deg)' }}
        >
          <div className="mx-auto h-1 w-16 rounded-b-md bg-slate-700/60" />
        </div>
      </motion.div>
    </div>
  )
}
