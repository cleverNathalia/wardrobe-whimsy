// Raw HSL channel values — use as hsl(var(--token)) or hsl(var(--token) / alpha)
//
// The Design System V2 palette (plum and teal), the same as the website's
// apps/web/app/globals.css. Keep the two in step: the phone app reads these.
//
// Checked against WCAG AA: text pairs reach 4.5:1 and field outlines (`input`)
// 3:1. In particular `mutedForeground` stays at 42% lightness so it passes on
// `muted` too, and `accent` at 37% so teal text and white-on-teal both pass.
export const lightColors = {
  background: '36 20% 97%',
  foreground: '315 8% 15%',
  card: '0 0% 100%',
  cardForeground: '315 8% 15%',
  primary: '335 32% 43%',
  primaryForeground: '335 40% 98%',
  secondary: '340 30% 87%',
  secondaryForeground: '335 28% 26%',
  accent: '172 22% 37%',
  accentForeground: '170 40% 98%',
  muted: '36 16% 92%',
  mutedForeground: '320 6% 42%',
  border: '36 14% 87%',
  input: '36 8% 55%',
  ring: '335 32% 43%',
  destructive: '356 60% 50%',
  destructiveForeground: '340 40% 98%',
  popover: '0 0% 100%',
  popoverForeground: '315 8% 15%',
  gold: '42 62% 52%',
} as const

export const darkColors = {
  background: '320 10% 10%',
  foreground: '36 16% 92%',
  card: '320 9% 14%',
  cardForeground: '36 16% 92%',
  primary: '335 42% 63%',
  primaryForeground: '320 12% 10%',
  secondary: '335 14% 32%',
  secondaryForeground: '340 35% 90%',
  accent: '172 26% 55%',
  accentForeground: '320 12% 10%',
  muted: '320 8% 19%',
  mutedForeground: '320 8% 66%',
  border: '320 8% 24%',
  input: '320 8% 24%',
  ring: '335 42% 63%',
  destructive: '356 58% 57%',
  destructiveForeground: '340 30% 95%',
  popover: '320 9% 14%',
  popoverForeground: '36 16% 92%',
  gold: '42 66% 60%',
} as const
