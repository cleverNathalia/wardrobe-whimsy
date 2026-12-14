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
import { router, useLocalSearchParams } from 'expo-router'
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
import { useCreateItem, type NewItemDetails } from '@/lib/use-create-item'

const DetailsSchema = ClothingItemCreateSchema.omit({ imageFileId: true, imageSource: true })

/** Blank text fields are left out rather than saved as empty strings. */
const optional = (value: string) => value.trim() || undefined

export default function NewItemScreen() {
  const { wardrobeId, defaultName } = useLocalSearchParams<{ wardrobeId: string; defaultName?: string }>()
  const createItem = useCreateItem()

  const [photo, setPhoto] = useState<LocalPhoto | null>(null)
  const [name, setName] = useState(defaultName ?? '')
  const [category, setCategory] = useState('')
  const [colour, setColour] = useState('')
  const [customColour, setCustomColour] = useState(false)
  const [seasons, setSeasons] = useState<ItemSeason[]>([])
  const [occasion, setOccasion] = useState('')
  const [brand, setBrand] = useState('')
  const [size, setSize] = useState('')
  const [notes, setNotes] = useState('')

  const [categoryOpen, setCategoryOpen] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const choosePhoto = async (source: PhotoSource) => {
    try {
      const picked = await pickPhoto(source)
      if (picked) {
        setPhoto(picked)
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
    const parsed = DetailsSchema.safeParse({
      name: name.trim(),
      category,
      colour: optional(colour),
      seasons,
      occasion: optional(occasion),
      brand: optional(brand),
      size: optional(size),
      notes: optional(notes),
    })

    const found: Record<string, string> = {}
    if (!photo) found.photo = 'Add a photo of the item.'
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0])
        found[key] ??= issue.message
      }
    }
    setErrors(found)
    if (!photo || !parsed.success) return

    setSaving(true)
    try {
      await createItem(wardrobeId, photo, parsed.data satisfies NewItemDetails)
      router.back()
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

  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerClassName="gap-6 p-4 pb-10" keyboardShouldPersistTaps="handled">
        <Field label="Photo" required error={errors.photo}>
          {photo ? (
            <View className="gap-3">
              <View className="aspect-square overflow-hidden rounded-xl bg-muted">
                <Image
                  source={{ uri: photo.uri }}
                  contentFit="contain"
                  style={{ flex: 1 }}
                  accessibilityLabel="The chosen photo"
                />
              </View>
              <PhotoButtons onChoose={choosePhoto} replacing />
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
            <Input value={colour} onChangeText={setColour} placeholder="e.g. Teal" maxLength={50} autoFocus />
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
          disabled={saving}
          accessibilityRole="button"
          className="min-h-12 flex-row items-center justify-center gap-2 rounded-lg bg-primary px-4 active:opacity-80"
        >
          {saving && <ActivityIndicator color="white" />}
          <Text className="font-sans-semibold text-base text-primary-foreground">
            {saving ? 'Saving…' : 'Add to wardrobe'}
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
    </KeyboardAvoidingView>
  )
}

function PhotoButtons({ onChoose, replacing }: { onChoose: (source: PhotoSource) => void; replacing?: boolean }) {
  const button = 'min-h-12 flex-1 items-center justify-center rounded-lg border border-border bg-card px-3 active:opacity-80'
  return (
    <View className="flex-row gap-3">
      <Pressable onPress={() => onChoose('camera')} accessibilityRole="button" className={button}>
        <Text className="font-sans-medium text-sm text-foreground">{replacing ? 'Retake' : 'Take a photo'}</Text>
      </Pressable>
      <Pressable onPress={() => onChoose('library')} accessibilityRole="button" className={button}>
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
