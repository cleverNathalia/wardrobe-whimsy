import type { ReactNode } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { router } from 'expo-router'
import { formatWearDay } from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'
import { Message } from '@/components/message'
import { colours } from '@/lib/theme'
import { useDashboard } from '@/lib/use-dashboard'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'

const openOutfit = (id: string) => router.push({ pathname: '/outfits/[id]', params: { id } })
const openItem = (id: string) => router.push({ pathname: '/items/[id]', params: { id } })

/** The wardrobe at a glance, as on the website: totals, what's worn most, what's been forgotten. */
export default function DashboardScreen() {
  const { data, error, loading, refreshing, refresh } = useDashboard()
  // Wears are logged on other tabs, so the figures are fetched again on return.
  useRefreshOnReturn(refresh)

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
        title="Couldn't load the dashboard"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  const { totals, recentlyWorn, mostWornOutfits, mostWornItems, notWornLately } = data

  return (
    <ScrollView
      contentContainerClassName="gap-4 p-4 pb-10"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colours.primary} />}
    >
      <View className="flex-row gap-3">
        <StatTile label="Items" value={totals.items} onPress={() => router.push('/')} />
        <StatTile label="Outfits" value={totals.outfits} onPress={() => router.push('/outfits')} />
        <StatTile label="Wears this month" value={totals.wearsThisMonth} hint={`${totals.wearsLastMonth} last month`} />
      </View>

      {recentlyWorn.length === 0 ? (
        <View className="rounded-xl border border-border bg-card py-10">
          <Message
            title="No wears logged yet"
            body="Open an outfit and tap Wore it, or link a look to an outfit. Your most-worn outfits and items will show up here."
            action={{ label: 'Go to outfits', onPress: () => router.push('/outfits') }}
          />
        </View>
      ) : (
        <>
          <Panel title="Recently worn">
            {recentlyWorn.map((wear) => (
              <Row key={`${wear.outfitId}-${wear.day}`} onPress={() => openOutfit(wear.outfitId)}>
                <RowText primary={wear.outfitName} secondary={formatWearDay(wear.day)} />
              </Row>
            ))}
          </Panel>

          <Panel title="Most-worn outfits">
            {mostWornOutfits.map((outfit) => (
              <Row key={outfit.outfitId} onPress={() => openOutfit(outfit.outfitId)}>
                <RowText primary={outfit.name} secondary={`Last worn ${formatWearDay(outfit.lastWorn)}`} />
                <Count value={outfit.count} />
              </Row>
            ))}
          </Panel>

          {mostWornItems.length > 0 && (
            <Panel title="Most-worn items" description="Counted through the outfits they're in.">
              {mostWornItems.map((item) => (
                <Row key={item.itemId} onPress={() => openItem(item.itemId)}>
                  <Thumb path={item.imageUrl} />
                  <RowText primary={item.name} secondary={`Last worn ${formatWearDay(item.lastWorn)}`} />
                  <Count value={item.count} />
                </Row>
              ))}
            </Panel>
          )}
        </>
      )}

      {notWornLately.total > 0 && (
        <Panel
          title="Not worn in 60+ days"
          description={
            notWornLately.total > notWornLately.items.length
              ? `${notWornLately.total} items, the longest-forgotten first.`
              : 'The longest-forgotten first.'
          }
        >
          {notWornLately.items.map((item) => (
            <Row key={item.itemId} onPress={() => openItem(item.itemId)}>
              <Thumb path={item.imageUrl} />
              <RowText
                primary={item.name}
                secondary={item.lastWorn ? `Last worn ${formatWearDay(item.lastWorn)}` : 'Never worn'}
              />
            </Row>
          ))}
        </Panel>
      )}
    </ScrollView>
  )
}

function StatTile({ label, value, hint, onPress }: { label: string; value: number; hint?: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      className="flex-1 rounded-xl border border-border bg-card p-3 active:opacity-80"
    >
      <Text numberOfLines={2} className="font-sans text-xs text-muted-foreground">
        {label}
      </Text>
      <Text className="mt-1 font-sans-semibold text-3xl text-foreground">{value.toLocaleString('en-GB')}</Text>
      {hint && <Text className="mt-0.5 font-sans text-xs text-muted-foreground">{hint}</Text>}
    </Pressable>
  )
}

function Panel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <View className="rounded-xl border border-border bg-card p-4">
      <Text accessibilityRole="header" className="font-serif text-xl text-foreground">{title}</Text>
      {description && <Text className="mt-0.5 font-sans text-xs text-muted-foreground">{description}</Text>}
      <View className="mt-2">{children}</View>
    </View>
  )
}

function Row({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="min-h-12 flex-row items-center gap-3 border-t border-border py-2 active:opacity-70"
    >
      {children}
    </Pressable>
  )
}

function RowText({ primary, secondary }: { primary: string; secondary: string }) {
  return (
    <View className="flex-1">
      <Text numberOfLines={1} className="font-sans-medium text-sm text-foreground">
        {primary}
      </Text>
      <Text numberOfLines={1} className="font-sans text-xs text-muted-foreground">
        {secondary}
      </Text>
    </View>
  )
}

function Count({ value }: { value: number }) {
  return (
    <Text accessibilityLabel={`worn ${value} times`} className="font-sans-semibold text-sm text-foreground">
      {value}×
    </Text>
  )
}

function Thumb({ path }: { path: string }) {
  return (
    <View className="h-10 w-10 overflow-hidden rounded-md bg-muted">
      <AuthedImage size="small" path={path} contentFit="contain" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
    </View>
  )
}
