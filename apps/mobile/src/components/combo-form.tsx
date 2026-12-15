import { useState } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import { comboDisplayName, type ColourCombo, type OutfitWithItems } from '@wardrobe-whimsy/api-client'
import { Field, Input } from '@/components/form'
import { OutfitMultiSelect } from '@/components/outfit-multi-select'
import { SwatchEditor, type DraftSwatch } from '@/components/swatch-editor'
import { SwatchStrip } from '@/components/swatch-strip'
import type { ComboDetails } from '@/lib/use-colour-combos'

interface ComboFormProps {
  outfits: OutfitWithItems[]
  /** Present when editing. */
  combo?: ColourCombo
  submitLabel: string
  /** Throw to show the error. */
  onSubmit: (details: ComboDetails) => Promise<void>
}

/** The colour combo form, shared by "New combo" and a combo's own page. Mirrors the website's. */
export function ComboForm({ outfits, combo, submitLabel, onSubmit }: ComboFormProps) {
  const [name, setName] = useState(combo?.name ?? '')
  const [notes, setNotes] = useState(combo?.notes ?? '')
  const [swatches, setSwatches] = useState<DraftSwatch[]>(
    () =>
      combo?.swatches.map((swatch) => ({
        key: swatch.id,
        hex: swatch.hex,
        label: swatch.label ?? '',
        source: swatch.source,
      })) ?? []
  )
  const [outfitIds, setOutfitIds] = useState<string[]>(combo?.outfitIds ?? [])
  const [saving, setSaving] = useState(false)
  const [touchingPhoto, setTouchingPhoto] = useState(false)

  const hexes = swatches.map((swatch) => swatch.hex)

  const save = async () => {
    if (swatches.length === 0) {
      Alert.alert('Add a colour first', 'A combo needs at least one colour.')
      return
    }
    setSaving(true)
    try {
      await onSubmit({
        name: name.trim(),
        notes: notes.trim(),
        swatches: swatches.map(({ hex, label, source }) => ({ hex, label: label.trim(), source })),
        outfitIds,
      })
    } catch (err) {
      setSaving(false)
      Alert.alert("Couldn't save this combo", err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
  }

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerClassName="gap-6 p-4 pb-10"
        keyboardShouldPersistTaps="handled"
        scrollEnabled={!touchingPhoto}
      >
        {/* What the card will look like, as it's being built. */}
        <View className="overflow-hidden rounded-xl border border-border bg-card">
          {hexes.length > 0 ? (
            <SwatchStrip hexes={hexes} className="h-24" />
          ) : (
            <View className="h-24 items-center justify-center bg-muted">
              <Text className="font-sans text-sm text-muted-foreground">Add colours below</Text>
            </View>
          )}
          <Text className="p-3 font-sans-medium text-sm text-foreground">{comboDisplayName(name, hexes)}</Text>
        </View>

        <Field label="Colours" required>
          <SwatchEditor value={swatches} onChange={setSwatches} onTouchingChange={setTouchingPhoto} />
        </Field>

        <Field label="Name">
          <Input
            value={name}
            onChangeText={setName}
            placeholder={`Optional. Otherwise "${comboDisplayName(null, hexes)}"`}
            maxLength={60}
          />
        </Field>

        <Field label="Notes">
          <Input
            value={notes}
            onChangeText={setNotes}
            placeholder="Where it works, what inspired it…"
            maxLength={500}
            multiline
            textAlignVertical="top"
            className="min-h-24 py-3"
          />
        </Field>

        <Field label="Outfits in this combo" hint={outfitIds.length > 0 ? `${outfitIds.length} chosen` : undefined}>
          {outfits.length === 0 ? (
            <Text className="font-sans text-sm text-muted-foreground">No outfits yet. You can link them later.</Text>
          ) : (
            <OutfitMultiSelect outfits={outfits} selected={outfitIds} onChange={setOutfitIds} />
          )}
        </Field>

        <Pressable
          onPress={save}
          disabled={saving}
          accessibilityRole="button"
          className="min-h-12 flex-row items-center justify-center gap-2 rounded-lg bg-primary px-4 active:opacity-80"
        >
          {saving && <ActivityIndicator color="white" />}
          <Text className="font-sans-semibold text-base text-primary-foreground">{saving ? 'Saving…' : submitLabel}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
