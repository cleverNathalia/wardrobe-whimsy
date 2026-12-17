import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import { router } from 'expo-router'
import { TRIP_STATUS_LABELS, formatTripDates } from '@wardrobe-whimsy/api-client'
import { colours } from '@/lib/theme'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'
import { useSetOutfitTrips, useTrips } from '@/lib/use-trips'

/**
 * The outfit's side of the trip link: tick the trips it's packed for,
 * without opening each trip. Saved on every tap.
 */
export function OutfitTripsSection({ wardrobeId, outfitId }: { wardrobeId: string; outfitId: string }) {
  const { data, error, loading, refresh } = useTrips(wardrobeId)
  const setOutfitTrips = useSetOutfitTrips()
  const [saving, setSaving] = useState<string | null>(null)
  useRefreshOnReturn(refresh)

  if (loading) return null

  const trips = data?.trips ?? []
  const linked = trips.filter((trip) => trip.outfitIds.includes(outfitId)).map((trip) => trip.id)

  const toggle = async (tripId: string) => {
    const next = linked.includes(tripId) ? linked.filter((id) => id !== tripId) : [...linked, tripId]
    setSaving(tripId)
    try {
      await setOutfitTrips(wardrobeId, outfitId, next)
      await refresh()
    } catch (err) {
      Alert.alert("Couldn't update trips", err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setSaving(null)
    }
  }

  return (
    <View className="mx-4 mt-4 gap-3 rounded-xl border border-border bg-card p-4">
      <View className="gap-0.5">
        <Text accessibilityRole="header" className="font-serif text-xl text-foreground">Trips</Text>
        <Text className="font-sans text-sm text-muted-foreground">
          {trips.length === 0 ? 'No trips yet.' : 'Tick the trips this outfit is packed for.'}
        </Text>
      </View>

      {error && <Text accessibilityRole="alert" className="font-sans text-sm text-destructive">Couldn&apos;t load your trips: {error.message}</Text>}

      {trips.map((trip) => {
        const checked = linked.includes(trip.id)
        const dates = formatTripDates(trip.startDate, trip.endDate)
        return (
          <Pressable
            key={trip.id}
            onPress={() => void toggle(trip.id)}
            disabled={saving !== null}
            accessibilityRole="checkbox"
            accessibilityState={{ checked, busy: saving === trip.id }}
            className={`flex-row items-center gap-3 py-1 active:opacity-70 ${saving === trip.id ? 'opacity-50' : ''}`}
          >
            <View
              className={`h-6 w-6 items-center justify-center rounded-md border-2 ${
                checked ? 'border-primary bg-primary' : 'border-border'
              }`}
            >
              {checked && <Text className="font-sans-semibold text-xs text-primary-foreground">✓</Text>}
            </View>
            <View className="flex-1">
              <Text className="font-sans-medium text-sm text-foreground">{trip.name}</Text>
              <Text className="font-sans text-xs text-muted-foreground">
                {[TRIP_STATUS_LABELS[trip.status], dates].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </Pressable>
        )
      })}

      <Pressable onPress={() => router.push('/trips/new')} accessibilityRole="button" className="min-h-11 justify-center self-start">
        <Text className="font-sans-medium text-sm" style={{ color: colours.primary }}>
          New trip →
        </Text>
      </Pressable>
    </View>
  )
}
