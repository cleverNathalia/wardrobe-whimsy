import { Pressable, Text, View } from 'react-native'
import { Link } from 'expo-router'
import type { OutfitWithItems } from '@wardrobe-whimsy/api-client'
import { Collage } from './collage'

export function OutfitCard({ outfit }: { outfit: OutfitWithItems }) {
  const count = outfit.items.length

  return (
    <Link href={{ pathname: '/outfits/[id]', params: { id: outfit.id } }} asChild>
      <Pressable className="flex-1 overflow-hidden rounded-xl border border-border bg-card active:opacity-80">
        <View className="overflow-hidden bg-muted">
          <Collage items={outfit.items} />
        </View>
        <View className="p-3">
          <Text numberOfLines={1} className="font-sans-medium text-sm text-foreground">
            {outfit.name}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-sans text-xs text-muted-foreground">
            {count} {count === 1 ? 'item' : 'items'}
            {outfit.occasion ? ` · ${outfit.occasion}` : ''}
          </Text>
        </View>
      </Pressable>
    </Link>
  )
}
