'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  Zap,
  BarChart3,
  UserCheck,
  PenTool,
  Play,
  ArrowRight,
  Target,
  Brain,
  Feather,
  Star,
} from 'lucide-react'
import { FinixFeatherIcon } from './FinixLogo'
import { HeroLaptopIllustration } from './HeroLaptopIllustration'
import { DemoModal } from './DemoModal'

const FEATURE_HIGHLIGHTS = [
  {
    icon: <Zap className="h-5 w-5 text-purple-300" />,
    title: 'Real-Time',
    subtitle: 'Trending News',
  },
  {
    icon: <BarChart3 className="h-5 w-5 text-cyan-300" />,
    title: 'Smart Insights',
    subtitle: '& Analytics',
  },
  {
    icon: <UserCheck className="h-5 w-5 text-fuchsia-300" />,
    title: 'Personalized',
    subtitle: 'Feed',
  },
  {
    icon: <PenTool className="h-5 w-5 text-violet-300" />,
    title: 'Tools for',
    subtitle: 'Writers',
  },
]

const WHY_FINIX_CARDS = [
  {
    icon: <Target className="h-5 w-5 text-fuchsia-300" />,
    title: 'Stay Ahead with Trends',
    description:
      'Spot emerging stories hours before they peak across 34+ curated news sources.',
  },
  {
    icon: <Brain className="h-5 w-5 text-purple-300" />,
    title: 'Get Deeper Insights',
    description:
      'AI-clustered summaries and velocity scores reveal why a topic is gaining traction.',
  },
  {
    icon: <Feather className="h-5 w-5 text-violet-300" />,
    title: 'Write Better Content',
    description:
      'Generate ready-to-adapt hooks for LinkedIn, newsletters, and YouTube in one click.',
  },
  {
    icon: <Star className="h-5 w-5 text-cyan-300" />,
    title: 'Be a Smarter Writer',
    description:
      'Focus on your niche with personalized briefings built specifically for modern creators.',
  },
]

export function HeroSection() {
  const [demoOpen, setDemoOpen] = useState(false)

  return (
    <section
      id="home"
      className="relative overflow-hidden bg-[#060612] pb-20 pt-24 sm:pt-28 lg:pt-32"
    >
      {/* Background atmospheric gradients & subtle grid */}
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(124,58,237,0.22),transparent_50%),radial-gradient(ellipse_at_top_right,rgba(56,189,248,0.14),transparent_45%),radial-gradient(ellipse_at_bottom_center,rgba(168,85,247,0.18),transparent_55%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(196,181,253,0.8) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Main Hero Grid */}
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left Column */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="lg:col-span-6"
          >
            {/* Small Badge */}
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-400/30 bg-purple-950/50 px-3.5 py-1.5 text-xs font-medium text-purple-200 shadow-[0_0_20px_rgba(147,51,234,0.25)] backdrop-blur-md">
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              <span>Trending. Trending. Always.</span>
            </div>

            {/* Main Heading: FINIX + Feather */}
            <div className="mb-3 flex items-center gap-3 sm:gap-4">
              <h1 className="text-5xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl">
                FIN
                <span className="bg-gradient-to-r from-purple-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
                  IX
                </span>
              </h1>
              <FinixFeatherIcon
                size={54}
                className="drop-shadow-[0_0_22px_rgba(168,85,247,0.85)] sm:h-16 sm:w-16"
              />
            </div>

            {/* Tagline */}
            <p className="mb-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Find.{' '}
              <span className="bg-gradient-to-r from-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
                Write.
              </span>{' '}
              Stay Ahead.
            </p>

            {/* Description */}
            <p className="mb-8 max-w-xl text-base leading-relaxed text-zinc-300 sm:text-lg">
              Your smart companion for real-time trending news, powerful insights and personalized
              updates — built for writers, by writers.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-start gap-4">
              <div className="flex flex-col">
                <Link
                  href="/dashboard"
                  className="group inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-fuchsia-500 via-purple-600 to-cyan-500 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_28px_rgba(168,85,247,0.55)] transition-all duration-200 hover:scale-[1.03] hover:shadow-[0_0_38px_rgba(168,85,247,0.85)]"
                >
                  <span>Explore Trending News</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>

                {/* Hand-drawn style annotation */}
                <div className="mt-2.5 flex items-center gap-1.5 pl-4 text-xs italic text-purple-200/80">
                  <svg
                    width="22"
                    height="18"
                    viewBox="0 0 22 18"
                    fill="none"
                    className="text-purple-300/80"
                    aria-hidden="true"
                  >
                    <path
                      d="M19 15C11 15 6 11 5 3M5 3L2 6M5 3L8 6"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Start your journey with Finix!</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex items-center gap-2.5 rounded-full border border-purple-400/30 bg-[#120f2b]/80 px-5 py-3.5 text-sm font-medium text-zinc-200 backdrop-blur-md transition-all duration-200 hover:border-purple-400/70 hover:bg-[#19153b] hover:text-white"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-500/25 text-purple-200">
                  <Play className="h-3 w-3 fill-current" />
                </span>
                <span>Watch Demo</span>
              </button>
            </div>
          </motion.div>

          {/* Right Column: 3D Laptop Illustration */}
          <div className="lg:col-span-6">
            <HeroLaptopIllustration />
          </div>
        </div>

        {/* Four Feature Highlights Bar */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.2 }}
          className="mx-auto mt-10 max-w-4xl rounded-2xl border border-purple-500/25 bg-[#0e0b22]/85 px-4 py-4 shadow-[0_12px_40px_rgba(88,28,135,0.28)] backdrop-blur-xl sm:px-8 sm:py-5"
        >
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
            {FEATURE_HIGHLIGHTS.map((item) => (
              <div key={item.title} className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-purple-400/25 bg-purple-500/15 shadow-[0_0_15px_rgba(168,85,247,0.2)]">
                  {item.icon}
                </div>
                <div className="text-xs leading-tight sm:text-sm">
                  <div className="font-semibold text-white">{item.title}</div>
                  <div className="text-zinc-300">{item.subtitle}</div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Neon Purple Wavy Divider */}
      <div className="relative mt-14 overflow-hidden" aria-hidden="true">
        <svg
          viewBox="0 0 1440 90"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="h-14 w-full sm:h-20"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="finix-wave-grad" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.6" />
              <stop offset="50%" stopColor="#A855F7" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <path
            d="M0 45C240 85 480 5 720 45C960 85 1200 5 1440 45V90H0V45Z"
            fill="url(#finix-wave-grad)"
            fillOpacity="0.18"
          />
          <path
            d="M0 45C240 85 480 5 720 45C960 85 1200 5 1440 45"
            stroke="url(#finix-wave-grad)"
            strokeWidth="2.5"
          />
        </svg>
      </div>

      {/* Why FINIX? Section */}
      <div id="why-finix" className="relative z-10 mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Why{' '}
            <span className="bg-gradient-to-r from-purple-400 to-fuchsia-400 bg-clip-text text-transparent">
              FINIX?
            </span>
          </h2>
          <p className="mt-2 text-sm text-zinc-400 sm:text-base">
            Because every great story starts with the right news.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WHY_FINIX_CARDS.map((card, index) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.45, delay: index * 0.08 }}
              className="group rounded-2xl border border-purple-500/20 bg-gradient-to-b from-[#13102c]/90 to-[#0a0819]/90 p-5 shadow-[0_10px_30px_rgba(0,0,0,0.4)] transition-all duration-300 hover:-translate-y-1 hover:border-purple-400/50 hover:shadow-[0_0_30px_rgba(147,51,234,0.3)]"
            >
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-purple-400/30 bg-purple-500/15 transition-transform duration-300 group-hover:scale-110">
                {card.icon}
              </div>
              <h3 className="mb-1.5 text-base font-semibold text-white">{card.title}</h3>
              <p className="text-xs leading-relaxed text-zinc-400">{card.description}</p>
            </motion.div>
          ))}
        </div>
      </div>

      <DemoModal open={demoOpen} onClose={() => setDemoOpen(false)} />
    </section>
  )
}
