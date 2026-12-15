import { useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { comboDisplayName } from '@wardrobe-whimsy/api-client'
import { ComboForm } from '@/components/combo-form'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useColourCombo, useDeleteColourCombo, useSaveColourCombo } from '@/lib/use-colour-combos'
import { useAllOutfits } from '@/lib/use-trips'

/** A combo's page is its form, as on the website, with Delete in the header. */
export default function ComboScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const combo = useColourCombo(id)
  const outfits = useAllOutfits(combo.data?.wardrobeId)
  const saveCombo = useSaveColourCombo()
  const deleteCombo = useDeleteColourCombo()
  const [deleting, setDeleting] = useState(false)

  const current = combo.data?.combo
  const wardrobeId = combo.data?.wardrobeId
  const title = current ? comboDisplayName(current.name, current.swatches.map((swatch) => swatch.hex)) : ''

  // The same object between renders, or <Stack.Screen> re-renders forever.
  const headerOptions = useMemo(
    () => ({
      title,
      headerRight: () =>
        current && wardrobeId ? (
          <Pressable
            onPress={() =>
              Alert.alert('Delete this combo?', `"${title}" will be deleted. Its outfits are kept.`, [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    setDeleting(true)
                    try {
                      await deleteCombo(wardrobeId, current.id)
                      router.back()
                    } catch (err) {
                      setDeleting(false)
                      Alert.alert("Couldn't delete this combo", err instanceof Error ? err.message : 'Something went wrong.')
                    }
                  },
                },
              ])
            }
            disabled={deleting}
            accessibilityRole="button"
            hitSlop={12}
          >
            <Text className="font-sans-medium text-sm text-destructive">{deleting ? 'Deleting…' : 'Delete'}</Text>
          </Pressable>
        ) : null,
    }),
    [title, current, wardrobeId, deleting, deleteCombo]
  )

  if (combo.loading || (combo.data && outfits.loading)) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={colours.primary} />
      </View>
    )
  }

  if (!current || !wardrobeId || !outfits.data) {
    return (
      <Message
        title="Couldn't load this combo"
        body={(combo.error ?? outfits.error)?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void Promise.all([combo.refresh(), outfits.refresh()]) }}
      />
    )
  }

  return (
    <>
      <Stack.Screen options={headerOptions} />
      <ComboForm
        outfits={outfits.data}
        combo={current}
        submitLabel="Save changes"
        onSubmit={async (details) => {
          await saveCombo(wardrobeId, current.id, details)
          router.back()
        }}
      />
    </>
  )
}
