import { Pressable, Text } from 'react-native'
import { useAuth } from '@clerk/expo'
import { Stack } from 'expo-router'
import { stackScreenOptions } from '@/lib/navigation'

// Opening a page here from another tab still puts this tab's list underneath it.
export const unstable_settings = { initialRouteName: 'index' }

export default function WardrobeLayout() {
  const { signOut } = useAuth()

  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Your wardrobe',
          headerRight: () => (
            <Pressable onPress={() => signOut()} accessibilityRole="button" hitSlop={12}>
              <Text className="font-sans-medium text-sm text-muted-foreground">Sign out</Text>
            </Pressable>
          ),
        }}
      />
      <Stack.Screen name="items/new" options={{ title: 'Add item' }} />
      <Stack.Screen name="items/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="items/[id]/edit" options={{ title: 'Edit item' }} />
    </Stack>
  )
}
