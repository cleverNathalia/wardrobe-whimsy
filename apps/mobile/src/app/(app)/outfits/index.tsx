import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { router } from 'expo-router'
import { nextSequentialName } from '@wardrobe-whimsy/api-client'
import { Message } from '@/components/message'
import { OutfitCard } from '@/components/outfit-card'
import { colours } from '@/lib/theme'
import { useOutfits } from '@/lib/use-outfits'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'

export default function OutfitsScreen() {
  const { data, error, loading, refreshing, refresh } = useOutfits()
  useRefreshOnReturn(refresh)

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

  const newOutfit = () =>
    router.push({
      pathname: '/outfits/new',
      params: {
        // Pre-filled like the website's: the next free outfit-NNN.
        defaultName: nextSequentialName(
          'outfit',
          data.outfits.map((outfit) => outfit.name)
        ),
      },
    })

  return (
    <View className="flex-1">
      <FlatList
        data={data.outfits}
        keyExtractor={(outfit) => outfit.id}
        numColumns={2}
        columnWrapperClassName="gap-3"
        // Bottom padding keeps the last row clear of the New outfit button.
        contentContainerClassName="grow gap-3 p-4 pb-28"
        renderItem={({ item }) => <OutfitCard outfit={item} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colours.primary} />}
        ListEmptyComponent={
          <Message title="No outfits yet" body="Put one together from the items in your wardrobe." />
        }
      />
      <View className="absolute inset-x-4 bottom-6">
        <Pressable
          onPress={newOutfit}
          accessibilityRole="button"
          className="min-h-12 items-center justify-center rounded-full bg-primary px-6 shadow-md active:opacity-80"
        >
          <Text className="font-sans-semibold text-base text-primary-foreground">New outfit</Text>
        </Pressable>
      </View>
    </View>
  )
}
