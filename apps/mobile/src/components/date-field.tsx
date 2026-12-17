import { useState, type ComponentType } from 'react'
import { Alert, Modal, Platform, Pressable, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { formatWearDay, localDay } from '@wardrobe-whimsy/api-client'
import { fieldLabel, useField } from '@/components/form'

interface DateFieldProps {
  /** A calendar day, `YYYY-MM-DD`, or empty for none. */
  value: string
  onChange: (day: string) => void
  placeholder?: string
  /** Earliest and latest days that can be picked, `YYYY-MM-DD`. */
  min?: string
  max?: string
  /** Offers a way back to no date. */
  clearable?: boolean
}

/** `YYYY-MM-DD` as a local Date at midnight, which is what the picker shows. */
const toLocalDate = (day: string) => {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date)
}

type PickerModule = typeof import('@react-native-community/datetimepicker')

/*
 * The picker is a native module, loaded when a date is first picked, so a
 * phone without it shows a message instead of the screen failing to open.
 */
async function loadPicker(): Promise<PickerModule | null> {
  try {
    return await import('@react-native-community/datetimepicker')
  } catch {
    Alert.alert("Can't pick a date", "This version of the app can't show a calendar. Try updating Expo Go, or the app.")
    return null
  }
}

/** A tappable date that opens the phone's own calendar picker. */
export function DateField({ value, onChange, placeholder = 'Choose a date', min, max, clearable }: DateFieldProps) {
  // iOS shows the picker inline, so it gets a sheet; Android opens its own dialog.
  const [IosPicker, setIosPicker] = useState<ComponentType<Record<string, unknown>> | null>(null)
  const [draft, setDraft] = useState<Date>(new Date())
  // The Field it sits in names it, so two dates (First day, Last day) aren't both just "Choose a date".
  const field = useField()
  const label = fieldLabel(field) ?? 'Date'

  const open = async () => {
    const picker = await loadPicker()
    if (!picker) return
    const current = value ? toLocalDate(value) : max && localDay() > max ? toLocalDate(max) : new Date()
    const limits = {
      minimumDate: min ? toLocalDate(min) : undefined,
      maximumDate: max ? toLocalDate(max) : undefined,
    }

    if (Platform.OS === 'android') {
      picker.DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        ...limits,
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(localDay(date))
        },
      })
      return
    }

    setDraft(current)
    setIosPicker(() => picker.default as unknown as ComponentType<Record<string, unknown>>)
  }

  return (
    <View className="flex-row items-center gap-2">
      <Pressable
        onPress={() => void open()}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatWearDay(value) : 'not set'}`}
        accessibilityHint={field?.description}
        className="min-h-12 flex-1 justify-center rounded-lg border border-input bg-card px-3 active:opacity-80"
      >
        <Text className={`font-sans text-base ${value ? 'text-foreground' : 'text-muted-foreground'}`}>
          {value ? formatWearDay(value) : placeholder}
        </Text>
      </Pressable>
      {clearable && value !== '' && (
        <Pressable
          onPress={() => onChange('')}
          accessibilityRole="button"
          accessibilityLabel={`Clear ${field?.label ?? 'the date'}`}
          hitSlop={8}
          className="px-2 py-3"
        >
          <Text className="font-sans-medium text-sm text-muted-foreground">Clear</Text>
        </Pressable>
      )}

      {IosPicker && (
        <Modal visible transparent animationType="slide" onRequestClose={() => setIosPicker(null)}>
          <View className="flex-1 justify-end bg-black/30">
            <SafeAreaView edges={['bottom']} className="rounded-t-2xl bg-background px-4 pt-3">
              <View className="flex-row justify-between pb-2">
                <Pressable onPress={() => setIosPicker(null)} accessibilityRole="button" hitSlop={12}>
                  <Text className="font-sans-medium text-sm text-muted-foreground">Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    onChange(localDay(draft))
                    setIosPicker(null)
                  }}
                  accessibilityRole="button"
                  hitSlop={12}
                >
                  <Text className="font-sans-semibold text-sm text-primary">Done</Text>
                </Pressable>
              </View>
              <IosPicker
                value={draft}
                mode="date"
                display="inline"
                minimumDate={min ? toLocalDate(min) : undefined}
                maximumDate={max ? toLocalDate(max) : undefined}
                onChange={(_event: unknown, date?: Date) => date && setDraft(date)}
              />
            </SafeAreaView>
          </View>
        </Modal>
      )}
    </View>
  )
}
