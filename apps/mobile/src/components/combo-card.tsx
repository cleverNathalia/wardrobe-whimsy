import { Pressable, Text, View } from 'react-native'
import { Link } from 'expo-router'
import { comboDisplayName, type ColourCombo } from '@wardrobe-whimsy/api-client'
import { SwatchStrip } from './swatch-strip'

/** The swatch strip is the card's whole picture: a combo has nothing else to show. */
export function ComboCard({ combo }: { combo: ColourCombo }) {
  const hexes = combo.swatches.map((swatch) => swatch.hex)
  const outfits = combo.outfitIds.length

  return (
    <Link href={{ pathname: '/outfits/combos/[id]', params: { id: combo.id } }} asChild>
      <Pressable className="flex-1 overflow-hidden rounded-xl border border-border bg-card active:opacity-80">
        <SwatchStrip hexes={hexes} className="aspect-[4/3]" />
        <View className="p-3">
          <Text numberOfLines={1} className="font-sans-medium text-sm text-foreground">
            {comboDisplayName(combo.name, hexes)}
          </Text>
          <Text className="mt-0.5 font-sans text-xs text-muted-foreground">
            {outfits === 0 ? 'No outfits yet' : `${outfits} outfit${outfits === 1 ? '' : 's'}`}
          </Text>
        </View>
      </Pressable>
    </Link>
  )
}
