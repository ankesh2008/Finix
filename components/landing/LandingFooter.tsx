import React from 'react'
import Link from 'next/link'
import { Mail, ArrowUpRight } from 'lucide-react'
import { FinixLogo } from './FinixLogo'

export function LandingFooter() {
  return (
    <footer
      id="contact"
      className="relative border-t border-purple-500/20 bg-[#04030c] px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 md:flex-row md:items-center">
        <div>
          <FinixLogo iconSize={26} />
          <p className="mt-3 max-w-md text-sm text-zinc-400">
            AI-powered trend intelligence and content discovery for writers, creators, and modern
            editorial teams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-zinc-400">
          <Link href="/dashboard" className="transition-colors hover:text-white">
            Dashboard
          </Link>
          <Link href="/recommendations" className="transition-colors hover:text-white">
            Insights
          </Link>
          <Link href="/onboarding" className="transition-colors hover:text-white">
            Niches
          </Link>
          <Link href="/login" className="transition-colors hover:text-white">
            Sign In
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/35 bg-purple-500/15 px-4 py-2 text-xs font-semibold text-purple-200 transition-all hover:border-purple-400/70 hover:bg-purple-500/25 hover:text-white"
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Get In Touch</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mx-auto mt-10 flex max-w-7xl flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-zinc-500 sm:flex-row">
        <span>© 2026 FINIX. Built for writers, by writers.</span>
        <span>Updated every 4 hours across 33+ curated sources.</span>
      </div>
    </footer>
  )
}
