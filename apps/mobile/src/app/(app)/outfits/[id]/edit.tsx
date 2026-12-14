import { ActivityIndicator, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Message } from '@/components/message'
import { OutfitForm } from '@/components/outfit-form'
import { colours } from '@/lib/theme'
import { useOutfit, useUpdateOutfit } from '@/lib/use-outfits'
import { useWardrobe } from '@/lib/use-wardrobe'

export default function EditOutfitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const outfit = useOutfit(id)
  const wardrobe = useWardrobe()
  const updateOutfit = useUpdateOutfit()

  if (outfit.loading || wardrobe.loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={colours.primary} />
      </View>
    )
  }

  if (!outfit.data || !wardrobe.data) {
    return (
      <Message
        title="Couldn't load this outfit"
        body={(outfit.error ?? wardrobe.error)?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void Promise.all([outfit.refresh(), wardrobe.refresh()]) }}
      />
    )
  }

  const { outfit: current, wardrobeId } = outfit.data

  return (
    <OutfitForm
      items={wardrobe.data.items}
      initial={{
        name: current.name,
        occasion: current.occasion ?? '',
        season: current.season ?? '',
        notes: current.notes ?? '',
        itemIds: current.items.map((item) => item.clothingItemId),
      }}
      submitLabel="Save changes"
      onSubmit={async (details) => {
        await updateOutfit(wardrobeId, current.id, details)
        router.back()
      }}
    />
  )
}
