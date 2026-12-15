import { ActivityIndicator, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { nextSequentialName } from '@wardrobe-whimsy/api-client'
import { Message } from '@/components/message'
import { OutfitForm } from '@/components/outfit-form'
import { colours } from '@/lib/theme'
import { useCreateOutfit } from '@/lib/use-outfits'
import { useAllOutfits } from '@/lib/use-trips'
import { useWardrobe } from '@/lib/use-wardrobe'

/**
 * A new outfit made from a trip's page, added to that trip as it's saved.
 * It lives in the Trips tab, so saving comes back to the trip.
 */
export default function NewTripOutfitScreen() {
  const { id: tripId } = useLocalSearchParams<{ id: string }>()
  const wardrobe = useWardrobe()
  const outfits = useAllOutfits(wardrobe.data?.wardrobeId)
  const createOutfit = useCreateOutfit()

  if (wardrobe.loading || (wardrobe.data && outfits.loading)) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={colours.primary} />
      </View>
    )
  }

  if (!wardrobe.data || !outfits.data) {
    return (
      <Message
        title="Couldn't load your wardrobe"
        body={(wardrobe.error ?? outfits.error)?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void Promise.all([wardrobe.refresh(), outfits.refresh()]) }}
      />
    )
  }

  const { wardrobeId, items } = wardrobe.data

  return (
    <OutfitForm
      items={items}
      initial={{ name: nextSequentialName('outfit', outfits.data.map((outfit) => outfit.name)) }}
      submitLabel="Save and add to trip"
      onSubmit={async (details) => {
        await createOutfit(wardrobeId, details, tripId)
        router.back()
      }}
    />
  )
}
