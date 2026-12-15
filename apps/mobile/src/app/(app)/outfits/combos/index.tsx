import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { router } from 'expo-router'
import { ComboCard } from '@/components/combo-card'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useColourCombos } from '@/lib/use-colour-combos'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'

export default function CombosScreen() {
  const { data, error, loading, refreshing, refresh } = useColourCombos()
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
        title="Couldn't load your colour combos"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  return (
    <View className="flex-1">
      <FlatList
        data={data.combos}
        keyExtractor={(combo) => combo.id}
        numColumns={2}
        columnWrapperClassName="gap-3"
        // Bottom padding keeps the last row clear of the New combo button.
        contentContainerClassName="grow gap-3 p-4 pb-28"
        renderItem={({ item }) => <ComboCard combo={item} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colours.primary} />}
        ListEmptyComponent={
          <Message
            title="No colour combos yet"
            body="Save colours that work together (green, yellow and purple, say) and link the outfits that wear them."
          />
        }
      />
      <View className="absolute inset-x-4 bottom-6">
        <Pressable
          onPress={() => router.push('/outfits/combos/new')}
          accessibilityRole="button"
          className="min-h-12 items-center justify-center rounded-full bg-primary px-6 shadow-md active:opacity-80"
        >
          <Text className="font-sans-semibold text-base text-primary-foreground">New combo</Text>
        </Pressable>
      </View>
    </View>
  )
}
