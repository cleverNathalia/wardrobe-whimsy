import { lightColors } from '@wardrobe-whimsy/design-tokens'

/**
 * Token colours as plain strings, for the places NativeWind classes cannot
 * reach — navigator header options and the refresh spinner.
 */
const toHsl = (channels: string) => `hsl(${channels.split(' ').join(', ')})`

export const colours = {
  background: toHsl(lightColors.background),
  foreground: toHsl(lightColors.foreground),
  primary: toHsl(lightColors.primary),
  muted: toHsl(lightColors.muted),
  mutedForeground: toHsl(lightColors.mutedForeground),
  destructive: toHsl(lightColors.destructive),
  /** The background, nearly opaque, for laying a message over a photo: 90% so even grey text stays readable over a busy photo. */
  overlay: `hsla(${lightColors.background.split(' ').join(', ')}, 0.9)`,
}
