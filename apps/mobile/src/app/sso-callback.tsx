import { Redirect } from 'expo-router'

/**
 * Google sign-in comes back to the app at /sso-callback. The sign-in screen
 * picks up the result itself; this route only exists so the address has
 * somewhere to land, and moves straight on — to the wardrobe once signed in,
 * or back to sign-in if it didn't finish.
 */
export default function SSOCallback() {
  return <Redirect href="/" />
}
