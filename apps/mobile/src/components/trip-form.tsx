import { useState } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import {
  PACKING_GROUP_LABELS,
  PACKING_GROUPS,
  TripCreateSchema,
  type OutfitWithItems,
  type PackingGroup,
  type PackingLimits,
} from '@wardrobe-whimsy/api-client'
import { Collage } from '@/components/collage'
import { DateField } from '@/components/date-field'
import { Field, Input } from '@/components/form'
import type { TripDetails } from '@/lib/use-trips'

interface TripFormProps {
  /** Every outfit, to choose the trip's from. */
  outfits: OutfitWithItems[]
  initial?: Partial<TripDetails>
  submitLabel: string
  /** Throw to show the error. */
  onSubmit: (details: TripDetails) => Promise<void>
}

/** The trip form, shared by "New trip" and "Edit trip". Mirrors the website's. */
export function TripForm({ outfits, initial, submitLabel, onSubmit }: TripFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [startDate, setStartDate] = useState(initial?.startDate ?? '')
  const [endDate, setEndDate] = useState(initial?.endDate ?? '')
  // Kept as text so a cleared box means "no limit" rather than 0.
  const [limits, setLimits] = useState<Record<PackingGroup, string>>(
    () =>
      Object.fromEntries(PACKING_GROUPS.map((group) => [group, initial?.limits?.[group]?.toString() ?? ''])) as Record<
        PackingGroup,
        string
      >
  )
  const [outfitIds, setOutfitIds] = useState<string[]>(initial?.outfitIds ?? [])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const toggleOutfit = (id: string) =>
    setOutfitIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))

  const save = async () => {
    const details: TripDetails = {
      name: name.trim(),
      notes: notes.trim(),
      startDate: startDate || null,
      endDate: endDate || null,
      limits: Object.fromEntries(
        PACKING_GROUPS.filter((group) => Number(limits[group]) >= 1).map((group) => [group, Number(limits[group])])
      ) as PackingLimits,
      outfitIds,
    }
    const parsed = TripCreateSchema.safeParse(details)
    if (!parsed.success) {
      const found: Record<string, string> = {}
      for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message
      setErrors(found)
      return
    }
    setErrors({})

    setSaving(true)
    try {
      await onSubmit(details)
    } catch (err) {
      setSaving(false)
      Alert.alert("Couldn't save this trip", err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerClassName="gap-6 p-4 pb-10" keyboardShouldPersistTaps="handled">
        <Field label="Name" required error={errors.name}>
          <Input value={name} onChangeText={setName} placeholder="e.g. Italy 2026" maxLength={60} />
        </Field>

        <Field label="First day" error={errors.startDate}>
          <DateField value={startDate} onChange={setStartDate} max={endDate || undefined} clearable />
        </Field>
        <Field label="Last day" error={errors.endDate} hint="Leave both empty if the dates aren't set yet.">
          <DateField value={endDate} onChange={setEndDate} min={startDate || undefined} clearable />
        </Field>

        <Field label="Notes" error={errors.notes}>
          <Input
            value={notes}
            onChangeText={setNotes}
            placeholder="Where you're going, what you'll be doing…"
            maxLength={500}
            multiline
            textAlignVertical="top"
            className="min-h-24 py-3"
          />
        </Field>

        <Field
          label="Outfits"
          hint={outfitIds.length > 0 ? `${outfitIds.length} chosen` : 'Tap the outfits to pack for this trip.'}
        >
          {outfits.length === 0 ? (
            <Text className="font-sans text-sm text-muted-foreground">No outfits yet. Make some in the Outfits tab.</Text>
          ) : (
            <View className="flex-row flex-wrap gap-2">
              {outfits.map((outfit) => {
                const selected = outfitIds.includes(outfit.id)
                return (
                  <Pressable
                    key={outfit.id}
                    onPress={() => toggleOutfit(outfit.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={outfit.name}
                    style={{ width: '31%' }}
                    className={`overflow-hidden rounded-lg border-2 bg-card active:opacity-80 ${
                      selected ? 'border-primary' : 'border-transparent'
                    }`}
                  >
                    <View className="overflow-hidden bg-muted">
                      <Collage items={outfit.items} />
                    </View>
                    {selected && (
                      <View className="absolute right-1 top-1 h-6 w-6 items-center justify-center rounded-full bg-primary">
                        <Text className="font-sans-semibold text-xs text-primary-foreground">✓</Text>
                      </View>
                    )}
                    <Text numberOfLines={1} className="px-1.5 py-1 font-sans text-xs text-foreground">
                      {outfit.name}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          )}
        </Field>

        <Field label="Packing limits" hint="The most of each to bring. Leave a box empty for no limit.">
          <View className="flex-row flex-wrap gap-3">
            {PACKING_GROUPS.map((group) => (
              <View key={group} style={{ width: '47%' }} className="gap-1">
                <Text className="font-sans text-xs text-muted-foreground">{PACKING_GROUP_LABELS[group]}</Text>
                <Input
                  value={limits[group]}
                  onChangeText={(text) => setLimits((current) => ({ ...current, [group]: text.replace(/\D/g, '') }))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="No limit"
                />
              </View>
            ))}
          </View>
        </Field>

        <Pressable
          onPress={save}
          disabled={saving}
          accessibilityRole="button"
          className="min-h-12 flex-row items-center justify-center gap-2 rounded-lg bg-primary px-4 active:opacity-80"
        >
          {saving && <ActivityIndicator color="white" />}
          <Text className="font-sans-semibold text-base text-primary-foreground">
            {saving ? 'Saving…' : submitLabel}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
