import { ActivityIndicator, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { ITEM_SEASONS } from '@wardrobe-whimsy/api-client'
import { ItemForm } from '@/components/item-form'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useUpdateItem } from '@/lib/use-item-changes'
import { useClothingItem } from '@/lib/use-wardrobe'

export default function EditItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, loading, refresh } = useClothingItem(id)
  const updateItem = useUpdateItem()

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={colours.primary} />
      </View>
    )
  }

  if (error || !data) {
    return (
      <Message
        title="Couldn't load this item"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  const { item, wardrobeId } = data

  return (
    <ItemForm
      initial={{
        name: item.name,
        category: item.category,
        colour: item.colour ?? '',
        seasons: ITEM_SEASONS.filter((season) => item.seasons.includes(season)),
        occasion: item.occasion ?? '',
        brand: item.brand ?? '',
        size: item.size ?? '',
        notes: item.notes ?? '',
      }}
      existingImagePath={item.imageUrl}
      submitLabel="Save changes"
      onSubmit={async (photo, values) => {
        // Blanks go as empty strings, so clearing a field clears it — as the
        // website's edit form does.
        await updateItem(wardrobeId, item.id, photo, values)
        router.back()
      }}
    />
  )
}
