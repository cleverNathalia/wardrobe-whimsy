import { ActivityIndicator, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { LookForm } from '@/components/look-form'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useCreateLook } from '@/lib/use-looks'
import { useOutfits } from '@/lib/use-outfits'

/**
 * "Add a look" from an outfit's page, already linked to that outfit (and
 * still changeable). It lives in the Outfits tab, so saving comes back to
 * the outfit.
 */
export default function NewOutfitLookScreen() {
  const { id: outfitId } = useLocalSearchParams<{ id: string }>()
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
      initial={{ outfitId }}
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
