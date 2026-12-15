import { Stack } from 'expo-router'
import { AccountButton } from '@/components/account-button'
import { stackScreenOptions } from '@/lib/navigation'

// Opening a look from another tab still puts the looks list underneath it.
export const unstable_settings = { initialRouteName: 'index' }

export default function LooksLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Your looks', headerRight: () => <AccountButton /> }} />
      <Stack.Screen name="new" options={{ title: 'Add a look' }} />
      <Stack.Screen name="[id]/index" options={{ title: '' }} />
      <Stack.Screen name="[id]/edit" options={{ title: 'Edit look' }} />
    </Stack>
  )
}
