import type { ReactNode } from 'react'
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native'
import { colours } from '@/lib/theme'

interface FieldProps {
  label: string
  required?: boolean
  error?: string
  hint?: string
  children: ReactNode
}

/** A label above its control, with an error or hint underneath. */
export function Field({ label, required, error, hint, children }: FieldProps) {
  return (
    <View className="gap-2">
      <Text className="font-sans-medium text-sm text-foreground">
        {label}
        {required && <Text className="text-muted-foreground"> *</Text>}
      </Text>
      {children}
      {error ? (
        <Text className="font-sans text-xs text-destructive">{error}</Text>
      ) : hint ? (
        <Text className="font-sans text-xs text-muted-foreground">{hint}</Text>
      ) : null}
    </View>
  )
}

export function Input({ className = '', ...props }: TextInputProps & { className?: string }) {
  return (
    <TextInput
      placeholderTextColor={colours.mutedForeground}
      className={`min-h-12 rounded-lg border border-border bg-card px-3 font-sans text-base text-foreground ${className}`}
      {...props}
    />
  )
}

interface ChipProps {
  label: string
  selected: boolean
  onPress: () => void
  /** Drawn before the label, e.g. a colour swatch. */
  leading?: ReactNode
}

/** A pill that toggles. Used for seasons, occasions and colours. */
export function Chip({ label, selected, onPress, leading }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`min-h-10 flex-row items-center gap-2 rounded-full border px-4 active:opacity-80 ${
        selected ? 'border-primary bg-primary' : 'border-border bg-card'
      }`}
    >
      {leading}
      <Text className={`font-sans-medium text-sm ${selected ? 'text-primary-foreground' : 'text-foreground'}`}>
        {label}
      </Text>
    </Pressable>
  )
}
