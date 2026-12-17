import { useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { localDay, type OutfitWithItems } from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'
import { Collage } from '@/components/collage'
import { DateField } from '@/components/date-field'
import { announceErrors, Field, Input } from '@/components/form'
import { OutfitPickerSheet } from '@/components/outfit-picker-sheet'
import { alertSaveError, choosePhoto, PhotoButtons } from '@/components/photo-buttons'
import type { LocalPhoto, PhotoSource } from '@/lib/photo'
import type { LookDetails } from '@/lib/use-looks'

interface LookFormProps {
  /** Outfits the look can be linked to. May be empty: the link is optional. */
  outfits: OutfitWithItems[]
  initial?: Partial<LookDetails>
  /** The look's current photo, when editing. Without one, a photo is required. */
  existingImagePath?: string
  submitLabel: string
  /** Gets a photo only if one was taken or chosen here. Throw to show the error. */
  onSubmit: (photo: LocalPhoto | null, details: LookDetails) => Promise<void>
}

/** A photo of you wearing it, and when. Shared by "Add a look" and "Edit look". */
export function LookForm({ outfits, initial, existingImagePath, submitLabel, onSubmit }: LookFormProps) {
  // The user's own today: looks are usually logged the same day.
  const today = localDay()
  const [photo, setPhoto] = useState<LocalPhoto | null>(null)
  const [wornAt, setWornAt] = useState(initial?.wornAt ?? today)
  const [outfitId, setOutfitId] = useState<string | null>(initial?.outfitId ?? null)
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [picking, setPicking] = useState(false)
  const [photoError, setPhotoError] = useState<string | undefined>()
  const [saving, setSaving] = useState(false)

  const outfit = outfits.find((candidate) => candidate.id === outfitId) ?? null

  const takePhoto = async (source: PhotoSource) => {
    const picked = await choosePhoto(source)
    if (picked) {
      setPhoto(picked)
      setPhotoError(undefined)
    }
  }

  const save = async () => {
    if (!photo && !existingImagePath) {
      setPhotoError('Add a photo of you wearing it.')
      announceErrors({ photo: 'Add a photo of you wearing it.' })
      return
    }
    setSaving(true)
    try {
      await onSubmit(photo, { wornAt, outfitId, notes: notes.trim() })
    } catch (err) {
      setSaving(false)
      alertSaveError("Couldn't save this look", err)
    }
  }

  const hasPhoto = photo !== null || existingImagePath !== undefined

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerClassName="gap-6 p-4 pb-10" keyboardShouldPersistTaps="handled">
        <Field label="Photo" required error={photoError}>
          {hasPhoto && (
            // Photos of a person are taller than they are wide, unlike item shots.
            <View className="aspect-[3/4] overflow-hidden rounded-xl bg-muted">
              {photo ? (
                <Image source={{ uri: photo.uri }} contentFit="contain" style={{ flex: 1 }} accessibilityLabel="The chosen photo" />
              ) : existingImagePath ? (
                <AuthedImage size="full"
                  path={existingImagePath}
                  contentFit="contain"
                  style={{ flex: 1 }}
                  accessibilityLabel="The look's current photo"
                />
              ) : null}
            </View>
          )}
          <PhotoButtons onChoose={takePhoto} replacing={hasPhoto} />
        </Field>

        <Field label="Worn on" required>
          <DateField value={wornAt} onChange={(day) => setWornAt(day || today)} max={today} />
        </Field>

        <Field
          label="Outfit"
          hint={
            outfits.length === 0
              ? 'Build an outfit first to link one here. A look is fine without it.'
              : 'Optional. Link this photo to the outfit it recreates; it then counts as a wear.'
          }
        >
          <Pressable
            onPress={() => setPicking(true)}
            disabled={outfits.length === 0}
            accessibilityRole="button"
            accessibilityLabel={`Outfit: ${outfit ? outfit.name : 'none'}`}
            accessibilityState={{ disabled: outfits.length === 0 }}
            className={`min-h-12 flex-row items-center gap-3 rounded-lg border border-input bg-card px-3 py-2 active:opacity-80 ${
              outfits.length === 0 ? 'opacity-50' : ''
            }`}
          >
            {outfit && (
              <View className="w-12 overflow-hidden rounded-md bg-muted">
                <Collage items={outfit.items} />
              </View>
            )}
            <Text className={`flex-1 font-sans text-base ${outfit ? 'text-foreground' : 'text-muted-foreground'}`}>
              {outfit ? outfit.name : 'No outfit'}
            </Text>
            <Text className="font-sans-medium text-sm text-primary">{outfit ? 'Change' : 'Choose'}</Text>
          </Pressable>
        </Field>

        <Field label="Notes">
          <Input
            value={notes}
            onChangeText={setNotes}
            placeholder="Where you wore it, how it felt, what you'd change…"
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
          <Text className="font-sans-semibold text-base text-primary-foreground">{saving ? 'Saving…' : submitLabel}</Text>
        </Pressable>
      </ScrollView>

      <OutfitPickerSheet
        visible={picking}
        outfits={outfits}
        selectedId={outfitId}
        onClose={() => setPicking(false)}
        onPick={(id) => {
          setOutfitId(id)
          setPicking(false)
        }}
      />
    </KeyboardAvoidingView>
  )
}
