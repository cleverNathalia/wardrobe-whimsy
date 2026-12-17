import { useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from 'react-native'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { formatTripDates, nextSequentialName, possibleCombinations } from '@wardrobe-whimsy/api-client'
import { Collage } from '@/components/collage'
import { ItemPickerSheet } from '@/components/item-picker-sheet'
import { Message } from '@/components/message'
import { PackingList } from '@/components/packing-list'
import { StatusBadge } from '@/components/trip-card'
import { TripSuggestions } from '@/components/trip-suggestions'
import { useApi } from '@/lib/api'
import { colours } from '@/lib/theme'
import { useCreateOutfit } from '@/lib/use-outfits'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'
import { useDeleteTrip, useSetTripItem, useTrip, useTripSuggestions } from '@/lib/use-trips'
import { useWardrobe } from '@/lib/use-wardrobe'
import type { OutfitWithItems } from '@wardrobe-whimsy/api-client'

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, error, loading, refresh } = useTrip(id)
  const wardrobe = useWardrobe()
  const api = useApi()
  const setTripItem = useSetTripItem()
  const getSuggestions = useTripSuggestions()
  const createOutfit = useCreateOutfit()
  const deleteTrip = useDeleteTrip()
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(false)
  useRefreshOnReturn(refresh)

  // The same object between renders, or <Stack.Screen> re-renders forever.
  const title = data?.trip.name ?? ''
  const headerOptions = useMemo(
    () => ({
      title,
      headerRight: () => (
        <Pressable
          onPress={() => router.push({ pathname: '/trips/[id]/edit', params: { id } })}
          accessibilityRole="button"
          hitSlop={12}
        >
          <Text className="font-sans-medium text-sm text-primary">Edit</Text>
        </Pressable>
      ),
    }),
    [id, title]
  )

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
        title="Couldn't load this trip"
        body={error?.message ?? 'Something went wrong.'}
        action={{ label: 'Try again', onPress: () => void refresh() }}
      />
    )
  }

  const { trip, wardrobeId } = data
  const list = trip.packingList
  const dates = formatTripDates(trip.startDate, trip.endDate)
  const outfitNames = Object.fromEntries(trip.outfits.map((outfit) => [outfit.id, outfit.name]))
  const onList = new Set(list.groups.flatMap((group) => group.items.map((item) => item.id)))
  const possibleCount = possibleCombinations(list.baseCounts)
  const showWorn = trip.status !== 'upcoming'
  const worn = new Set(trip.wornOutfitIds)

  const saveItem = async (itemId: string, change: { packed?: boolean; isLoose?: boolean }) => {
    await setTripItem(wardrobeId, trip.id, itemId, change)
    await refresh()
  }

  const addLoose = async (itemId: string) => {
    setAdding(false)
    try {
      await saveItem(itemId, { isLoose: true })
    } catch (err) {
      Alert.alert("Couldn't add this item", err instanceof Error ? err.message : 'Please try again.')
    }
  }

  const remove = async () => {
    setDeleting(true)
    try {
      await deleteTrip(wardrobeId, trip.id)
      router.back()
    } catch (err) {
      setDeleting(false)
      Alert.alert("Couldn't delete this trip", err instanceof Error ? err.message : 'Something went wrong.')
    }
  }

  const confirmDelete = () =>
    Alert.alert('Delete this trip?', `"${trip.name}" will be deleted. Its outfits and items are kept.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove() },
    ])

  return (
    <ScrollView contentContainerClassName="pb-10">
      <Stack.Screen options={headerOptions} />

      <View className="gap-1.5 px-4 pt-4">
        <View className="flex-row items-center gap-2">
          <Text className="flex-shrink font-serif text-3xl text-foreground">{trip.name}</Text>
          <StatusBadge status={trip.status} />
        </View>
        <Text className="font-sans text-sm text-muted-foreground">
          {dates
            ? `${dates} · ${trip.days} day${trip.days === 1 ? '' : 's'} · ${trip.outfits.length} outfit${trip.outfits.length === 1 ? '' : 's'} planned`
            : 'No dates yet'}
        </Text>
        {trip.notes && <Text className="mt-1 font-sans text-sm text-foreground">{trip.notes}</Text>}
      </View>

      {trip.recap && (
        <View className="mx-4 mt-5 gap-2 rounded-xl border border-border bg-card p-4">
          <Text accessibilityRole="header" className="font-serif text-xl text-foreground">How it went</Text>
          <Text className="font-sans text-sm text-foreground">
            Wore {trip.recap.wornOutfitCount} of {trip.recap.outfitCount} outfit
            {trip.recap.outfitCount === 1 ? '' : 's'}.
          </Text>
          {trip.recap.unwornItems.length > 0 ? (
            <Text className="font-sans text-sm text-muted-foreground">
              Packed but never worn: {trip.recap.unwornItems.map((item) => item.name).join(', ')}. Worth leaving at home
              next time?
            </Text>
          ) : (
            trip.recap.outfitCount > 0 && (
              <Text className="font-sans text-sm text-muted-foreground">Everything you packed got worn.</Text>
            )
          )}
          <Text className="font-sans text-xs text-muted-foreground">
            Counted from &ldquo;Wore it&rdquo; logs and looks dated within the trip. Items added on their own
            aren&apos;t tracked.
          </Text>
        </View>
      )}

      <View className="mx-4 mt-6 gap-3">
        <Text accessibilityRole="header" className="font-serif text-xl text-foreground">
          Outfits <Text className="font-sans text-base text-muted-foreground">({trip.outfits.length})</Text>
        </Text>
        <View className="flex-row gap-2">
          <SmallButton
            label="Choose outfits"
            onPress={() => router.push({ pathname: '/trips/[id]/edit', params: { id: trip.id } })}
          />
          <SmallButton
            label="New outfit"
            onPress={() => router.push({ pathname: '/trips/[id]/new-outfit', params: { id: trip.id } })}
            primary
          />
        </View>
        {trip.outfits.length === 0 ? (
          <Text className="font-sans text-sm text-muted-foreground">
            No outfits yet. Choose some you&apos;ve already made, or make a new one for this trip.
          </Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {trip.outfits.map((outfit) => (
              <OutfitTile key={outfit.id} outfit={outfit} worn={showWorn ? worn.has(outfit.id) : undefined} />
            ))}
          </View>
        )}
      </View>

      {/* Nothing to mix once the trip is over, or with nothing to build an outfit from. */}
      {trip.status !== 'past' && possibleCount > 0 && (
        <TripSuggestions
          possibleCount={possibleCount}
          plannedCount={trip.outfits.length}
          onSuggest={() => getSuggestions(wardrobeId, trip.id)}
          onAdd={async (suggestion) => {
            // Named like any new outfit: the next free outfit-NNN.
            const outfits = await api<OutfitWithItems[]>(`/api/outfits?wardrobeId=${wardrobeId}`)
            await createOutfit(
              wardrobeId,
              {
                name: nextSequentialName(
                  'outfit',
                  outfits.map((outfit) => outfit.name)
                ),
                itemIds: suggestion.items.map((item) => item.id),
              },
              trip.id
            )
            await refresh()
          }}
        />
      )}

      <View className="mx-4 mt-6 gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <Text accessibilityRole="header" className="font-serif text-xl text-foreground">Packing list</Text>
          <SmallButton label="Add an item" onPress={() => setAdding(true)} />
        </View>
        <PackingList list={list} outfitNames={outfitNames} onSave={saveItem} />
      </View>

      <Pressable
        onPress={confirmDelete}
        disabled={deleting}
        accessibilityRole="button"
        className="mx-4 mt-8 min-h-12 flex-row items-center justify-center gap-2 rounded-lg border border-destructive px-4 active:opacity-80"
      >
        {deleting && <ActivityIndicator color={colours.destructive} />}
        <Text className="font-sans-semibold text-base text-destructive">{deleting ? 'Deleting…' : 'Delete trip'}</Text>
      </Pressable>

      <ItemPickerSheet
        visible={adding}
        title="Add an item"
        items={(wardrobe.data?.items ?? []).filter((item) => !onList.has(item.id))}
        emptyText={wardrobe.loading ? 'Loading your wardrobe…' : 'Everything in your wardrobe is already on the list.'}
        onClose={() => setAdding(false)}
        onPick={(item) => void addLoose(item.id)}
      />
    </ScrollView>
  )
}

function SmallButton({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className={`min-h-11 items-center justify-center rounded-lg px-3 active:opacity-80 ${
        primary ? 'bg-primary' : 'border border-border bg-card'
      }`}
    >
      <Text className={`font-sans-medium text-sm ${primary ? 'text-primary-foreground' : 'text-foreground'}`}>
        {label}
      </Text>
    </Pressable>
  )
}

/** A trip outfit, marked worn or not once the trip has started. */
function OutfitTile({ outfit, worn }: { outfit: OutfitWithItems; worn: boolean | undefined }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/outfits/[id]', params: { id: outfit.id } })}
      accessibilityRole="button"
      // The worn status is part of the label: a label replaces the text inside.
      accessibilityLabel={worn === undefined ? outfit.name : `${outfit.name}, ${worn ? 'worn' : 'not worn yet'}`}
      style={{ width: '31%' }}
      className="overflow-hidden rounded-lg border border-border bg-card active:opacity-80"
    >
      <View className="overflow-hidden bg-muted">
        <Collage items={outfit.items} />
      </View>
      <Text numberOfLines={1} className="px-1.5 pt-1 font-sans-medium text-xs text-foreground">
        {outfit.name}
      </Text>
      {worn !== undefined ? (
        <Text className={`px-1.5 pb-1 font-sans text-xs ${worn ? 'text-primary' : 'text-muted-foreground'}`}>
          {worn ? '✓ Worn' : 'Not worn yet'}
        </Text>
      ) : (
        <View className="pb-1" />
      )}
    </Pressable>
  )
}
