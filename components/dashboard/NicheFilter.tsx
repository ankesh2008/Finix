'use client'

interface NicheFilterProps {
  niches: Array<{ id: number; label: string; slug: string }>
  activeNicheId: number | null
  onChange: (nicheId: number | null) => void
}

export function NicheFilter({ niches, activeNicheId, onChange }: NicheFilterProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => onChange(null)}
        className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
          activeNicheId === null
            ? 'bg-emerald-500 text-white'
            : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
        }`}
      >
        All
      </button>
      {niches.map((niche) => (
        <button
          key={niche.id}
          onClick={() => onChange(niche.id === activeNicheId ? null : niche.id)}
          className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
            activeNicheId === niche.id
              ? 'bg-emerald-500 text-white'
              : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {niche.label}
        </button>
      ))}
    </div>
  )
}
