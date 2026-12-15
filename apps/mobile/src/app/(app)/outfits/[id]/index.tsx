import { useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { AuthedImage } from '@/components/authed-image'
import { Collage } from '@/components/collage'
import { Message } from '@/components/message'
import { OutfitCombosSection } from '@/components/outfit-combos-section'
import { OutfitTripsSection } from '@/components/outfit-trips-section'
import { WearLogSection } from '@/components/wear-log-section'
import { apiUrl } from '@/lib/api'
import { colours } from '@/lib/theme'
import { useDeleteOutfit, useOutfit } from '@/lib/use-outfits'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'

export default function OutfitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, loading, refresh } = useOutfit(id)
  const deleteOutfit = useDeleteOutfit()
  const [deleting, setDeleting] = useState(false)
  useRefreshOnReturn(refresh)

  // The same object between renders: a new headerRight every render would
  // make <Stack.Screen> re-render this screen forever (see the item page).
  const title = data?.outfit.name ?? ''
  const headerOptions = useMemo(
    () => ({
      title,
      headerRight: () => (
        <Pressable
          onPress={() => router.push({ pathname: '/outfits/[id]/edit', params: { id } })}
          accessibilityRole="button"
          hitSlop={12}
        >
          <Text className="font-sans-medium text-sm text-primary">Edit</Text>
        </Pressable>
      ),
    }),
    [id, title]
  )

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

  const { outfit, wardrobeId } = data

  const remove = async () => {
    setDeleting(true)
    try {
      await deleteOutfit(wardrobeId, outfit.id)
      router.back()
    } catch (err) {
      setDeleting(false)
      Alert.alert("Couldn't delete this outfit", err instanceof Error ? err.message : 'Something went wrong.')
    }
  }

  const confirmDelete = () =>
    Alert.alert('Delete this outfit?', `"${outfit.name}" will be deleted. The items in it stay in your wardrobe.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove() },
    ])

  const subtitle = [outfit.occasion, outfit.season].filter(Boolean).join(' · ')

  return (
    <ScrollView contentContainerClassName="pb-10">
      <Stack.Screen options={headerOptions} />
      <View className="overflow-hidden bg-muted">
        <Collage items={outfit.items} />
      </View>
      <Pressable
        // Arranging needs drag, pinch and rotate on a big canvas; for now
        // that stays on the website.
        onPress={() => void WebBrowser.openBrowserAsync(apiUrl(`/outfits/${outfit.id}/collage`))}
        accessibilityRole="link"
        className="px-4 pt-2"
      >
        <Text className="font-sans text-xs text-muted-foreground">
          Arrange the collage on the website <Text className="text-primary">→</Text>
        </Text>
      </Pressable>

      <View className="gap-1 px-4 pt-5">
        <Text className="font-serif text-3xl text-foreground">{outfit.name}</Text>
        {subtitle !== '' && <Text className="font-sans text-sm text-muted-foreground">{subtitle}</Text>}
      </View>
      {outfit.notes && <Text className="mx-4 mt-4 font-sans text-sm text-foreground">{outfit.notes}</Text>}

      <Text className="mx-4 mt-6 font-sans-medium text-sm text-foreground">
        {outfit.items.length} {outfit.items.length === 1 ? 'item' : 'items'}
      </Text>
      <View className="mx-4 mt-2 flex-row flex-wrap gap-2">
        {outfit.items.map(({ clothingItem }) => (
          <Pressable
            key={clothingItem.id}
            onPress={() => router.push({ pathname: '/items/[id]', params: { id: clothingItem.id } })}
            accessibilityRole="button"
            accessibilityLabel={clothingItem.name}
            style={{ width: '31%' }}
            className="overflow-hidden rounded-lg border border-border bg-card active:opacity-80"
          >
            <View className="aspect-square bg-muted">
              <AuthedImage
                path={clothingItem.imageUrl}
                contentFit="cover"
                style={{ flex: 1 }}
                accessibilityIgnoresInvertColors
              />
            </View>
            <Text numberOfLines={1} className="px-1.5 py-1 font-sans text-xs text-foreground">
              {clothingItem.name}
            </Text>
          </Pressable>
        ))}
      </View>

      <WearLogSection wardrobeId={wardrobeId} outfitId={outfit.id} />
      <OutfitTripsSection wardrobeId={wardrobeId} outfitId={outfit.id} />
      <OutfitCombosSection wardrobeId={wardrobeId} outfitId={outfit.id} />

      <Pressable
        onPress={confirmDelete}
        disabled={deleting}
        accessibilityRole="button"
        className="mx-4 mt-8 min-h-12 flex-row items-center justify-center gap-2 rounded-lg border border-destructive px-4 active:opacity-80"
      >
        {deleting && <ActivityIndicator color={colours.destructive} />}
        <Text className="font-sans-semibold text-base text-destructive">{deleting ? 'Deleting…' : 'Delete outfit'}</Text>
      </Pressable>
    </ScrollView>
  )
}
