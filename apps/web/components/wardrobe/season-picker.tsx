'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import { ITEM_SEASONS, type ItemSeason } from '@wardrobe-whimsy/api-client'
import { cn } from '@/lib/utils'

interface SeasonPickerProps {
  /** The item's current seasons, if editing. Anything not in the list is ignored. */
  defaultValue?: string[]
  onChange: (seasons: ItemSeason[]) => void
}

/** Tick any of the four seasons. None ticked means the item suits any season. */
export function SeasonPicker({ defaultValue = [], onChange }: SeasonPickerProps) {
  const [selected, setSelected] = useState<ItemSeason[]>(() =>
    ITEM_SEASONS.filter((season) => defaultValue.includes(season)),
  )

  const toggle = (season: ItemSeason) => {
    // Kept in Spring → Winter order, whatever order they're ticked in.
    const next = ITEM_SEASONS.filter((s) => (s === season ? !selected.includes(s) : selected.includes(s)))
    setSelected(next)
    onChange(next)
  }

  return (
    <div className="space-y-1.5">
      <p id="seasons-label" className="text-sm font-medium leading-none">
        Seasons
      </p>
      <div role="group" aria-labelledby="seasons-label" className="flex flex-wrap gap-2">
        {ITEM_SEASONS.map((season) => {
          const on = selected.includes(season)
          return (
            <button
              key={season}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(season)}
              className={cn(
                'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors',
                on
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-input bg-background text-foreground hover:bg-muted',
              )}
            >
              {on && <Check size={14} aria-hidden />}
              {season}
            </button>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">Tick every season you wear it in. None ticked means any season.</p>
    </div>
  )
}
