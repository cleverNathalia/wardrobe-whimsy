import { createContext, useContext, type ReactNode } from 'react'
import { AccessibilityInfo, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native'
import { colours } from '@/lib/theme'

interface FieldProps {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
}

interface FieldDetails {
  label: string
  required: boolean
  /** The error if there is one, otherwise the hint. */
  description?: string
}

const FieldContext = createContext<FieldDetails | null>(null)

/**
 * The label, required flag and error or hint of the Field a control sits in.
 *
 * React Native has no `<label for>`: a screen reader reading an input only
 * hears its own value or placeholder. Controls inside a Field use this for
 * their accessibility label, so "Name" is read with the name, and the error
 * with it.
 */
export function useField(): FieldDetails | null {
  return useContext(FieldContext)
}

/** "Name, required", for a control's accessibility label. */
export function fieldLabel(field: FieldDetails | null): string | undefined {
  if (!field) return undefined
  return field.required ? `${field.label}, required` : field.label
}

/**
 * Reads out why a save failed. The errors appear next to their fields, which
 * may be scrolled out of view, so a screen reader user would otherwise hear
 * nothing happen when they tap Save.
 */
export function announceErrors(errors: Record<string, string>): void {
  const messages = Object.values(errors)
  if (messages.length > 0) AccessibilityInfo.announceForAccessibility(`Couldn't save. ${messages.join(' ')}`)
}

/** A label above its control, with an error or hint underneath. */
export function Field({ label, required = false, error, hint, children }: FieldProps) {
  return (
    <FieldContext.Provider value={{ label, required, description: error ?? hint }}>
      <View className="gap-2">
        {/* Not hidden from screen readers, even though inputs repeat it: fields
            holding chips (Seasons, Colour) have nothing else that says it. */}
        <Text className="font-sans-medium text-sm text-foreground">
          {label}
          {required && <Text className="text-muted-foreground"> *</Text>}
        </Text>
        {children}
        {error ? (
          // Read out as soon as it appears, so a failed save says what's wrong.
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="font-sans text-xs text-destructive">
            {error}
          </Text>
        ) : hint ? (
          <Text className="font-sans text-xs text-muted-foreground">{hint}</Text>
        ) : null}
      </View>
    </FieldContext.Provider>
  )
}

export function Input({ className = '', ...props }: TextInputProps & { className?: string }) {
  const field = useField()
  return (
    <TextInput
      placeholderTextColor={colours.mutedForeground}
      accessibilityLabel={fieldLabel(field)}
      accessibilityHint={field?.description}
      // border-input, not border-border: a field's edge must stand out (3:1) to read as a field.
      className={`min-h-12 rounded-lg border border-input bg-card px-3 font-sans text-base text-foreground ${className}`}
      {...props}
    />
  )
}

interface ChoiceButtonProps {
  /** The current choice, shown in the button. Empty for none. */
  value: string
  /** Shown, and read out, when nothing is chosen yet. */
  placeholder: string
  onPress: () => void
}

/**
 * A field-shaped button that opens a picker, such as Category or Outfit. Read
 * out as "Category, required: Tops" rather than just "Tops".
 */
export function ChoiceButton({ value, placeholder, onPress }: ChoiceButtonProps) {
  const field = useField()
  const label = fieldLabel(field)
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ? `${label}: ${value || placeholder}` : undefined}
      accessibilityHint={field?.description}
      className="min-h-12 justify-center rounded-lg border border-input bg-card px-3 active:opacity-80"
    >
      <Text className={`font-sans text-base ${value ? 'text-foreground' : 'text-muted-foreground'}`}>
        {value || placeholder}
      </Text>
    </Pressable>
  )
}

interface ChipProps {
  label: string
  selected: boolean
  onPress: () => void
  /** Drawn before the label, e.g. a colour swatch. */
  leading?: ReactNode
  /**
   * How a screen reader describes it: `radio` when only one in the row can be
   * chosen (the default), `checkbox` when several can.
   */
  kind?: 'radio' | 'checkbox'
}

/** A pill that toggles. Used for seasons, occasions and colours. */
export function Chip({ label, selected, onPress, leading, kind = 'radio' }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={kind}
      accessibilityState={{ checked: selected }}
      // 44pt tall, the smallest comfortable touch target.
      className={`min-h-11 flex-row items-center gap-2 rounded-full border px-4 active:opacity-80 ${
        selected ? 'border-primary bg-primary' : 'border-input bg-card'
      }`}
    >
      {leading}
      <Text className={`font-sans-medium text-sm ${selected ? 'text-primary-foreground' : 'text-foreground'}`}>
        {label}
      </Text>
    </Pressable>
  )
}
