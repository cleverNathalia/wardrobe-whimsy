import { Pressable, Text, View } from 'react-native'
import { Link } from 'expo-router'
import { TRIP_STATUS_LABELS, formatTripDates, type Trip } from '@wardrobe-whimsy/api-client'

export function TripCard({ trip }: { trip: Trip }) {
  const dates = formatTripDates(trip.startDate, trip.endDate)
  const { itemCount, packedCount, outfitCount } = trip.packingList

  return (
    <Link href={{ pathname: '/trips/[id]', params: { id: trip.id } }} asChild>
      <Pressable className="gap-2 rounded-xl border border-border bg-card p-4 active:opacity-80">
        <View className="flex-row items-start justify-between gap-3">
          <Text numberOfLines={1} className="flex-1 font-serif text-xl text-foreground">
            {trip.name}
          </Text>
          <StatusBadge status={trip.status} />
        </View>
        <Text className="font-sans text-sm text-muted-foreground">
          {[dates ?? 'No dates yet', `${outfitCount} ${outfitCount === 1 ? 'outfit' : 'outfits'}`].join(' · ')}
        </Text>
        {itemCount > 0 && (
          <View className="gap-1">
            {/* Hidden from screen readers: the text below says the same in words. */}
            <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden className="h-1.5 overflow-hidden rounded-full bg-muted">
              <View className="h-full rounded-full bg-primary" style={{ width: `${(packedCount / itemCount) * 100}%` }} />
            </View>
            <Text className="font-sans text-xs text-muted-foreground">
              Packed {packedCount} of {itemCount}
            </Text>
          </View>
        )}
      </Pressable>
    </Link>
  )
}

export function StatusBadge({ status }: { status: Trip['status'] }) {
  const now = status === 'now'
  return (
    <View className={`rounded-full px-2.5 py-0.5 ${now ? 'bg-primary' : 'bg-muted'}`}>
      <Text className={`font-sans-medium text-xs ${now ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
        {TRIP_STATUS_LABELS[status]}
      </Text>
    </View>
  )
}
