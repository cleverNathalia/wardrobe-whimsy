import { useState } from 'react'
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native'
import { router, useLocalSearchParams, usePreventRemove } from 'expo-router'
import { layoutFor, placementsEqual, type CollagePlacement, type OutfitWithItems } from '@wardrobe-whimsy/api-client'
import { CollageEditor } from '@/components/collage-editor'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useOutfit, useSaveCollage } from '@/lib/use-outfits'

export default function ArrangeCollageScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, loading, refresh } = useOutfit(id)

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
        title="Couldn't load this outfit"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  if (data.outfit.items.length === 0) {
    return <Message title="Nothing to arrange" body="This outfit has no items yet. Add some, then arrange them here." />
  }

  return <Arranger outfit={data.outfit} wardrobeId={data.wardrobeId} />
}

/** Split out so the arrangement starts from the outfit once it has loaded. */
function Arranger({ outfit, wardrobeId }: { outfit: OutfitWithItems; wardrobeId: string }) {
  const saveCollage = useSaveCollage()

  // Not the raw rows: an outfit never arranged is dealt into a grid first, as on the website.
  const [saved] = useState<CollagePlacement[]>(() => layoutFor(outfit.items))
  const [placements, setPlacements] = useState(saved)
  const [saving, setSaving] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const dirty = !placementsEqual(placements, saved)

  // Leaving with unsaved changes asks first.
  const allowLeaving = usePreventRemove(dirty && !leaving, ({ repeat }) =>
    Alert.alert('Discard your changes?', "The collage hasn't been saved.", [
      { text: 'Keep arranging', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          setLeaving(true)
          repeat()
        },
      },
    ])
  )

  const save = async () => {
    setSaving(true)
    try {
      await saveCollage(wardrobeId, outfit.id, placements)
      setLeaving(true)
      allowLeaving()
      router.back()
    } catch (err) {
      setSaving(false)
      Alert.alert("Couldn't save the collage", err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
  }

  return (
    <View className="flex-1 gap-3 pb-6 pt-2">
      <CollageEditor items={outfit.items} placements={placements} onChange={setPlacements} />
      <View className="flex-row gap-2 px-4">
        <Pressable
          onPress={() => setPlacements(saved)}
          disabled={!dirty || saving}
          accessibilityRole="button"
          className={`min-h-12 flex-1 items-center justify-center rounded-lg border border-border bg-card px-3 active:opacity-80 ${
            dirty ? '' : 'opacity-40'
          }`}
        >
          <Text className="font-sans-medium text-sm text-foreground">Discard changes</Text>
        </Pressable>
        <Pressable
          onPress={save}
          disabled={!dirty || saving}
          accessibilityRole="button"
          className={`min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-lg bg-primary px-3 active:opacity-80 ${
            dirty ? '' : 'opacity-40'
          }`}
        >
          {saving && <ActivityIndicator color="white" />}
          <Text className="font-sans-semibold text-sm text-primary-foreground">{saving ? 'Saving…' : 'Save collage'}</Text>
        </Pressable>
      </View>
    </View>
  )
}
