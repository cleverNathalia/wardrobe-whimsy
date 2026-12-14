import { useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native'
import { Image } from 'expo-image'
import * as WebBrowser from 'expo-web-browser'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  CATEGORIES,
  ClothingItemCreateSchema,
  ITEM_COLOURS,
  ITEM_SEASONS,
  OCCASIONS,
  type ItemSeason,
} from '@wardrobe-whimsy/api-client'
import { AuthedImage } from '@/components/authed-image'
import { useBackgroundRemover, type RemovalStage } from '@/components/background-remover'
import { Chip, Field, Input } from '@/components/form'
import { ApiError, apiUrl } from '@/lib/api'
import {
  PhotoPermissionError,
  PhotoToolsMissingError,
  pickPhoto,
  type LocalPhoto,
  type PhotoSource,
} from '@/lib/photo'
import { colours } from '@/lib/theme'
import type { NewItemDetails } from '@/lib/use-item-changes'

/** What the form collects, trimmed. A field left blank is an empty string. */
export interface ItemFormValues {
  name: string
  category: string
  colour: string
  seasons: ItemSeason[]
  occasion: string
  brand: string
  size: string
  notes: string
}

const EMPTY: ItemFormValues = {
  name: '',
  category: '',
  colour: '',
  seasons: [],
  occasion: '',
  brand: '',
  size: '',
  notes: '',
}

/**
 * Blank fields left out, as a new item wants them. (An edit sends blanks as
 * empty strings instead, which is how the website clears a field.)
 */
export function withoutBlanks(values: ItemFormValues): NewItemDetails {
  const optional = (value: string) => value || undefined
  return {
    name: values.name,
    category: values.category,
    seasons: values.seasons,
    colour: optional(values.colour),
    occasion: optional(values.occasion),
    brand: optional(values.brand),
    size: optional(values.size),
    notes: optional(values.notes),
  }
}

const DetailsSchema = ClothingItemCreateSchema.omit({ imageFileId: true, imageSource: true })
const isPresetColour = (colour: string) => ITEM_COLOURS.some((preset) => preset.name === colour)

interface ItemFormProps {
  initial?: Partial<ItemFormValues>
  /** The item's current photo, when editing. Without one, a photo is required. */
  existingImagePath?: string
  submitLabel: string
  /** Gets a photo only if one was taken or chosen here. Throw to show the error. */
  onSubmit: (photo: LocalPhoto | null, values: ItemFormValues) => Promise<void>
}

/** The item details form, shared by "Add item" and "Edit item". */
export function ItemForm({ initial, existingImagePath, submitLabel, onSubmit }: ItemFormProps) {
  const start = { ...EMPTY, ...initial }

  const [photo, setPhoto] = useState<LocalPhoto | null>(null)
  const [name, setName] = useState(start.name)
  const [category, setCategory] = useState(start.category)
  const [colour, setColour] = useState(start.colour)
  // A colour typed in before, rather than picked, opens in the Custom box.
  const [customColour, setCustomColour] = useState(start.colour !== '' && !isPresetColour(start.colour))
  const [seasons, setSeasons] = useState<ItemSeason[]>(start.seasons)
  const [occasion, setOccasion] = useState(start.occasion)
  const [brand, setBrand] = useState(start.brand)
  const [size, setSize] = useState(start.size)
  const [notes, setNotes] = useState(start.notes)

  const [categoryOpen, setCategoryOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const { host: removerHost, removeBackground } = useBackgroundRemover()
  // The photo as taken, while `photo` is its cut-out, so it can be put back.
  const [originalPhoto, setOriginalPhoto] = useState<LocalPhoto | null>(null)
  const [removal, setRemoval] = useState<RemovalStage | null>(null)

  const cutOutBackground = async () => {
    if (!photo) return
    try {
      const cutOut = await removeBackground(photo, setRemoval)
      setOriginalPhoto(photo)
      setPhoto(cutOut)
    } catch (err) {
      Alert.alert(
        "Couldn't remove the background",
        `${err instanceof Error ? err.message : 'Something went wrong.'} The original photo is kept.`
      )
    } finally {
      setRemoval(null)
    }
  }

  const restoreOriginalPhoto = () => {
    setPhoto(originalPhoto)
    setOriginalPhoto(null)
  }

  const choosePhoto = async (source: PhotoSource) => {
    try {
      const picked = await pickPhoto(source)
      if (picked) {
        setPhoto(picked)
        setOriginalPhoto(null)
        setErrors(({ photo: _, ...rest }) => rest)
      }
    } catch (err) {
      if (err instanceof PhotoPermissionError) Alert.alert('No access to photos', err.message)
      else if (err instanceof PhotoToolsMissingError) Alert.alert("Can't open photos", err.message)
      else Alert.alert("Couldn't get a photo", err instanceof Error ? err.message : 'Something went wrong.')
    }
  }

  const toggleSeason = (season: ItemSeason) =>
    // Kept in Spring → Winter order, however they're tapped — as on the website.
    setSeasons((current) => ITEM_SEASONS.filter((s) => (s === season ? !current.includes(s) : current.includes(s))))

  const save = async () => {
    const values: ItemFormValues = {
      name: name.trim(),
      category,
      colour: colour.trim(),
      seasons,
      occasion,
      brand: brand.trim(),
      size: size.trim(),
      notes: notes.trim(),
    }
    const parsed = DetailsSchema.safeParse(withoutBlanks(values))

    const found: Record<string, string> = {}
    if (!photo && !existingImagePath) found.photo = 'Add a photo of the item.'
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0])
        found[key] ??= issue.message
      }
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      await onSubmit(photo, values)
    } catch (err) {
      setSaving(false)
      if (err instanceof ApiError && err.code === 'GOOGLE_NOT_CONNECTED') {
        Alert.alert(
          'Reconnect Google Drive',
          'Your photos are saved to your Google Drive, and its connection has expired. Reconnect it on the website, then try again.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open the website', onPress: () => void WebBrowser.openBrowserAsync(apiUrl('/settings')) },
          ]
        )
        return
      }
      Alert.alert("Couldn't save this item", err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
  }

  const hasPhoto = photo !== null || existingImagePath !== undefined

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerClassName="gap-6 p-4 pb-10" keyboardShouldPersistTaps="handled">
        <Field label="Photo" required error={errors.photo}>
          {hasPhoto ? (
            <View className="gap-3">
              <View className="aspect-square overflow-hidden rounded-xl bg-muted">
                {photo ? (
                  <Image
                    source={{ uri: photo.uri }}
                    contentFit="contain"
                    style={{ flex: 1 }}
                    accessibilityLabel="The chosen photo"
                  />
                ) : existingImagePath ? (
                  <AuthedImage
                    path={existingImagePath}
                    contentFit="contain"
                    style={{ flex: 1 }}
                    accessibilityLabel="The item's current photo"
                  />
                ) : null}
                {removal && (
                  <View
                    className="absolute inset-0 items-center justify-center gap-2 px-6"
                    style={{ backgroundColor: colours.overlay }}
                  >
                    <ActivityIndicator color={colours.primary} />
                    <Text className="text-center font-sans-medium text-sm text-foreground">
                      {removal === 'loading-model' ? 'Getting ready…' : 'Removing the background…'}
                    </Text>
                    {removal === 'loading-model' && (
                      <Text className="text-center font-sans text-xs text-muted-foreground">
                        The first time, this downloads about 45 MB.
                      </Text>
                    )}
                  </View>
                )}
              </View>
              {photo && (
                <Pressable
                  onPress={originalPhoto ? restoreOriginalPhoto : cutOutBackground}
                  disabled={removal !== null}
                  accessibilityRole="button"
                  className="min-h-12 items-center justify-center rounded-lg border border-border bg-card px-3 active:opacity-80"
                >
                  <Text className="font-sans-medium text-sm text-foreground">
                    {originalPhoto ? 'Use the original photo' : 'Remove the background'}
                  </Text>
                </Pressable>
              )}
              <PhotoButtons onChoose={choosePhoto} replacing disabled={removal !== null} />
            </View>
          ) : (
            <PhotoButtons onChoose={choosePhoto} />
          )}
        </Field>

        <Field label="Name" required error={errors.name}>
          <Input value={name} onChangeText={setName} placeholder="e.g. Blue linen shirt" maxLength={100} />
        </Field>

        <Field label="Category" required error={errors.category}>
          <Pressable
            onPress={() => setCategoryOpen(true)}
            accessibilityRole="button"
            className="min-h-12 justify-center rounded-lg border border-border bg-card px-3 active:opacity-80"
          >
            <Text className={`font-sans text-base ${category ? 'text-foreground' : 'text-muted-foreground'}`}>
              {category || 'Choose a category'}
            </Text>
          </Pressable>
        </Field>

        <Field label="Colour">
          <View className="flex-row flex-wrap gap-2">
            {ITEM_COLOURS.map((preset) => (
              <Chip
                key={preset.name}
                label={preset.name}
                selected={!customColour && colour === preset.name}
                onPress={() => {
                  setCustomColour(false)
                  setColour(colour === preset.name ? '' : preset.name)
                }}
                leading={<Swatch hex={preset.hex} />}
              />
            ))}
            <Chip
              label="Custom"
              selected={customColour}
              onPress={() => {
                setCustomColour(!customColour)
                setColour('')
              }}
            />
          </View>
          {customColour && (
            <Input value={colour} onChangeText={setColour} placeholder="e.g. Teal" maxLength={50} autoFocus={!colour} />
          )}
        </Field>

        <Field label="Seasons" hint="Leave them all off if it suits any season.">
          <View className="flex-row flex-wrap gap-2">
            {ITEM_SEASONS.map((season) => (
              <Chip key={season} label={season} selected={seasons.includes(season)} onPress={() => toggleSeason(season)} />
            ))}
          </View>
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

        <View className="flex-row gap-3">
          <View className="flex-1">
            <Field label="Brand" error={errors.brand}>
              <Input value={brand} onChangeText={setBrand} placeholder="e.g. Zara" maxLength={100} />
            </Field>
          </View>
          <View className="flex-1">
            <Field label="Size" error={errors.size}>
              <Input value={size} onChangeText={setSize} placeholder="e.g. M, 38" maxLength={20} />
            </Field>
          </View>
        </View>

        <Field label="Notes" error={errors.notes}>
          <Input
            value={notes}
            onChangeText={setNotes}
            placeholder="Care instructions, where you bought it, etc."
            maxLength={500}
            multiline
            textAlignVertical="top"
            className="min-h-24 py-3"
          />
        </Field>

        <Pressable
          onPress={save}
          disabled={saving || removal !== null}
          accessibilityRole="button"
          className="min-h-12 flex-row items-center justify-center gap-2 rounded-lg bg-primary px-4 active:opacity-80"
        >
          {saving && <ActivityIndicator color="white" />}
          <Text className="font-sans-semibold text-base text-primary-foreground">
            {saving ? 'Saving…' : submitLabel}
          </Text>
        </Pressable>
      </ScrollView>

      <CategoryPicker
        visible={categoryOpen}
        selected={category}
        onClose={() => setCategoryOpen(false)}
        onSelect={(value) => {
          setCategory(value)
          setCategoryOpen(false)
          setErrors(({ category: _, ...rest }) => rest)
        }}
      />
      {removerHost}
    </KeyboardAvoidingView>
  )
}

interface PhotoButtonsProps {
  onChoose: (source: PhotoSource) => void
  replacing?: boolean
  disabled?: boolean
}

function PhotoButtons({ onChoose, replacing, disabled }: PhotoButtonsProps) {
  const button = 'min-h-12 flex-1 items-center justify-center rounded-lg border border-border bg-card px-3 active:opacity-80'
  return (
    <View className={`flex-row gap-3 ${disabled ? 'opacity-50' : ''}`}>
      <Pressable onPress={() => onChoose('camera')} disabled={disabled} accessibilityRole="button" className={button}>
        <Text className="font-sans-medium text-sm text-foreground">{replacing ? 'Retake' : 'Take a photo'}</Text>
      </Pressable>
      <Pressable onPress={() => onChoose('library')} disabled={disabled} accessibilityRole="button" className={button}>
        <Text className="font-sans-medium text-sm text-foreground">
          {replacing ? 'Choose another' : 'Choose from photos'}
        </Text>
      </Pressable>
    </View>
  )
}

/** A colour dot; "Multicolour" has no hex, so it gets a split dot instead. */
function Swatch({ hex }: { hex: string | null }) {
  if (!hex) {
    return (
      <View className="h-4 w-4 flex-row overflow-hidden rounded-full border border-border">
        <View className="flex-1" style={{ backgroundColor: '#c0392b' }} />
        <View className="flex-1" style={{ backgroundColor: '#e9c46a' }} />
        <View className="flex-1" style={{ backgroundColor: '#2f6fb5' }} />
      </View>
    )
  }
  return <View className="h-4 w-4 rounded-full border border-border" style={{ backgroundColor: hex }} />
}

interface CategoryPickerProps {
  visible: boolean
  selected: string
  onClose: () => void
  onSelect: (category: string) => void
}

/** The full category list in a sheet — 40-odd options are too many for chips. */
function CategoryPicker({ visible, selected, onClose, onSelect }: CategoryPickerProps) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
          <Text className="font-serif text-2xl text-foreground">Category</Text>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={12}>
            <Text className="font-sans-medium text-sm text-muted-foreground">Close</Text>
          </Pressable>
        </View>
        <FlatList
          data={CATEGORIES}
          keyExtractor={(item) => item}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => onSelect(item)}
              accessibilityRole="button"
              accessibilityState={{ selected: item === selected }}
              className="min-h-12 flex-row items-center justify-between border-b border-border px-4 active:bg-muted"
            >
              <Text className="font-sans text-base text-foreground">{item}</Text>
              {item === selected && <Text style={{ color: colours.primary }}>✓</Text>}
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  )
}
