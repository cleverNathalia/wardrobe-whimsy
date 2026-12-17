import { useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'
import { OCCASIONS, OutfitCreateSchema, SEASONS, type ClothingItem } from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'
import { announceErrors, Chip, Field, Input } from '@/components/form'
import type { OutfitDetails } from '@/lib/use-outfits'

const DetailsSchema = OutfitCreateSchema.omit({ tripId: true, tags: true })

interface OutfitFormProps {
  /** Every item in the wardrobe, to choose from. */
  items: ClothingItem[]
  initial?: Partial<OutfitDetails>
  submitLabel: string
  /** Throw to show the error. */
  onSubmit: (details: OutfitDetails) => Promise<void>
}

/**
 * The outfit details form, shared by "New outfit" and "Edit outfit".
 *
 * Blank fields are sent as empty strings, which is also how the website's
 * forms send them — so clearing a field on edit clears it.
 */
export function OutfitForm({ items, initial, submitLabel, onSubmit }: OutfitFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [occasion, setOccasion] = useState(initial?.occasion ?? '')
  const [season, setSeason] = useState(initial?.season ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [itemIds, setItemIds] = useState<string[]>(initial?.itemIds ?? [])
  const [category, setCategory] = useState<string | null>(null)

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  // Only the categories this wardrobe actually has, in the order they appear.
  const categories = useMemo(() => [...new Set(items.map((item) => item.category))], [items])
  const shown = category ? items.filter((item) => item.category === category) : items

  const toggleItem = (id: string) => {
    setItemIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
    setErrors(({ itemIds: _, ...rest }) => rest)
  }

  const save = async () => {
    const details: OutfitDetails = { name: name.trim(), occasion, season, notes: notes.trim(), itemIds }
    const parsed = DetailsSchema.safeParse(details)
    if (!parsed.success) {
      const found: Record<string, string> = {}
      for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message
      setErrors(found)
      announceErrors(found)
      return
    }
    setErrors({})

    setSaving(true)
    try {
      await onSubmit(details)
    } catch (err) {
      setSaving(false)
      Alert.alert("Couldn't save this outfit", err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerClassName="gap-6 p-4 pb-10" keyboardShouldPersistTaps="handled">
        <Field label="Name" required error={errors.name}>
          <Input value={name} onChangeText={setName} placeholder="e.g. Sunday brunch look" maxLength={100} />
        </Field>

        <Field
          label="Items"
          required
          error={errors.itemIds}
          hint={itemIds.length > 0 ? `${itemIds.length} chosen` : 'Tap the items that go in this outfit.'}
        >
          {categories.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
              <Chip label="All" selected={category === null} onPress={() => setCategory(null)} />
              {categories.map((value) => (
                <Chip
                  key={value}
                  label={value}
                  selected={category === value}
                  onPress={() => setCategory(category === value ? null : value)}
                />
              ))}
            </ScrollView>
          )}
          {items.length === 0 ? (
            <Text className="font-sans text-sm text-muted-foreground">
              Your wardrobe is empty. Add some items first.
            </Text>
          ) : (
            <View className="flex-row flex-wrap gap-2">
              {shown.map((item) => (
                <PickerTile
                  key={item.id}
                  item={item}
                  selected={itemIds.includes(item.id)}
                  onPress={() => toggleItem(item.id)}
                />
              ))}
            </View>
          )}
        </Field>

        <Field label="Occasion">
          <View className="flex-row flex-wrap gap-2">
            {OCCASIONS.map((option) => (
              <Chip
                key={option}
                label={option}
                selected={occasion === option}
                onPress={() => setOccasion(occasion === option ? '' : option)}
              />
            ))}
          </View>
        </Field>

        <Field label="Season">
          <View className="flex-row flex-wrap gap-2">
            {SEASONS.map((option) => (
              <Chip
                key={option}
                label={option}
                selected={season === option}
                onPress={() => setSeason(season === option ? '' : option)}
              />
            ))}
          </View>
        </Field>

        <Field label="Notes" error={errors.notes}>
          <Input
            value={notes}
            onChangeText={setNotes}
            placeholder="Any notes about this outfit…"
            maxLength={500}
            multiline
            textAlignVertical="top"
            className="min-h-24 py-3"
          />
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

function PickerTile({ item, selected, onPress }: { item: ClothingItem; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={item.name}
      style={{ width: '31%' }}
      className={`overflow-hidden rounded-lg border-2 bg-card active:opacity-80 ${
        selected ? 'border-primary' : 'border-transparent'
      }`}
    >
      <View className="aspect-square bg-muted">
        <AuthedImage size="small" path={item.imageUrl} contentFit="cover" style={{ flex: 1 }} accessibilityIgnoresInvertColors />
      </View>
      {selected && (
        <View className="absolute right-1 top-1 h-6 w-6 items-center justify-center rounded-full bg-primary">
          <Text className="font-sans-semibold text-xs text-primary-foreground">✓</Text>
        </View>
      )}
      <Text numberOfLines={1} className="px-1.5 py-1 font-sans text-xs text-foreground">
        {item.name}
      </Text>
    </Pressable>
  )
}
