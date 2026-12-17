import { useState } from 'react'
import { Alert, Pressable, Text, View } from 'react-native'
import {
  packingHeadline,
  type PackingList as PackingListData,
  type PackingListGroup,
  type PackingListItem,
} from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'

interface PackingListProps {
  list: PackingListData
  outfitNames: Record<string, string>
  /** Saves a change; throw to undo it. */
  onSave: (itemId: string, change: { packed?: boolean; isLoose?: boolean }) => Promise<void>
}

/**
 * The trip's packing list, grouped as on the website, with ticks. A tick shows
 * straight away and is undone if it fails to save; the parent reloads the list
 * once it has.
 */
export function PackingList({ list, outfitNames, onSave }: PackingListProps) {
  // Ticks the server hasn't confirmed yet.
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const isPacked = (item: PackingListItem) => pending[item.id] ?? item.packed
  const packedCount = list.groups.flatMap((group) => group.items).filter(isPacked).length

  const togglePacked = async (item: PackingListItem) => {
    const packed = !isPacked(item)
    setPending((current) => ({ ...current, [item.id]: packed }))
    try {
      await onSave(item.id, { packed })
    } catch {
      Alert.alert(`Couldn't save "${item.name}"`, 'Please try again.')
    } finally {
      setPending(({ [item.id]: _, ...rest }) => rest)
    }
  }

  const removeLoose = async (item: PackingListItem) => {
    try {
      await onSave(item.id, { isLoose: false })
    } catch {
      Alert.alert(`Couldn't remove "${item.name}"`, 'Please try again.')
    }
  }

  if (list.itemCount === 0) {
    return (
      <Text className="rounded-xl border border-dashed border-border p-5 text-center font-sans text-sm text-muted-foreground">
        Nothing to pack yet. Add outfits to this trip, or add items on their own.
      </Text>
    )
  }

  return (
    <View className="gap-5">
      <View className="gap-2 rounded-xl border border-border bg-card p-4">
        <Text className="font-sans-medium text-sm text-foreground">
          {packingHeadline(list.baseCounts, list.outfitCount)}
        </Text>
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden className="h-2 overflow-hidden rounded-full bg-muted">
          <View className="h-full rounded-full bg-primary" style={{ width: `${(packedCount / list.itemCount) * 100}%` }} />
        </View>
        <Text className="font-sans text-xs text-muted-foreground">
          Packed {packedCount} of {list.itemCount}
        </Text>
      </View>

      {list.groups.map((group) => (
        <PackingGroupSection
          key={group.group}
          group={group}
          outfitNames={outfitNames}
          isPacked={isPacked}
          onTogglePacked={(item) => void togglePacked(item)}
          onRemoveLoose={(item) => void removeLoose(item)}
        />
      ))}
    </View>
  )
}

interface PackingGroupSectionProps {
  group: PackingListGroup
  outfitNames: Record<string, string>
  isPacked: (item: PackingListItem) => boolean
  onTogglePacked: (item: PackingListItem) => void
  onRemoveLoose: (item: PackingListItem) => void
}

function PackingGroupSection({ group, outfitNames, isPacked, onTogglePacked, onRemoveLoose }: PackingGroupSectionProps) {
  const count = group.items.length
  const over = group.overflowItemIds.length > 0
  const byId = new Map(group.items.map((item) => [item.id, item]))

  return (
    <View className="gap-2">
      <View className="flex-row items-baseline justify-between gap-3">
        <Text accessibilityRole="header" className="font-serif text-lg text-foreground">{group.label}</Text>
        <Text className={`font-sans text-sm ${over ? 'font-sans-medium text-destructive' : 'text-muted-foreground'}`}>
          {group.limit === null ? count : `${count} / ${group.limit}`}
        </Text>
      </View>

      {over && (
        <Text className="rounded-lg border border-destructive px-3 py-2 font-sans text-sm text-destructive">
          Over by {group.overflowItemIds.length}:{' '}
          {group.overflowItemIds
            .map((id) => {
              const item = byId.get(id)
              if (!item) return null
              const from = item.outfitIds[0]
                ? `from ${outfitNames[item.outfitIds[0]] ?? 'an outfit'}`
                : 'added on its own'
              return `${item.name} (${from})`
            })
            .filter(Boolean)
            .join(', ')}
        </Text>
      )}

      <View className="overflow-hidden rounded-xl border border-border bg-card">
        {group.items.map((item, index) => {
          const packed = isPacked(item)
          return (
            <View
              key={item.id}
              className={`flex-row items-center gap-3 px-3 py-2 ${index > 0 ? 'border-t border-border' : ''}`}
            >
              <Pressable
                onPress={() => onTogglePacked(item)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: packed }}
                // Everything about the item in one place, so a screen reader doesn't
                // read the name, the details and the badge again as separate stops.
                accessibilityLabel={`${item.name}, ${describe(item)}${item.weakLink && !item.loose ? ', only one outfit uses it' : ''}`}
                hitSlop={8}
                className="h-11 w-11 items-center justify-center"
              >
                <View
                  className={`h-6 w-6 items-center justify-center rounded-md border-2 ${
                    packed ? 'border-primary bg-primary' : 'border-input'
                  }`}
                >
                  {packed && <Text className="font-sans-semibold text-xs text-primary-foreground">✓</Text>}
                </View>
              </Pressable>
              <View className="h-12 w-12 overflow-hidden rounded-md bg-muted">
                <AuthedImage size="small" path={item.imageUrl} contentFit="cover" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
              </View>
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden className="flex-1">
                <Text
                  numberOfLines={1}
                  className={`font-sans-medium text-sm ${packed ? 'text-muted-foreground line-through' : 'text-foreground'}`}
                >
                  {item.name}
                </Text>
                <Text className="font-sans text-xs text-muted-foreground">{describe(item)}</Text>
              </View>
              {item.weakLink && !item.loose && (
                <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden className="rounded-full bg-muted px-2 py-0.5">
                  <Text className="font-sans text-xs text-muted-foreground">1 outfit only</Text>
                </View>
              )}
              {item.loose && (
                <Pressable
                  onPress={() => onRemoveLoose(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Take ${item.name} off the list`}
                  className="min-h-11 min-w-11 items-center justify-center"
                >
                  <Text className="font-sans-medium text-lg text-muted-foreground">×</Text>
                </Pressable>
              )}
            </View>
          )
        })}
      </View>
    </View>
  )
}

function describe(item: PackingListItem): string {
  const n = item.outfitIds.length
  if (item.orphanedPacked) return 'Packed, but no longer in any outfit'
  if (n === 0) return 'Not in any outfit yet'
  const inOutfits = `In ${n} outfit${n === 1 ? '' : 's'}`
  return item.loose ? `${inOutfits} · also added on its own` : inOutfits
}
