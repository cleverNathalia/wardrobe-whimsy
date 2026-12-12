'use client'

import { useRef, useState } from 'react'
import { ITEM_COLOURS, findItemColour } from '@wardrobe-whimsy/api-client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/** Radix Select can't use '' as a value, so "Custom" gets its own. */
const CUSTOM = '__custom__'

interface ColourFieldProps {
  /** The item's current colour, if editing. One that isn't in the list opens as a custom colour. */
  defaultValue?: string | null
  onChange: (colour: string) => void
}

/** Pick a colour from the list, or choose "Custom colour" to type one in. */
export function ColourField({ defaultValue, onChange }: ColourFieldProps) {
  const preset = findItemColour(defaultValue)
  const [choice, setChoice] = useState<string | undefined>(
    preset ? preset.name : defaultValue?.trim() ? CUSTOM : undefined,
  )
  const [custom, setCustom] = useState(preset ? '' : (defaultValue ?? ''))
  const customRef = useRef<HTMLInputElement>(null)

  const choose = (value: string) => {
    setChoice(value)
    if (value === CUSTOM) {
      onChange(custom)
      // Wait for the input to appear before focusing it.
      requestAnimationFrame(() => customRef.current?.focus())
    } else {
      onChange(value)
    }
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor="colour">Colour</Label>
      <Select value={choice} onValueChange={choose}>
        <SelectTrigger id="colour">
          <SelectValue placeholder="Select colour" />
        </SelectTrigger>
        <SelectContent>
          {ITEM_COLOURS.map((colour) => (
            <SelectItem key={colour.name} value={colour.name}>
              <span className="flex items-center gap-2">
                <Swatch hex={colour.hex} />
                {colour.name}
              </span>
            </SelectItem>
          ))}
          <SelectItem value={CUSTOM}>
            <span className="flex items-center gap-2">
              <span aria-hidden className="h-4 w-4 shrink-0 rounded-full border border-dashed border-muted-foreground" />
              Custom colour…
            </span>
          </SelectItem>
        </SelectContent>
      </Select>
      {choice === CUSTOM && (
        <Input
          ref={customRef}
          aria-label="Custom colour"
          placeholder="e.g. Sage green"
          maxLength={50}
          value={custom}
          onChange={(e) => {
            setCustom(e.target.value)
            onChange(e.target.value)
          }}
        />
      )}
    </div>
  )
}

function Swatch({ hex }: { hex: string | null }) {
  return (
    <span
      aria-hidden
      className="h-4 w-4 shrink-0 rounded-full border border-border"
      style={{
        background: hex ?? 'conic-gradient(#c0392b, #e9c46a, #3f7d4e, #2f6fb5, #6c4f9c, #c0392b)',
      }}
    />
  )
}
