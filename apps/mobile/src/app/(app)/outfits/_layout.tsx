import { Stack } from 'expo-router'
import { stackScreenOptions } from '@/lib/navigation'

export default function OutfitsLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Your outfits' }} />
      <Stack.Screen name="new" options={{ title: 'New outfit' }} />
      <Stack.Screen name="[id]/index" options={{ title: '' }} />
      <Stack.Screen name="[id]/edit" options={{ title: 'Edit outfit' }} />
    </Stack>
  )
}
