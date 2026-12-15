import { ActivityIndicator, View } from 'react-native'
import { router } from 'expo-router'
import { LookForm } from '@/components/look-form'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useCreateLook } from '@/lib/use-looks'
import { useOutfits } from '@/lib/use-outfits'

export default function NewLookScreen() {
  const { data, error, loading, refresh } = useOutfits()
  const createLook = useCreateLook()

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
        title="Couldn't load your outfits"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  return (
    <LookForm
      outfits={data.outfits}
      submitLabel="Save look"
      onSubmit={async (photo, details) => {
        // Never null here: without an existing photo, the form insists on one.
        if (!photo) return
        await createLook(data.wardrobeId, photo, details)
        router.back()
      }}
    />
  )
}
