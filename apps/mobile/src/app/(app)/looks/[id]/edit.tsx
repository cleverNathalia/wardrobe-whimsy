import { ActivityIndicator, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { toDateInput } from '@wardrobe-whimsy/api-client'
import { LookForm } from '@/components/look-form'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useLook, useUpdateLook } from '@/lib/use-looks'
import { useAllOutfits } from '@/lib/use-trips'

export default function EditLookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const look = useLook(id)
  const outfits = useAllOutfits(look.data?.wardrobeId)
  const updateLook = useUpdateLook()

  if (look.loading || (look.data && outfits.loading)) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={colours.primary} />
      </View>
    )
  }

  if (!look.data || !outfits.data) {
    return (
      <Message
        title="Couldn't load this look"
        body={(look.error ?? outfits.error)?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void Promise.all([look.refresh(), outfits.refresh()]) }}
      />
    )
  }

  const { look: current, wardrobeId } = look.data

  return (
    <LookForm
      outfits={outfits.data}
      initial={{ wornAt: toDateInput(current.wornAt), outfitId: current.outfitId, notes: current.notes ?? '' }}
      existingImagePath={current.imageUrl}
      submitLabel="Save changes"
      onSubmit={async (photo, details) => {
        await updateLook(wardrobeId, current.id, photo, details)
        router.back()
      }}
    />
  )
}
