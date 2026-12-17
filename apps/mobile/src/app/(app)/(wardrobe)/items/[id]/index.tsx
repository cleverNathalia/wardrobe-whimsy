import { useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { AuthedImage } from '@/components/authed-image'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useDeleteItem } from '@/lib/use-item-changes'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'
import { useClothingItem } from '@/lib/use-wardrobe'
import type { ClothingItem } from '@wardrobe-whimsy/api-client'

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, loading, refresh } = useClothingItem(id)
  const deleteItem = useDeleteItem()
  const [deleting, setDeleting] = useState(false)
  useRefreshOnReturn(refresh)

  // Kept the same object between renders. <Stack.Screen> hands its options
  // to the navigator on every render, and a fresh headerRight function each
  // time re-renders this screen, which hands them over again — forever
  // ("Maximum update depth exceeded").
  const title = data?.item.name ?? ''
  const headerOptions = useMemo(
    () => ({
      title,
      headerRight: () => (
        <Pressable
          onPress={() => router.push({ pathname: '/items/[id]/edit', params: { id } })}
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
        title="Couldn't load this item"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  const { item, wardrobeId } = data

  const remove = async () => {
    setDeleting(true)
    try {
      await deleteItem(wardrobeId, item.id)
      router.back()
    } catch (err) {
      setDeleting(false)
      Alert.alert("Couldn't delete this item", err instanceof Error ? err.message : 'Something went wrong.')
    }
  }

  const confirmDelete = () =>
    Alert.alert(
      'Delete this item?',
      `"${item.name}" will be removed from your wardrobe and from any outfits it's in. Its photo goes to your Google Drive bin.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void remove() },
      ]
    )

  return (
    <ScrollView contentContainerClassName="pb-10">
      <Stack.Screen options={headerOptions} />
      <View className="aspect-square bg-muted">
        <AuthedImage size="full" path={item.imageUrl} contentFit="contain" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
      </View>
      <View className="gap-1 px-4 pt-5">
        <Text accessibilityRole="header" className="font-serif text-3xl text-foreground">{item.name}</Text>
        <Text className="font-sans text-sm text-muted-foreground">
          {[item.category, item.subcategory].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {details(item).length > 0 && (
        <View className="mx-4 mt-5 rounded-xl border border-border bg-card px-4">
          {details(item).map(([label, value], index) => (
            <View
              key={label}
              // Read as "Colour: Navy", not as two separate stops.
              accessible
              accessibilityLabel={`${label}: ${value}`}
              className={`flex-row justify-between gap-4 py-3 ${index > 0 ? 'border-t border-border' : ''}`}
            >
              <Text className="font-sans text-sm text-muted-foreground">{label}</Text>
              <Text className="flex-1 text-right font-sans-medium text-sm text-foreground">{value}</Text>
            </View>
          ))}
        </View>
      )}
      {item.notes && <Text className="mx-4 mt-5 font-sans text-sm text-foreground">{item.notes}</Text>}

      <Pressable
        onPress={confirmDelete}
        disabled={deleting}
        accessibilityRole="button"
        className="mx-4 mt-8 min-h-12 flex-row items-center justify-center gap-2 rounded-lg border border-destructive px-4 active:opacity-80"
      >
        {deleting && <ActivityIndicator color={colours.destructive} />}
        <Text className="font-sans-semibold text-base text-destructive">{deleting ? 'Deleting…' : 'Delete item'}</Text>
      </Pressable>
    </ScrollView>
  )
}

/** Only the fields that are filled in, so the list never shows empty rows. */
function details(item: ClothingItem): [string, string][] {
  const rows: [string, string | null][] = [
    ['Colour', item.colour],
    // None ticked means any season, which isn't worth a row.
    ['Season', item.seasons.join(', ') || null],
    ['Occasion', item.occasion],
    ['Brand', item.brand],
    ['Size', item.size],
  ]
  return rows.filter((row): row is [string, string] => Boolean(row[1]))
}
