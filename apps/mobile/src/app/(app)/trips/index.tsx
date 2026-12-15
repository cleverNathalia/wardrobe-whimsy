import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native'
import { router } from 'expo-router'
import { Message } from '@/components/message'
import { TripCard } from '@/components/trip-card'
import { colours } from '@/lib/theme'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'
import { useTrips } from '@/lib/use-trips'

export default function TripsScreen() {
  const { data, error, loading, refreshing, refresh } = useTrips()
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
        title="Couldn't load your trips"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  return (
    <View className="flex-1">
      <FlatList
        data={data.trips}
        keyExtractor={(trip) => trip.id}
        // Bottom padding keeps the last trip clear of the New trip button.
        contentContainerClassName="grow gap-3 p-4 pb-28"
        renderItem={({ item }) => <TripCard trip={item} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colours.primary} />}
        ListEmptyComponent={
          <Message title="No trips yet" body="Plan what to pack: pick outfits for a trip and tick things off as you go." />
        }
      />
      <View className="absolute inset-x-4 bottom-6">
        <Pressable
          onPress={() => router.push('/trips/new')}
          accessibilityRole="button"
          className="min-h-12 items-center justify-center rounded-full bg-primary px-6 shadow-md active:opacity-80"
        >
          <Text className="font-sans-semibold text-base text-primary-foreground">New trip</Text>
        </Pressable>
      </View>
    </View>
  )
}
