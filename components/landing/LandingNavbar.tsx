'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Home, Search, User, Menu, X, LayoutDashboard } from 'lucide-react'
import { FinixLogo } from './FinixLogo'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

interface NavItem {
  id: string
  label: string
  href: string
  icon?: React.ReactNode
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', href: '#home', icon: <Home className="h-3.5 w-3.5" /> },
  { id: 'news', label: 'News', href: '/dashboard' },
  { id: 'insights', label: 'Insights', href: '/recommendations' },
  { id: 'tools', label: 'Tools', href: '#laptop-experience' },
  { id: 'about', label: 'About', href: '#why-finix' },
]

export function LandingNavbar() {
  const router = useRouter()
  const [activeId, setActiveId] = useState('home')
  const [searchQuery, setSearchQuery] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  useEffect(() => {
    let active = true
    try {
      const supabase = createSupabaseBrowserClient()
      void supabase.auth.getUser().then(({ data }) => {
        if (active) setIsAuthenticated(Boolean(data.user))
      })
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (active) setIsAuthenticated(Boolean(session?.user))
      })
      return () => {
        active = false
        subscription.unsubscribe()
      }
    } catch {
      return () => {
        active = false
      }
    }
  }, [])

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18)

      const whyEl = document.getElementById('why-finix')
      const laptopEl = document.getElementById('laptop-experience')
      const scrollPos = window.scrollY + 180

      if (laptopEl && scrollPos >= laptopEl.offsetTop) {
        setActiveId('tools')
      } else if (whyEl && scrollPos >= whyEl.offsetTop) {
        setActiveId('about')
      } else {
        setActiveId('home')
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  function handleNavClick(e: React.MouseEvent<HTMLAnchorElement>, item: NavItem) {
    setActiveId(item.id)
    setMobileMenuOpen(false)
    if (item.href.startsWith('#')) {
      e.preventDefault()
      const target = document.getElementById(item.href.slice(1))
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
      }
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    const q = searchQuery.trim()
    setMobileMenuOpen(false)
    if (q) {
      router.push(`/dashboard?q=${encodeURIComponent(q)}`)
    } else {
      router.push('/dashboard')
    }
  }

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'border-b border-purple-500/20 bg-[#070614]/85 shadow-[0_8px_32px_rgba(88,28,135,0.22)] backdrop-blur-xl'
          : 'border-b border-white/5 bg-[#070614]/55 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: FINIX Logo */}
        <Link
          href="/"
          onClick={() => setActiveId('home')}
          className="shrink-0 transition-transform duration-200 hover:scale-[1.02]"
        >
          <FinixLogo iconSize={26} />
        </Link>

        {/* Center: Desktop Navigation */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeId === item.id
            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={(e) => handleNavClick(e, item)}
                className={`group relative flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium transition-colors duration-200 ${
                  isActive ? 'text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {/* Purple glowing underline */}
                <span
                  className={`absolute inset-x-2 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-violet-400 via-purple-400 to-fuchsia-400 transition-all duration-300 ${
                    isActive
                      ? 'opacity-100 shadow-[0_0_12px_rgba(168,85,247,0.95)]'
                      : 'scale-x-0 opacity-0 group-hover:scale-x-100 group-hover:opacity-60'
                  }`}
                />
              </Link>
            )
          })}
        </nav>

        {/* Right: Search + Sign In */}
        <div className="hidden items-center gap-3 md:flex">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-300/70" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search trending topics..."
              aria-label="Search trending topics"
              className="w-52 rounded-full border border-purple-500/25 bg-[#120f29]/80 py-2 pl-9 pr-4 text-xs text-white placeholder-zinc-400 transition-all duration-200 focus:w-64 focus:border-purple-400/70 focus:bg-[#161233] focus:outline-none focus:ring-2 focus:ring-purple-500/25 lg:w-60"
            />
          </form>

          <Link
            href={isAuthenticated ? '/dashboard' : '/login'}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.45)] transition-all duration-200 hover:scale-[1.03] hover:shadow-[0_0_28px_rgba(168,85,247,0.75)]"
          >
            {isAuthenticated ? (
              <>
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Dashboard</span>
              </>
            ) : (
              <>
                <User className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </>
            )}
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-purple-500/30 bg-[#120f29]/80 p-2 text-zinc-200 transition-colors hover:border-purple-400 md:hidden"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-purple-500/20 bg-[#09071a]/95 px-4 pb-5 pt-3 backdrop-blur-xl md:hidden">
          <form onSubmit={handleSearchSubmit} className="relative mb-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-purple-300/70" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search trending topics..."
              className="w-full rounded-full border border-purple-500/30 bg-[#120f29] py-2.5 pl-10 pr-4 text-sm text-white placeholder-zinc-400 focus:border-purple-400 focus:outline-none"
            />
          </form>

          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                onClick={(e) => handleNavClick(e, item)}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  activeId === item.id
                    ? 'bg-purple-500/20 text-white'
                    : 'text-zinc-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
            <Link
              href={isAuthenticated ? '/dashboard' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(147,51,234,0.45)]"
            >
              {isAuthenticated ? (
                <>
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Dashboard</span>
                </>
              ) : (
                <>
                  <User className="h-4 w-4" />
                  <span>Sign In</span>
                </>
              )}
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
