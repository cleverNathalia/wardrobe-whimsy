import { Stack } from 'expo-router'
import { stackScreenOptions } from '@/lib/navigation'

// Opening a trip from another tab still puts the trip list underneath it.
export const unstable_settings = { initialRouteName: 'index' }

export default function TripsLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Your trips' }} />
      <Stack.Screen name="new" options={{ title: 'New trip' }} />
      <Stack.Screen name="[id]/index" options={{ title: '' }} />
      <Stack.Screen name="[id]/edit" options={{ title: 'Edit trip' }} />
      <Stack.Screen name="[id]/new-outfit" options={{ title: 'New outfit' }} />
    </Stack>
  )
}
