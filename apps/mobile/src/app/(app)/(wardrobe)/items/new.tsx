import { router, useLocalSearchParams } from 'expo-router'
import { ItemForm, withoutBlanks } from '@/components/item-form'
import { useCreateItem } from '@/lib/use-item-changes'

export default function NewItemScreen() {
  const { wardrobeId, defaultName } = useLocalSearchParams<{ wardrobeId: string; defaultName?: string }>()
  const createItem = useCreateItem()

  return (
    <ItemForm
      initial={{ name: defaultName ?? '' }}
      submitLabel="Add to wardrobe"
      onSubmit={async (photo, values) => {
        // The form won't submit without a photo when there's no existing one.
        if (!photo) return
        await createItem(wardrobeId, photo, withoutBlanks(values))
        router.back()
      }}
    />
  )
}
