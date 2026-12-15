import { Pressable, Text, View } from 'react-native'
import type { OutfitWithItems } from '@wardrobe-whimsy/api-client'
import { Collage } from '@/components/collage'

interface OutfitMultiSelectProps {
  outfits: OutfitWithItems[]
  selected: string[]
  onChange: (outfitIds: string[]) => void
}

/** Outfit collages in a grid; tap to tick or untick. Used by the trip and combo forms. */
export function OutfitMultiSelect({ outfits, selected, onChange }: OutfitMultiSelectProps) {
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id])

  return (
    <View className="flex-row flex-wrap gap-2">
      {outfits.map((outfit) => {
        const on = selected.includes(outfit.id)
        return (
          <Pressable
            key={outfit.id}
            onPress={() => toggle(outfit.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={outfit.name}
            style={{ width: '31%' }}
            className={`overflow-hidden rounded-lg border-2 bg-card active:opacity-80 ${
              on ? 'border-primary' : 'border-transparent'
            }`}
          >
            <View className="overflow-hidden bg-muted">
              <Collage items={outfit.items} />
            </View>
            {on && (
              <View className="absolute right-1 top-1 h-6 w-6 items-center justify-center rounded-full bg-primary">
                <Text className="font-sans-semibold text-xs text-primary-foreground">✓</Text>
              </View>
            )}
            <Text numberOfLines={1} className="px-1.5 py-1 font-sans text-xs text-foreground">
              {outfit.name}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}
