import { Stack } from 'expo-router'
import { AccountButton } from '@/components/account-button'
import { stackScreenOptions } from '@/lib/navigation'

// Opening a page here from another tab still puts this tab's list underneath it.
export const unstable_settings = { initialRouteName: 'index' }

export default function WardrobeLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Your wardrobe',
          headerRight: () => <AccountButton />,
        }}
      />
      <Stack.Screen name="items/new" options={{ title: 'Add item' }} />
      <Stack.Screen name="items/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="items/[id]/edit" options={{ title: 'Edit item' }} />
    </Stack>
  )
}
