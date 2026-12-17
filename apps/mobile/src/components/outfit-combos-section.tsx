import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { router } from 'expo-router'
import { comboDisplayName } from '@wardrobe-whimsy/api-client'
import { SwatchStrip } from '@/components/swatch-strip'
import { colours } from '@/lib/theme'
import { useColourCombos, useSetOutfitCombos } from '@/lib/use-colour-combos'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'

/**
 * The outfit's side of the colour-combo link: tick the combos it belongs to,
 * without opening each one. Saved on every tap, like the Trips section.
 */
export function OutfitCombosSection({ wardrobeId, outfitId }: { wardrobeId: string; outfitId: string }) {
  const { data, error, loading, refresh } = useColourCombos(wardrobeId)
  const setOutfitCombos = useSetOutfitCombos()
  const [saving, setSaving] = useState<string | null>(null)
  useRefreshOnReturn(refresh)

  if (loading) return null

  const combos = data?.combos ?? []
  const linked = combos.filter((combo) => combo.outfitIds.includes(outfitId)).map((combo) => combo.id)

  const toggle = async (comboId: string) => {
    const next = linked.includes(comboId) ? linked.filter((id) => id !== comboId) : [...linked, comboId]
    setSaving(comboId)
    try {
      await setOutfitCombos(wardrobeId, outfitId, next)
      await refresh()
    } catch (err) {
      Alert.alert("Couldn't update colour combos", err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <View className="mx-4 mt-4 gap-3 rounded-xl border border-border bg-card p-4">
      <View className="gap-0.5">
        <Text accessibilityRole="header" className="font-serif text-xl text-foreground">Colour combos</Text>
        <Text className="font-sans text-sm text-muted-foreground">
          {combos.length === 0 ? 'No colour combos yet.' : 'Tick the combos this outfit belongs to.'}
        </Text>
      </View>

      {error && (
        <Text accessibilityRole="alert" className="font-sans text-sm text-destructive">Couldn&apos;t load your colour combos: {error.message}</Text>
      )}

      {combos.map((combo) => {
        const checked = linked.includes(combo.id)
        const hexes = combo.swatches.map((swatch) => swatch.hex)
        return (
          <Pressable
            key={combo.id}
            onPress={() => void toggle(combo.id)}
            disabled={saving !== null}
            accessibilityRole="checkbox"
            accessibilityState={{ checked, busy: saving === combo.id }}
            className={`flex-row items-center gap-3 py-1 active:opacity-70 ${saving === combo.id ? 'opacity-50' : ''}`}
          >
            <View
              className={`h-6 w-6 items-center justify-center rounded-md border-2 ${
                checked ? 'border-primary bg-primary' : 'border-border'
              }`}
            >
              {checked && <Text className="font-sans-semibold text-xs text-primary-foreground">✓</Text>}
            </View>
            <SwatchStrip hexes={hexes} className="h-7 w-12 rounded-full" />
            <Text numberOfLines={1} className="flex-1 font-sans-medium text-sm text-foreground">
              {comboDisplayName(combo.name, hexes)}
            </Text>
          </Pressable>
        )
      })}

      <Pressable onPress={() => router.push('/outfits/combos/new')} accessibilityRole="button" className="min-h-11 justify-center self-start">
        <Text className="font-sans-medium text-sm" style={{ color: colours.primary }}>
          New colour combo →
        </Text>
      </Pressable>
    </View>
  )
}
