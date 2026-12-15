import { Alert, Pressable, Text, View } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import { ApiError, apiUrl } from '@/lib/api'
import {
  PhotoPermissionError,
  PhotoToolsMissingError,
  pickPhoto,
  type LocalPhoto,
  type PhotoSource,
} from '@/lib/photo'

interface PhotoButtonsProps {
  onChoose: (source: PhotoSource) => void
  /** There's a photo already, so the buttons offer to replace it. */
  replacing?: boolean
  disabled?: boolean
}

/** "Take a photo" and "Choose from photos", side by side. */
export function PhotoButtons({ onChoose, replacing, disabled }: PhotoButtonsProps) {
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

/** Takes or picks a photo, explaining any problem in an alert. Null if there's no photo. */
export async function choosePhoto(source: PhotoSource): Promise<LocalPhoto | null> {
  try {
    return await pickPhoto(source)
  } catch (err) {
    if (err instanceof PhotoPermissionError) Alert.alert('No access to photos', err.message)
    else if (err instanceof PhotoToolsMissingError) Alert.alert("Can't open photos", err.message)
    else Alert.alert("Couldn't get a photo", err instanceof Error ? err.message : 'Something went wrong.')
    return null
  }
}

/**
 * Explains why a save with a photo failed. An expired Drive connection gets
 * a way to fix it, since nothing with a photo can save until it's renewed.
 */
export function alertSaveError(title: string, err: unknown) {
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
  Alert.alert(title, err instanceof Error ? err.message : 'Something went wrong. Please try again.')
}
