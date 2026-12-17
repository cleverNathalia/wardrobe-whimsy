import { useState } from 'react'
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native'
import type { SuggestionResult } from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'

interface TripSuggestionsProps {
  /** Tops × bottoms + one-pieces on the list. */
  possibleCount: number
  plannedCount: number
  onSuggest: () => Promise<SuggestionResult[]>
  /** Saves a suggestion as an outfit on the trip. Throw to show the error. */
  onAdd: (suggestion: SuggestionResult) => Promise<void>
}

const keyOf = (suggestion: SuggestionResult) => suggestion.items.map((item) => item.id).join('|')

/** "Mix and match": new outfits from items already being packed, as on the website. */
export function TripSuggestions({ possibleCount, plannedCount, onSuggest, onAdd }: TripSuggestionsProps) {
  const [loading, setLoading] = useState(false)
  const [savingKey, setSavingKey] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<SuggestionResult[] | null>(null)

  const suggest = async () => {
    setLoading(true)
    try {
      setSuggestions(await onSuggest())
    } catch (err) {
      Alert.alert("Couldn't get suggestions", err instanceof Error ? err.message : 'Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const add = async (suggestion: SuggestionResult) => {
    const key = keyOf(suggestion)
    setSavingKey(key)
    try {
      await onAdd(suggestion)
      // Saved ones leave the list; the rest stay to pick from.
      setSuggestions((current) => current?.filter((other) => keyOf(other) !== key) ?? null)
    } catch (err) {
      Alert.alert("Couldn't save this outfit", err instanceof Error ? err.message : 'Please try again.')
    } finally {
      setSavingKey(null)
    }
  }

  return (
    <View className="mx-4 mt-6 gap-3 rounded-xl border border-border bg-card p-4">
      <View className="gap-1">
        <Text accessibilityRole="header" className="font-serif text-xl text-foreground">Mix and match</Text>
        <Text className="font-sans text-sm text-muted-foreground">
          {possibleCount > plannedCount
            ? `What you're packing could make up to ${possibleCount} outfits — ${plannedCount} are planned so far.`
            : 'New outfits from what you’re already packing, so you can bring less.'}
        </Text>
      </View>
      <Pressable
        onPress={() => void suggest()}
        disabled={loading}
        accessibilityRole="button"
        className="min-h-11 flex-row items-center justify-center gap-2 rounded-lg border border-border px-4 active:opacity-80"
      >
        {loading && <ActivityIndicator />}
        <Text className="font-sans-medium text-sm text-foreground">
          {suggestions ? 'Suggest again' : 'Suggest outfits'}
        </Text>
      </Pressable>

      {suggestions?.length === 0 && (
        <Text className="font-sans text-sm text-muted-foreground">
          No new combinations to suggest. Every top and bottom on the list is already paired up in an outfit, or there
          isn&apos;t a top and bottom (or a dress) to build one from.
        </Text>
      )}

      {suggestions?.map((suggestion) => {
        const key = keyOf(suggestion)
        return (
          <View key={key} className="gap-2 rounded-lg border border-border p-3">
            <View className="flex-row gap-2">
              {suggestion.items.map((item) => (
                <View key={item.id} className="flex-1 gap-1">
                  <View className="aspect-square overflow-hidden rounded-md bg-muted">
                    <AuthedImage size="small"
                      path={item.imageUrl}
                      contentFit="contain"
                      style={{ flex: 1 }}
                      accessibilityIgnoresInvertColors
                    />
                  </View>
                  <Text numberOfLines={1} className="font-sans text-xs text-foreground">
                    {item.name}
                  </Text>
                </View>
              ))}
            </View>
            <Text className="font-sans text-xs text-muted-foreground">{suggestion.reason}</Text>
            <Pressable
              onPress={() => void add(suggestion)}
              disabled={savingKey !== null}
              accessibilityRole="button"
              className="min-h-11 flex-row items-center justify-center gap-2 rounded-lg bg-primary px-4 active:opacity-80"
            >
              {savingKey === key && <ActivityIndicator color="white" />}
              <Text className="font-sans-semibold text-sm text-primary-foreground">
                {savingKey === key ? 'Saving…' : 'Add to trip'}
              </Text>
            </Pressable>
          </View>
        )
      })}
    </View>
  )
}
