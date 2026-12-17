import { useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { NAMED_COLOURS, nearestColourName, type SwatchSource } from '@wardrobe-whimsy/api-client'
import { ColourSampler } from '@/components/colour-sampler'
import { Input } from '@/components/form'

export const MAX_SWATCHES = 12

export interface DraftSwatch {
  /** Phone-only, so React can track a swatch while the list is reordered. */
  key: string
  hex: string
  label: string
  source: SwatchSource
}

const HEX_PATTERN = /^#[0-9a-f]{6}$/i

interface SwatchEditorProps {
  value: DraftSwatch[]
  onChange: (swatches: DraftSwatch[]) => void
  /** Passed on from the photo sampler: a finger is on the photo. */
  onTouchingChange?: (touching: boolean) => void
}

/**
 * The combo's colours: label, reorder and remove them, and add more from a
 * palette, a hex code or a photo. The phone has no colour picker of its own
 * like the browser's, so the palette stands in for it.
 */
export function SwatchEditor({ value, onChange, onTouchingChange }: SwatchEditorProps) {
  const [hex, setHex] = useState('#')
  const [sampling, setSampling] = useState(false)
  const nextKey = useRef(0)
  const full = value.length >= MAX_SWATCHES
  const hexValid = HEX_PATTERN.test(hex)

  const append = (colour: string, source: SwatchSource) => {
    if (full) return
    onChange([...value, { key: `new-${nextKey.current++}`, hex: colour.toLowerCase(), label: '', source }])
  }

  const update = (key: string, label: string) =>
    onChange(value.map((swatch) => (swatch.key === key ? { ...swatch, label } : swatch)))

  const remove = (key: string) => onChange(value.filter((swatch) => swatch.key !== key))

  const move = (index: number, by: -1 | 1) => {
    const next = [...value]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    onChange(next)
  }

  return (
    <View className="gap-4">
      {value.length > 0 && (
        <View className="rounded-xl border border-border">
          {value.map((swatch, index) => {
            const name = swatch.label || nearestColourName(swatch.hex)
            return (
              <View
                key={swatch.key}
                className={`flex-row items-center gap-3 p-2 ${index > 0 ? 'border-t border-border' : ''}`}
              >
                <View className="h-11 w-11 rounded-md border border-border" style={{ backgroundColor: swatch.hex }} />
                <View className="flex-1 gap-1">
                  <Input
                    value={swatch.label}
                    onChangeText={(label) => update(swatch.key, label)}
                    placeholder={nearestColourName(swatch.hex)}
                    maxLength={30}
                    accessibilityLabel={`Label for ${swatch.hex}`}
                    className="min-h-10"
                  />
                  <Text className="font-sans text-xs text-muted-foreground">
                    {swatch.hex}
                    {swatch.source === 'image' ? ' · from a photo' : ''}
                  </Text>
                </View>
                <IconButton label="↑" onPress={() => move(index, -1)} disabled={index === 0} a11y={`Move ${name} earlier`} />
                <IconButton
                  label="↓"
                  onPress={() => move(index, 1)}
                  disabled={index === value.length - 1}
                  a11y={`Move ${name} later`}
                />
                <IconButton label="×" onPress={() => remove(swatch.key)} a11y={`Remove ${name}`} />
              </View>
            )
          })}
        </View>
      )}

      {full ? (
        <Text className="font-sans text-xs text-muted-foreground">A combo can hold up to {MAX_SWATCHES} colours.</Text>
      ) : (
        <>
          <View className="gap-2">
            <Text className="font-sans text-xs text-muted-foreground">Tap a colour to add it.</Text>
            <View className="flex-row flex-wrap gap-2">
              {NAMED_COLOURS.map(([name, colour]) => (
                <Pressable
                  key={name}
                  onPress={() => append(colour, 'picker')}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${name}`}
                  className="h-11 w-11 rounded-full border border-border active:opacity-70"
                  style={{ backgroundColor: colour }}
                />
              ))}
            </View>
          </View>

          <View className="flex-row items-center gap-2">
            <View
              className="h-11 w-11 rounded-md border border-border"
              style={{ backgroundColor: hexValid ? hex : 'transparent' }}
            />
            <Input
              value={hex}
              onChangeText={(text) => setHex(text.startsWith('#') ? text : `#${text}`)}
              placeholder="#6a8caf"
              maxLength={7}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Hex code"
              className="flex-1"
            />
            <Pressable
              onPress={() => {
                append(hex, 'picker')
                setHex('#')
              }}
              disabled={!hexValid}
              accessibilityRole="button"
              className={`min-h-12 items-center justify-center rounded-lg border border-border bg-card px-4 active:opacity-80 ${
                hexValid ? '' : 'opacity-50'
              }`}
            >
              <Text className="font-sans-medium text-sm text-foreground">Add</Text>
            </Pressable>
          </View>
        </>
      )}

      <Pressable
        onPress={() => setSampling((open) => !open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: sampling }}
        className="min-h-12 items-center justify-center rounded-lg border border-border bg-card px-4 active:opacity-80"
      >
        <Text className="font-sans-medium text-sm text-foreground">
          {sampling ? 'Close the photo' : 'Pick a colour from a photo'}
        </Text>
      </Pressable>
      {sampling && (
        <ColourSampler onAdd={(colour) => append(colour, 'image')} disabled={full} onTouchingChange={onTouchingChange} />
      )}
    </View>
  )
}

function IconButton({
  label,
  onPress,
  disabled,
  a11y,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
  a11y: string
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      className={`h-11 w-11 items-center justify-center ${disabled ? 'opacity-30' : ''}`}
    >
      <Text className="font-sans-medium text-lg text-muted-foreground">{label}</Text>
    </Pressable>
  )
}
