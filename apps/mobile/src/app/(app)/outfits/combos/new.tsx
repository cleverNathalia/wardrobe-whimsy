import { ActivityIndicator, View } from 'react-native'
import { router } from 'expo-router'
import { ComboForm } from '@/components/combo-form'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useSaveColourCombo } from '@/lib/use-colour-combos'
import { useOutfits } from '@/lib/use-outfits'

export default function NewComboScreen() {
  const { data, error, loading, refresh } = useOutfits()
  const saveCombo = useSaveColourCombo()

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
    <ComboForm
      outfits={data.outfits}
      submitLabel="Save combo"
      onSubmit={async (details) => {
        await saveCombo(data.wardrobeId, null, details)
        router.back()
      }}
    />
  )
}
