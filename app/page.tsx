import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <div className="max-w-2xl">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-1.5 text-sm text-zinc-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          AI-powered trend intelligence
        </div>

        <h1 className="mb-4 text-5xl font-bold tracking-tight text-white">
          Know what&apos;s trending
          <span className="text-emerald-400"> before everyone else</span>
        </h1>

        <p className="mb-8 text-lg text-zinc-400">
          Finix monitors news in your niche, identifies emerging trends, and
          generates content opportunities — updated every 4 hours.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/signup"
            className="rounded-lg bg-emerald-500 px-6 py-3 font-semibold text-white hover:bg-emerald-400 transition-colors"
          >
            Get started free
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-zinc-700 px-6 py-3 font-semibold text-zinc-300 hover:border-zinc-500 hover:text-white transition-colors"
          >
            Sign in
          </Link>
        </div>

        <div className="mt-16 grid grid-cols-3 gap-6 text-left">
          {[
            { label: 'Niches tracked', value: '6' },
            { label: 'Sources monitored', value: '33' },
            { label: 'Refresh interval', value: '4h' },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="text-2xl font-bold text-white">{stat.value}</div>
              <div className="text-sm text-zinc-500">{stat.label}</div>
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}
