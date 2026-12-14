import { ActivityIndicator, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { Message } from '@/components/message'
import { OutfitForm } from '@/components/outfit-form'
import { colours } from '@/lib/theme'
import { useCreateOutfit } from '@/lib/use-outfits'
import { useWardrobe } from '@/lib/use-wardrobe'

export default function NewOutfitScreen() {
  const { defaultName } = useLocalSearchParams<{ defaultName?: string }>()
  const { data, error, loading, refresh } = useWardrobe()
  const createOutfit = useCreateOutfit()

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
        title="Couldn't load your wardrobe"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  return (
    <OutfitForm
      items={data.items}
      initial={{ name: defaultName ?? '' }}
      submitLabel="Save outfit"
      onSubmit={async (details) => {
        await createOutfit(data.wardrobeId, details)
        router.back()
      }}
    />
  )
}
