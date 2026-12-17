import { useState } from 'react'
import { AccessibilityInfo, ActivityIndicator, Alert, Pressable, Text, View } from 'react-native'
import { router } from 'expo-router'
import { formatWearDay, localDay } from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'
import { DateField } from '@/components/date-field'
import { Chip, Input } from '@/components/form'
import { colours } from '@/lib/theme'
import { useRefreshOnReturn } from '@/lib/use-refresh-on-return'
import { useDeleteWear, useLogWear, useOutfitWears } from '@/lib/use-wear-logs'

const yesterday = () => {
  const date = new Date()
  date.setDate(date.getDate() - 1)
  return localDay(date)
}

/**
 * "Wore it" plus the outfit's wear history, as on the website's outfit page.
 * Looks linked to the outfit show here too: a look is a wear with a photo.
 * Tapping one opens it in the Looks tab.
 */
export function WearLogSection({ wardrobeId, outfitId }: { wardrobeId: string; outfitId: string }) {
  const { data, error, loading, refresh } = useOutfitWears(wardrobeId, outfitId)
  const logWear = useLogWear()
  const deleteWear = useDeleteWear()
  useRefreshOnReturn(refresh)

  // The user's own today, not the server's.
  const today = localDay()
  const [day, setDay] = useState(today)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      await logWear(wardrobeId, outfitId, day, notes.trim())
      // The new row appears further down the screen, so say that it worked.
      AccessibilityInfo.announceForAccessibility(`Logged a wear on ${formatWearDay(day)}`)
      setNotes('')
      setDay(today)
      await refresh()
    } catch (err) {
      Alert.alert("Couldn't log this", err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = (id: string, entryDay: string) =>
    Alert.alert('Remove this wear?', `The "Wore it" on ${formatWearDay(entryDay)} will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteWear(wardrobeId, id)
            await refresh()
          } catch (err) {
            Alert.alert("Couldn't remove it", err instanceof Error ? err.message : 'Something went wrong.')
          }
        },
      },
    ])

  const isPreset = day === today || day === yesterday()
  const lastWorn = data?.entries[0]?.day

  return (
    <View className="mx-4 mt-8 gap-3 rounded-xl border border-border bg-card p-4">
      <View className="gap-0.5">
        <Text accessibilityRole="header" className="font-serif text-xl text-foreground">Worn</Text>
        <Text className="font-sans text-sm text-muted-foreground">
          {loading
            ? 'Loading…'
            : data && data.timesWorn > 0
              ? `${data.timesWorn} ${data.timesWorn === 1 ? 'time' : 'times'}${lastWorn ? ` · last on ${formatWearDay(lastWorn)}` : ''}`
              : 'Not worn yet'}
        </Text>
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Chip label="Today" selected={day === today} onPress={() => setDay(today)} />
        <Chip label="Yesterday" selected={day === yesterday()} onPress={() => setDay(yesterday())} />
      </View>
      <DateField
        value={isPreset ? '' : day}
        onChange={(value) => setDay(value || today)}
        placeholder="Another day…"
        max={today}
      />
      <Input value={notes} onChangeText={setNotes} placeholder="Note (optional)" maxLength={500} accessibilityLabel="Note, optional" />
      <Pressable
        onPress={save}
        disabled={saving}
        accessibilityRole="button"
        className="min-h-12 flex-row items-center justify-center gap-2 rounded-lg bg-primary px-4 active:opacity-80"
      >
        {saving && <ActivityIndicator color="white" />}
        <Text className="font-sans-semibold text-base text-primary-foreground">
          {saving ? 'Saving…' : day === today ? 'Wore it today' : `Wore it on ${formatWearDay(day)}`}
        </Text>
      </Pressable>
      <Pressable
        onPress={() => router.push({ pathname: '/outfits/[id]/new-look', params: { id: outfitId } })}
        accessibilityRole="button"
        className="min-h-12 items-center justify-center rounded-lg border border-border bg-card px-4 active:opacity-80"
      >
        <Text className="font-sans-medium text-sm text-foreground">Add a look (a photo of you in it)</Text>
      </Pressable>

      {error && (
        <Text accessibilityRole="alert" className="font-sans text-sm text-destructive">
          Couldn&apos;t load the history: {error.message}
        </Text>
      )}

      {data && data.entries.length > 0 && (
        <View className="mt-1 border-t border-border">
          {data.entries.map((entry) => {
            const details = (
              <>
                {entry.kind === 'look' ? (
                  <View className="h-10 w-10 overflow-hidden rounded-md bg-muted">
                    <AuthedImage
                      size="small"
                      path={entry.imageUrl}
                      contentFit="cover"
                      style={{ flex: 1 }}
                      accessibilityIgnoresInvertColors
                    />
                  </View>
                ) : (
                  <View className="h-10 w-10 items-center justify-center rounded-md bg-muted">
                    <Text style={{ color: colours.primary }}>✓</Text>
                  </View>
                )}
                <View className="flex-1">
                  <Text className="font-sans-medium text-sm text-foreground">{formatWearDay(entry.day)}</Text>
                  <Text numberOfLines={2} className="font-sans text-xs text-muted-foreground">
                    {entry.kind === 'look' ? 'Look' : 'Wore it'}
                    {entry.notes ? ` · ${entry.notes}` : ''}
                  </Text>
                </View>
              </>
            )

            // A look opens its own page, where it's edited or deleted.
            if (entry.kind === 'look') {
              return (
                <Pressable
                  key={`look-${entry.id}`}
                  onPress={() => router.push({ pathname: '/looks/[id]', params: { id: entry.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Look, ${formatWearDay(entry.day)}${entry.notes ? `, ${entry.notes}` : ''}`}
                  className="flex-row items-center gap-3 border-b border-border py-2.5 active:opacity-80"
                >
                  {details}
                  <Text className="px-2 font-sans-medium text-sm text-primary">→</Text>
                </Pressable>
              )
            }

            // A plain row, not a disabled button: on iOS a button around the
            // remove button made the remove button unreachable with VoiceOver.
            return (
              <View key={`log-${entry.id}`} className="flex-row items-center gap-3 border-b border-border py-2.5">
                {details}
                <Pressable
                  onPress={() => confirmDelete(entry.id, entry.day)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove the wear on ${formatWearDay(entry.day)}`}
                  className="min-h-11 min-w-11 items-center justify-center"
                >
                  <Text className="font-sans-medium text-lg text-muted-foreground">×</Text>
                </Pressable>
              </View>
            )
          })}
        </View>
      )}
    </View>
  )
}
