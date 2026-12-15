import { ActivityIndicator, View } from 'react-native'
import { router } from 'expo-router'
import { Message } from '@/components/message'
import { TripForm } from '@/components/trip-form'
import { colours } from '@/lib/theme'
import { useOutfits } from '@/lib/use-outfits'
import { useSaveTrip } from '@/lib/use-trips'

export default function NewTripScreen() {
  const { data, error, loading, refresh } = useOutfits()
  const saveTrip = useSaveTrip()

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

  return (
    <TripForm
      outfits={data.outfits}
      submitLabel="Create trip"
      onSubmit={async (details) => {
        const trip = await saveTrip(data.wardrobeId, null, details)
        // Straight on to the new trip, as the website does.
        router.replace({ pathname: '/trips/[id]', params: { id: trip.id } })
      }}
    />
  )
}
