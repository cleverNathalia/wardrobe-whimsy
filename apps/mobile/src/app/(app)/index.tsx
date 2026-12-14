import { useCallback, useRef } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { nextSequentialName } from '@wardrobe-whimsy/api-client'
import { ItemCard } from '@/components/item-card'
import { Message } from '@/components/message'
import { apiUrl } from '@/lib/api'
import { colours } from '@/lib/theme'
import { useWardrobe } from '@/lib/use-wardrobe'

export default function WardrobeScreen() {
  const { data, error, loading, refreshing, refresh } = useWardrobe()

  // Coming back from "Add item" should show the new item. The first focus is
  // skipped because the screen has only just loaded.
  const focusedBefore = useRef(false)
  useFocusEffect(
    useCallback(() => {
      if (focusedBefore.current) void refresh()
      focusedBefore.current = true
    }, [refresh])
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
        title="Couldn't load your wardrobe"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  // Connecting Drive is a Google sign-in on the website for now; doing it
  // from the app is a later milestone.
  if (!data.driveFolderConnected) {
    return (
      <Message
        title="Connect Google Drive"
        body="Your photos are stored in your own Google Drive. Connect it on the website first, then come back and pull down to refresh."
        action={{ label: 'Open the website', onPress: () => void WebBrowser.openBrowserAsync(apiUrl('/wardrobe')) }}
      />
    )
  }

  const addItem = () =>
    router.push({
      pathname: '/items/new',
      params: {
        wardrobeId: data.wardrobeId,
        // Pre-filled like the website's: the next free item-NNN, so saving
        // doesn't wait on typing a name.
        defaultName: nextSequentialName(
          'item',
          data.items.map((item) => item.name)
        ),
      },
    })

  return (
    <View className="flex-1">
      <FlatList
        data={data.items}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperClassName="gap-3"
        // Bottom padding keeps the last row clear of the Add button.
        contentContainerClassName="grow gap-3 p-4 pb-28"
        renderItem={({ item }) => <ItemCard item={item} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colours.primary} />}
        ListEmptyComponent={
          <Message
            title="Your wardrobe is empty"
            body="Add your first item with a photo of it — take one now or choose one from your phone."
          />
        }
      />
      <View className="absolute inset-x-4 bottom-6">
        <Pressable
          onPress={addItem}
          accessibilityRole="button"
          className="min-h-12 items-center justify-center rounded-full bg-primary px-6 shadow-md active:opacity-80"
        >
          <Text className="font-sans-semibold text-base text-primary-foreground">Add item</Text>
        </Pressable>
      </View>
    </View>
  )
}
