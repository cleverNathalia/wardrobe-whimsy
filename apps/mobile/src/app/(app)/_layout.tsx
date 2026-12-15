import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/tabs'
import { colours } from '@/lib/theme'

/** Wardrobe, Outfits, Looks, Trips and Dashboard, each a stack of its own so a tab keeps its place. */
export default function AppLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colours.primary,
        tabBarInactiveTintColor: colours.mutedForeground,
        tabBarStyle: { backgroundColor: colours.background, borderTopColor: colours.muted },
        tabBarLabelStyle: { fontFamily: 'Figtree_500Medium', fontSize: 12 },
        sceneStyle: { backgroundColor: colours.background },
      }}
    >
      <Tabs.Screen
        name="(wardrobe)"
        options={{
          title: 'Wardrobe',
          tabBarIcon: ({ color, size }) => <Ionicons name="shirt-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="outfits"
        options={{
          title: 'Outfits',
          tabBarIcon: ({ color, size }) => <Ionicons name="layers-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="looks"
        options={{
          title: 'Looks',
          tabBarIcon: ({ color, size }) => <Ionicons name="camera-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="trips"
        options={{
          title: 'Trips',
          tabBarIcon: ({ color, size }) => <Ionicons name="airplane-outline" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart-outline" color={String(color)} size={size} />,
        }}
      />
    </Tabs>
  )
}
