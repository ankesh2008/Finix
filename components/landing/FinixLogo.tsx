'use client'

import React from 'react'

interface FinixLogoProps {
  className?: string
  iconSize?: number
  showText?: boolean
}

export function FinixFeatherIcon({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="finix-feather-grad" x1="4" y1="32" x2="32" y2="4" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="50%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <filter id="finix-feather-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.8" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>
      <path
        d="M29.5 5.5C22.8 5.8 16.5 9.2 12.6 14.8C11.1 17 10.1 19.5 9.6 22.1L14.2 17.5C14.7 17 15.5 17 16 17.5C16.5 18 16.5 18.8 16 19.3L8.2 27.1C7.6 27.7 6.8 28.4 6 29.2C5.6 29.6 5.6 30.2 6 30.6C6.4 31 7 31 7.4 30.6L11.1 26.9C13.8 26.5 16.4 25.5 18.7 23.9C24.3 20 28.2 13.7 29.5 5.5Z"
        fill="url(#finix-feather-grad)"
        filter="url(#finix-feather-glow)"
      />
      <path
        d="M14.5 23.5C18.5 22.8 22.1 20.5 24.8 17.2"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function FinixLogo({ className = '', iconSize = 28, showText = true }: FinixLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <FinixFeatherIcon size={iconSize} className="drop-shadow-[0_0_10px_rgba(168,85,247,0.75)]" />
      {showText && (
        <span className="text-xl font-extrabold tracking-tight text-white">
          FIN<span className="bg-gradient-to-r from-purple-400 to-fuchsia-400 bg-clip-text text-transparent">IX</span>
        </span>
      )}
    </span>
  )
}
