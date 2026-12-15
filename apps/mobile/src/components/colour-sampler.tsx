import { useState } from 'react'
import { ActivityIndicator, Alert, Pressable, Text, View, type GestureResponderEvent } from 'react-native'
import { Image } from 'expo-image'
import { averageColourAt, nearestColourName } from '@wardrobe-whimsy/api-client'
import { choosePhoto, PhotoButtons } from '@/components/photo-buttons'
import { usePhotoPixels, type Pixels } from '@/components/photo-pixels'
import type { LocalPhoto, PhotoSource } from '@/lib/photo'
import { colours } from '@/lib/theme'

/** The photo is shown no taller than this, so the Add button stays in reach. */
const MAX_HEIGHT = 360
/**
 * 1 either side of the touched pixel: a 3×3 square of a 400px grid covers
 * about the same share of the photo as the website's 5×5 of 1200px.
 */
const SAMPLE_RADIUS = 1

interface Point {
  /** 0–1 across the photo. */
  x: number
  /** 0–1 down the photo. */
  y: number
}

interface ColourSamplerProps {
  onAdd: (hex: string) => void
  /** True when the combo is full, so nothing more can be added. */
  disabled?: boolean
  /**
   * Told when a finger goes on and comes off the photo, so the screen can
   * stop scrolling meanwhile: Android's scrolling would otherwise take over
   * a drag.
   */
  onTouchingChange?: (touching: boolean) => void
}

/**
 * Pick a colour by touching a photo; drag to move the sample point. The photo
 * is read on the phone and never uploaded: only the colour is kept.
 */
export function ColourSampler({ onAdd, disabled, onTouchingChange }: ColourSamplerProps) {
  const { host, readPixels } = usePhotoPixels()
  const [photo, setPhoto] = useState<LocalPhoto | null>(null)
  const [pixels, setPixels] = useState<Pixels | null>(null)
  const [opening, setOpening] = useState(false)
  const [point, setPoint] = useState<Point>({ x: 0.5, y: 0.5 })
  const [hex, setHex] = useState<string | null>(null)
  const [boxWidth, setBoxWidth] = useState(0)

  const sample = (from: Pixels, next: Point) => {
    setPoint(next)
    setHex(averageColourAt(from.data, from.width, from.height, next.x * from.width, next.y * from.height, SAMPLE_RADIUS))
  }

  const open = async (source: PhotoSource) => {
    const picked = await choosePhoto(source)
    if (!picked) return
    setOpening(true)
    try {
      const read = await readPixels(picked)
      setPhoto(picked)
      setPixels(read)
      sample(read, { x: 0.5, y: 0.5 })
    } catch (err) {
      Alert.alert("Couldn't open that photo", err instanceof Error ? err.message : 'Please try another.')
    } finally {
      setOpening(false)
    }
  }

  // Sized from the pixel grid, so a touch maps straight onto it.
  const aspect = pixels ? pixels.width / pixels.height : 1
  const width = Math.min(boxWidth, MAX_HEIGHT * aspect)
  const height = width / aspect

  const touch = (event: GestureResponderEvent) => {
    if (!pixels || width === 0) return
    const { locationX, locationY } = event.nativeEvent
    sample(pixels, {
      x: Math.min(1, Math.max(0, locationX / width)),
      y: Math.min(1, Math.max(0, locationY / height)),
    })
  }

  return (
    <View className="gap-3 rounded-xl border border-border bg-card p-3">
      {photo && pixels && (
        <View onLayout={(event) => setBoxWidth(event.nativeEvent.layout.width)} className="items-center">
          {width > 0 && (
            <View
              style={{ width, height }}
              className="overflow-hidden rounded-lg"
              // Responder handlers rather than Pressable, so a drag keeps sampling,
              // and the page doesn't scroll away mid-drag.
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={(event) => {
                onTouchingChange?.(true)
                touch(event)
              }}
              onResponderMove={touch}
              onResponderRelease={() => onTouchingChange?.(false)}
              onResponderTerminate={() => onTouchingChange?.(false)}
              accessibilityLabel="Photo. Touch a spot, or drag, to choose a colour."
            >
              <Image source={{ uri: photo.uri }} contentFit="fill" style={{ width, height }} pointerEvents="none" />
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: point.x * width - 14,
                  top: point.y * height - 14,
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  borderWidth: 3,
                  borderColor: 'white',
                  backgroundColor: hex ?? 'transparent',
                  shadowColor: '#000',
                  shadowOpacity: 0.6,
                  shadowRadius: 2,
                  elevation: 3,
                }}
              />
            </View>
          )}
        </View>
      )}

      {photo && pixels && (
        <View className="flex-row items-center gap-3">
          <View className="h-11 w-11 rounded-md border border-border" style={{ backgroundColor: hex ?? 'transparent' }} />
          <View className="flex-1">
            {hex ? (
              <>
                <Text className="font-sans-medium text-sm text-foreground">{nearestColourName(hex)}</Text>
                <Text className="font-sans text-xs text-muted-foreground">{hex}</Text>
              </>
            ) : (
              <Text className="font-sans text-sm text-muted-foreground">No colour here. Try another spot.</Text>
            )}
          </View>
          <Pressable
            onPress={() => hex && onAdd(hex)}
            disabled={!hex || disabled}
            accessibilityRole="button"
            className={`min-h-11 items-center justify-center rounded-lg bg-primary px-4 active:opacity-80 ${
              !hex || disabled ? 'opacity-50' : ''
            }`}
          >
            <Text className="font-sans-semibold text-sm text-primary-foreground">Add colour</Text>
          </Pressable>
        </View>
      )}

      {opening ? (
        <View className="min-h-12 flex-row items-center justify-center gap-2">
          <ActivityIndicator color={colours.primary} />
          <Text className="font-sans text-sm text-muted-foreground">Opening the photo…</Text>
        </View>
      ) : (
        <PhotoButtons onChoose={(source) => void open(source)} replacing={photo !== null} />
      )}
      {!photo && (
        <Text className="font-sans text-xs text-muted-foreground">
          Your photo stays on this phone. Only the colour you pick is saved.
        </Text>
      )}
      {host}
    </View>
  )
}
