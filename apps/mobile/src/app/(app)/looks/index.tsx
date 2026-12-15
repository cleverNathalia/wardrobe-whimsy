import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { router } from 'expo-router'
import { LookCard } from '@/components/look-card'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useLooks } from '@/lib/use-looks'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'

export default function LooksScreen() {
  const { data, error, loading, refreshing, refresh } = useLooks()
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
        title="Couldn't load your looks"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  return (
    <View className="flex-1">
      <FlatList
        data={data.looks}
        keyExtractor={(look) => look.id}
        numColumns={2}
        columnWrapperClassName="gap-3"
        // Bottom padding keeps the last row clear of the Add a look button.
        contentContainerClassName="grow gap-3 p-4 pb-28"
        renderItem={({ item }) => <LookCard look={item} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colours.primary} />}
        ListEmptyComponent={<Message title="No looks yet" body="Add a photo of yourself wearing something you loved." />}
      />
      <View className="absolute inset-x-4 bottom-6">
        <Pressable
          onPress={() => router.push('/looks/new')}
          accessibilityRole="button"
          className="min-h-12 items-center justify-center rounded-full bg-primary px-6 shadow-md active:opacity-80"
        >
          <Text className="font-sans-semibold text-base text-primary-foreground">Add a look</Text>
        </Pressable>
      </View>
    </View>
  )
}
