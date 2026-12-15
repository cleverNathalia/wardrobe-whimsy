import { Stack } from 'expo-router'
import { stackScreenOptions } from '@/lib/navigation'

// Opening a page here from another tab still puts this tab's list underneath it.
export const unstable_settings = { initialRouteName: 'index' }

export default function OutfitsLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Your outfits' }} />
      <Stack.Screen name="new" options={{ title: 'New outfit' }} />
      <Stack.Screen name="[id]/index" options={{ title: '' }} />
      <Stack.Screen name="[id]/edit" options={{ title: 'Edit outfit' }} />
      <Stack.Screen name="[id]/new-look" options={{ title: 'Add a look' }} />
    </Stack>
  )
}
