import { ActivityIndicator, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { toDateInput } from '@wardrobe-whimsy/api-client'
import { Message } from '@/components/message'
import { TripForm } from '@/components/trip-form'
import { colours } from '@/lib/theme'
import { useAllOutfits, useSaveTrip, useTrip } from '@/lib/use-trips'

export default function EditTripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const trip = useTrip(id)
  const outfits = useAllOutfits(trip.data?.wardrobeId)
  const saveTrip = useSaveTrip()

  if (trip.loading || (trip.data && outfits.loading)) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={colours.primary} />
      </View>
    )
  }

  if (!trip.data || !outfits.data) {
    return (
      <Message
        title="Couldn't load this trip"
        body={(trip.error ?? outfits.error)?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void Promise.all([trip.refresh(), outfits.refresh()]) }}
      />
    )
  }

  const { trip: current, wardrobeId } = trip.data

  return (
    <TripForm
      outfits={outfits.data}
      initial={{
        name: current.name,
        notes: current.notes ?? '',
        startDate: toDateInput(current.startDate) || null,
        endDate: toDateInput(current.endDate) || null,
        limits: current.limits,
        outfitIds: current.outfitIds,
      }}
      submitLabel="Save changes"
      onSubmit={async (details) => {
        await saveTrip(wardrobeId, current.id, details)
        router.back()
      }}
    />
  )
}
