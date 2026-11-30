'use client'

import React, { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion, useScroll, useTransform, useSpring } from 'framer-motion'
import { Sparkles, Bell, Search, ArrowRight } from 'lucide-react'
import { FinixFeatherIcon } from './FinixLogo'

const LAPTOP_NAV_LINKS = ['Home', 'Features', 'Solutions', 'Pricing', 'Resources', 'Contact']

export function ScrollLaptopSection() {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const [peekQuery, setPeekQuery] = useState('')

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end end'],
  })

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 95,
    damping: 26,
    restDelta: 0.001,
  })

  // Stage 1 -> Stage 2: Laptop enters from below, scales up, and flattens 3D tilt
  const laptopY = useTransform(smoothProgress, [0, 0.35, 0.65, 1], [140, 24, 0, 0])
  const laptopScale = useTransform(smoothProgress, [0, 0.38, 0.7, 1], [0.74, 0.94, 1, 1.02])
  const laptopRotateX = useTransform(smoothProgress, [0, 0.42, 0.72, 1], [16, 6, 0, 0])
  const laptopOpacity = useTransform(smoothProgress, [0, 0.16, 0.35], [0.15, 0.85, 1])

  // Stage 2 -> Stage 3: Curved purple glow & screen content reveal
  const glowOpacity = useTransform(smoothProgress, [0.15, 0.5, 0.85], [0.25, 0.75, 1])
  const screenContentOpacity = useTransform(smoothProgress, [0.22, 0.52], [0.25, 1])
  const screenContentY = useTransform(smoothProgress, [0.22, 0.55], [24, 0])

  // Stage 4: Final CTA highlight glow
  const ctaGlowOpacity = useTransform(smoothProgress, [0.68, 0.92], [0.35, 1])

  function scrollToContact() {
    const contactEl = document.getElementById('contact')
    if (contactEl) {
      contactEl.scrollIntoView({ behavior: 'smooth' })
    }
  }

  function handlePeekSearch(e: React.FormEvent) {
    e.preventDefault()
    const q = peekQuery.trim()
    router.push(q ? `/dashboard?q=${encodeURIComponent(q)}` : '/dashboard')
  }

  return (
    <section
      id="laptop-experience"
      ref={containerRef}
      className="relative h-[220vh] bg-gradient-to-b from-[#060612] via-[#0c061d] to-[#04030c]"
    >
      {/* Sticky Viewport Stage */}
      <div className="sticky top-0 flex h-screen w-full flex-col items-center justify-center overflow-hidden px-4 pt-16 sm:px-6 lg:px-8">
        {/* Ambient Purple Radial Backdrop */}
        <motion.div
          style={{ opacity: glowOpacity }}
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_52%,rgba(147,51,234,0.34),rgba(79,70,229,0.14)_38%,transparent_68%)]"
          aria-hidden="true"
        />

        {/* Subtle Starfield Dots */}
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(rgba(216,180,254,0.65) 1px, transparent 1px)',
            backgroundSize: '38px 38px',
          }}
          aria-hidden="true"
        />

        {/* 3D Perspective Laptop Wrapper */}
        <motion.div
          style={{
            y: laptopY,
            scale: laptopScale,
            opacity: laptopOpacity,
            perspective: 1600,
          }}
          className="relative z-10 w-full max-w-5xl"
        >
          {/* Outer Purple Curved Aura */}
          <motion.div
            style={{ opacity: glowOpacity }}
            className="pointer-events-none absolute -inset-x-10 -inset-y-6 rounded-[40px] bg-gradient-to-r from-purple-600/25 via-fuchsia-500/20 to-indigo-600/25 blur-3xl"
            aria-hidden="true"
          />

          <motion.div
            style={{ rotateX: laptopRotateX }}
            className="relative mx-auto w-full origin-center"
          >
            {/* Realistic Metallic Lid / Frame */}
            <div className="relative rounded-t-[22px] rounded-b-[10px] border border-zinc-400/25 bg-gradient-to-b from-[#2b2a36] via-[#171620] to-[#0d0c14] p-2 shadow-[0_30px_90px_rgba(0,0,0,0.85),0_0_55px_rgba(139,92,246,0.28)] sm:rounded-t-[28px] sm:p-3">
              {/* Camera Notch */}
              <div className="absolute left-1/2 top-1.5 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-b-lg bg-[#0d0c14] px-3 py-0.5 sm:top-2">
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-700 ring-1 ring-zinc-600" />
              </div>

              {/* Glass Reflection Sheen */}
              <div
                className="pointer-events-none absolute inset-0 z-20 rounded-t-[20px] bg-gradient-to-tr from-transparent via-white/[0.03] to-white/[0.08]"
                aria-hidden="true"
              />

              {/* Laptop Screen Viewport */}
              <div className="relative overflow-hidden rounded-[14px] border border-white/10 bg-[#070513] sm:rounded-[18px]">
                {/* Curved Neon Purple Horizon Arc (Reference Image 2) */}
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-10 h-44 bg-[radial-gradient(ellipse_80%_60%_at_50%_100%,rgba(168,85,247,0.48),rgba(139,92,246,0.16)_52%,transparent_75%)]"
                  aria-hidden="true"
                />
                <svg
                  viewBox="0 0 1200 220"
                  fill="none"
                  className="pointer-events-none absolute inset-x-0 bottom-12 w-full opacity-90"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="horizon-arc" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#7C3AED" stopOpacity="0" />
                      <stop offset="25%" stopColor="#A855F7" stopOpacity="0.65" />
                      <stop offset="50%" stopColor="#F0ABFC" stopOpacity="1" />
                      <stop offset="75%" stopColor="#A855F7" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#7C3AED" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 40 40 Q 600 210 1160 40"
                    stroke="url(#horizon-arc)"
                    strokeWidth="3"
                    fill="none"
                  />
                </svg>

                {/* Screen Content */}
                <motion.div
                  style={{ opacity: screenContentOpacity, y: screenContentY }}
                  className="relative z-10 flex flex-col justify-between px-4 py-4 sm:px-8 sm:py-6"
                >
                  {/* Inner Website Navbar */}
                  <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 sm:pb-4">
                    <div className="flex items-center gap-2">
                      <FinixFeatherIcon size={20} />
                      <span className="text-sm font-extrabold tracking-tight text-white sm:text-base">
                        FINIX
                      </span>
                    </div>

                    <div className="hidden items-center gap-4 text-[11px] font-medium text-zinc-400 md:flex">
                      {LAPTOP_NAV_LINKS.map((item, idx) => (
                        <span
                          key={item}
                          className={idx === 0 ? 'font-semibold text-white' : 'hover:text-zinc-200'}
                        >
                          {item}
                        </span>
                      ))}
                    </div>

                    <Link
                      href="/dashboard"
                      className="rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-[0_0_16px_rgba(147,51,234,0.55)] transition-transform hover:scale-105"
                    >
                      Get Started
                    </Link>
                  </div>

                  {/* Center Hero Inside Laptop */}
                  <div className="mx-auto my-6 max-w-2xl text-center sm:my-10">
                    <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-purple-400/30 bg-[#140f2d]/80 px-3 py-1 text-[11px] font-medium text-purple-200 backdrop-blur-md">
                      <Sparkles className="h-3 w-3 text-purple-300" />
                      <span>AI-Powered News &amp; Content Discovery Platform</span>
                    </div>

                    <h2 className="mb-3 text-2xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                      Smarter Stories Start With{' '}
                      <span className="bg-gradient-to-r from-purple-300 via-fuchsia-300 to-indigo-300 bg-clip-text text-transparent">
                        Smarter Trends.
                      </span>
                    </h2>

                    <p className="mx-auto mb-6 max-w-xl text-xs leading-relaxed text-zinc-300 sm:text-sm">
                      Discover trending topics, analyze emerging stories, and transform real-time
                      information into powerful content with FINIX.
                    </p>

                    {/* Stage 4 Buttons */}
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <motion.div
                        style={{
                          boxShadow: useTransform(
                            ctaGlowOpacity,
                            (v) => `0 0 ${Math.round(v * 34)}px rgba(168, 85, 247, ${v * 0.85})`
                          ),
                        }}
                        className="rounded-full"
                      >
                        <Link
                          href="/dashboard"
                          className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-500 via-purple-600 to-fuchsia-600 px-6 py-2.5 text-xs font-semibold text-white transition-all duration-200 hover:scale-105 sm:text-sm"
                        >
                          <span>Get Started</span>
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </motion.div>

                      <button
                        type="button"
                        onClick={scrollToContact}
                        className="inline-flex items-center rounded-full border border-purple-400/35 bg-[#0f0c24]/85 px-6 py-2.5 text-xs font-semibold text-zinc-200 transition-all duration-200 hover:border-purple-300/70 hover:bg-[#191438] hover:text-white sm:text-sm"
                      >
                        Get In Touch
                      </button>
                    </div>
                  </div>

                  {/* Bottom Dashboard Peek Bar Inside Laptop (Reference Image 2) */}
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-purple-400/20 bg-[#0d0a1f]/90 px-3 py-2 backdrop-blur-md sm:px-4">
                    <div className="flex items-center gap-2">
                      <FinixFeatherIcon size={16} />
                      <span className="text-xs font-bold text-white">FINIX</span>
                    </div>

                    <form
                      onSubmit={handlePeekSearch}
                      className="hidden items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] text-zinc-400 sm:flex sm:w-64"
                    >
                      <Search className="h-3 w-3 shrink-0 text-purple-300" />
                      <input
                        type="search"
                        value={peekQuery}
                        onChange={(e) => setPeekQuery(e.target.value)}
                        placeholder="Search trending niches, signals..."
                        aria-label="Search trending niches and signals"
                        className="w-full bg-transparent text-[11px] text-white placeholder-zinc-400 focus:outline-none"
                      />
                    </form>

                    <div className="flex items-center gap-2.5">
                      <Link
                        href="/recommendations"
                        className="relative rounded-full bg-white/5 p-1.5 text-zinc-300 hover:text-white transition-colors"
                        aria-label="View recommendations"
                      >
                        <Bell className="h-3 w-3" />
                        <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-fuchsia-400" />
                      </Link>
                      <Link href="/dashboard" className="flex items-center gap-1.5 hover:opacity-90">
                        <span className="h-5 w-5 rounded-full bg-gradient-to-tr from-purple-500 to-cyan-400" />
                        <span className="hidden text-[10px] font-medium text-zinc-300 sm:inline">
                          Creator Pro
                        </span>
                      </Link>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Metallic Laptop Base / Deck Lip */}
            <div className="mx-auto h-3.5 w-[104%] -translate-x-[2%] rounded-b-2xl border-t border-white/30 bg-gradient-to-b from-zinc-300 via-zinc-400 to-zinc-600 shadow-[0_20px_50px_rgba(0,0,0,0.85)] sm:h-4">
              <div className="mx-auto h-1.5 w-24 rounded-b-lg bg-zinc-700/70" />
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
