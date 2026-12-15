import { Stack } from 'expo-router'
import { AccountButton } from '@/components/account-button'
import { stackScreenOptions } from '@/lib/navigation'

export default function DashboardLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Dashboard', headerRight: () => <AccountButton /> }} />
    </Stack>
  )
}
