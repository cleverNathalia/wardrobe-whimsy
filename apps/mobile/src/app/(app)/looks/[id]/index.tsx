import { useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { formatWearDay, toDateInput } from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'
import { Collage } from '@/components/collage'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useDeleteLook, useLook } from '@/lib/use-looks'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'

export default function LookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, loading, refresh } = useLook(id)
  const deleteLook = useDeleteLook()
  const [deleting, setDeleting] = useState(false)
  useRefreshOnReturn(refresh)

  // The same object between renders, or <Stack.Screen> re-renders forever.
  const title = data ? formatWearDay(toDateInput(data.look.wornAt)) : ''
  const headerOptions = useMemo(
    () => ({
      title,
      headerRight: () => (
        <Pressable
          onPress={() => router.push({ pathname: '/looks/[id]/edit', params: { id } })}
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
        title="Couldn't load this look"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  const { look, wardrobeId } = data
  const outfit = look.outfit

  const remove = async () => {
    setDeleting(true)
    try {
      await deleteLook(wardrobeId, look.id)
      router.back()
    } catch (err) {
      setDeleting(false)
      Alert.alert("Couldn't delete this look", err instanceof Error ? err.message : 'Something went wrong.')
    }
  }

  const confirmDelete = () =>
    Alert.alert('Delete this look?', 'The photo goes to the bin in your Google Drive.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove() },
    ])

  return (
    <ScrollView contentContainerClassName="pb-10">
      <Stack.Screen options={headerOptions} />
      <View className="aspect-[3/4] bg-muted">
        <AuthedImage size="full"
          path={look.imageUrl}
          contentFit="contain"
          style={{ flex: 1 }}
          accessibilityLabel={look.outfit ? `Wearing ${look.outfit.name}` : 'A look'}
        />
      </View>

      <View className="gap-1 px-4 pt-5">
        <Text accessibilityRole="header" className="font-serif text-3xl text-foreground">{title}</Text>
        <Text className="font-sans text-sm text-muted-foreground">
          {look.outfit ? `Wearing ${look.outfit.name}` : 'Not linked to an outfit'}
        </Text>
      </View>
      {look.notes && <Text className="mx-4 mt-4 font-sans text-sm text-foreground">{look.notes}</Text>}

      {outfit && (
        <Pressable
          onPress={() => router.push({ pathname: '/outfits/[id]', params: { id: outfit.id } })}
          accessibilityRole="button"
          accessibilityLabel={`Open ${outfit.name}`}
          className="mx-4 mt-6 flex-row items-center gap-3 rounded-xl border border-border bg-card p-3 active:opacity-80"
        >
          <View className="w-20 overflow-hidden rounded-md bg-muted">
            <Collage items={outfit.items} />
          </View>
          <View className="flex-1">
            <Text numberOfLines={1} className="font-sans-medium text-sm text-foreground">
              {outfit.name}
            </Text>
            <Text className="font-sans text-xs text-muted-foreground">
              {outfit.items.length} {outfit.items.length === 1 ? 'item' : 'items'}
            </Text>
          </View>
          <Text className="font-sans-medium text-sm text-primary">Open →</Text>
        </Pressable>
      )}

      <Pressable
        onPress={confirmDelete}
        disabled={deleting}
        accessibilityRole="button"
        className="mx-4 mt-8 min-h-12 flex-row items-center justify-center gap-2 rounded-lg border border-destructive px-4 active:opacity-80"
      >
        {deleting && <ActivityIndicator color={colours.destructive} />}
        <Text className="font-sans-semibold text-base text-destructive">{deleting ? 'Deleting…' : 'Delete look'}</Text>
      </Pressable>
    </ScrollView>
  )
}
