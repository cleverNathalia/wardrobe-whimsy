import { Pressable, Text, View } from 'react-native'
import { router, Stack } from 'expo-router'
import { AccountButton } from '@/components/account-button'
import { stackScreenOptions } from '@/lib/navigation'

// Opening a page here from another tab still puts this tab's list underneath it.
export const unstable_settings = { initialRouteName: 'index' }

/** Outfits, plus the colour combos they're grouped into (too few for a tab of their own). */
export default function OutfitsLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen
        name="index"
        options={{
          title: 'Your outfits',
          headerRight: () => (
            <View className="flex-row items-center gap-4">
              <Pressable onPress={() => router.push('/outfits/combos')} accessibilityRole="button" hitSlop={12}>
                <Text className="font-sans-medium text-sm text-primary">Colour combos</Text>
              </Pressable>
              <AccountButton />
            </View>
          ),
        }}
      />
      <Stack.Screen name="new" options={{ title: 'New outfit' }} />
      <Stack.Screen name="[id]/index" options={{ title: '' }} />
      <Stack.Screen name="[id]/edit" options={{ title: 'Edit outfit' }} />
      <Stack.Screen name="[id]/new-look" options={{ title: 'Add a look' }} />
      {/* No swipe-back here: a drag from the left edge would leave instead of moving an item. */}
      <Stack.Screen name="[id]/collage" options={{ title: 'Arrange collage', gestureEnabled: false }} />
      <Stack.Screen name="combos/index" options={{ title: 'Colour combos' }} />
      <Stack.Screen name="combos/new" options={{ title: 'New combo' }} />
      <Stack.Screen name="combos/[id]" options={{ title: '' }} />
    </Stack>
  )
}
