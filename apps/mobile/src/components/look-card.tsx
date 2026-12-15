import { Pressable, Text, View } from 'react-native'
import { Link } from 'expo-router'
import { formatWearDay, toDateInput, type LookWithOutfit } from '@wardrobe-whimsy/api-client'
import { AuthedImage } from './authed-image'

export function LookCard({ look }: { look: LookWithOutfit }) {
  return (
    <Link href={{ pathname: '/looks/[id]', params: { id: look.id } }} asChild>
      <Pressable className="flex-1 overflow-hidden rounded-xl border border-border bg-card active:opacity-80">
        {/* Photos of a person are taller than they are wide, unlike item shots. */}
        <View className="aspect-[3/4] bg-muted">
          <AuthedImage size="small" path={look.imageUrl} contentFit="cover" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
        </View>
        <View className="p-3">
          <Text numberOfLines={1} className="font-sans-medium text-sm text-foreground">
            {formatWearDay(toDateInput(look.wornAt))}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 font-sans text-xs text-muted-foreground">
            {look.outfit ? look.outfit.name : 'No outfit linked'}
          </Text>
        </View>
      </Pressable>
    </Link>
  )
}
