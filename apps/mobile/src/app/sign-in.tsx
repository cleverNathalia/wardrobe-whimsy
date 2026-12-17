import { useEffect, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useSSO } from '@clerk/expo'
import { useSignIn } from '@clerk/expo/legacy'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import { colours } from '@/lib/theme'

// Lets the in-app browser hand the Google sign-in result back to the app.
WebBrowser.maybeCompleteAuthSession()

/**
 * Where Clerk sends the browser once Google is done. It has a path because a
 * bare scheme ("exp://host") left Android stuck on Clerk's "signing back in"
 * page, and Clerk only hands the sign-in back to addresses on the "Allowlist
 * for mobile SSO redirect" (Clerk Dashboard → Native applications). In Expo Go
 * this is an exp:// address that depends on how the dev server was started;
 * in a real build it is wardrobewhimsy://sso-callback.
 *
 * Built with expo-linking rather than expo-auth-session's makeRedirectUri
 * (which gives the same address): importing expo-auth-session loads
 * expo-crypto, and when that native module is missing the whole screen
 * crashes, taking email sign-in down with it. Clerk loads expo-auth-session
 * itself, only once Google is tapped.
 */
const redirectUrl = Linking.createURL('sso-callback')

export default function SignInScreen() {
  const { startSSOFlow } = useSSO()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Android opens the sign-in browser noticeably faster when warmed up first.
  useEffect(() => {
    void WebBrowser.warmUpAsync()
    return () => {
      void WebBrowser.coolDownAsync()
    }
  }, [])

  const signInWithGoogle = async () => {
    setBusy(true)
    setError(null)
    try {
      // Google in an in-app browser, through the same Clerk app as the
      // website, so it is the same account and the same wardrobe.
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: 'oauth_google',
        redirectUrl,
      })
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId })
      } else {
        // Cancelled, or Clerk needs more than Google gave it (e.g. a sign-up
        // step the app does not handle yet).
        setError("Sign-in didn't finish. Try again, or sign up on the website first.")
      }
    } catch (err) {
      console.error('[sign-in]', err)
      setError('Something went wrong signing in. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1 justify-center px-6"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Text accessibilityRole="header" className="font-serif text-4xl text-foreground">Wardrobe Whimsy</Text>
        <Text className="mt-2 font-sans text-base text-muted-foreground">
          Your wardrobe, outfits and looks — on your phone.
        </Text>

        <EmailCodeSignIn />

        <View className="my-6 flex-row items-center gap-3">
          <View className="h-px flex-1 bg-border" />
          <Text className="font-sans text-xs text-muted-foreground">or</Text>
          <View className="h-px flex-1 bg-border" />
        </View>

        <Pressable
          onPress={signInWithGoogle}
          disabled={busy}
          accessibilityRole="button"
          // A fixed name, so it isn't lost while the spinner replaces the text.
          accessibilityLabel="Continue with Google"
          accessibilityState={{ busy, disabled: busy }}
          className="min-h-12 flex-row items-center justify-center rounded-lg border border-border bg-card px-4 active:opacity-80"
        >
          {busy ? (
            <ActivityIndicator color={colours.primary} />
          ) : (
            <Text className="font-sans-semibold text-base text-foreground">Continue with Google</Text>
          )}
        </Pressable>

        {error && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="mt-4 font-sans text-sm text-destructive">
            {error}
          </Text>
        )}

        {/* Development only: the address to put on Clerk's redirect allowlist. */}
        {__DEV__ && (
          <Text selectable className="mt-8 font-sans text-xs text-muted-foreground">
            Redirect URL for the Clerk allowlist (development only):{'\n'}
            {redirectUrl}
          </Text>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

/** The message Clerk sends back with a failed request, if there is one. */
function clerkMessage(err: unknown): string | undefined {
  const first = (err as { errors?: { longMessage?: string; message?: string }[] })?.errors?.[0]
  return first?.longMessage ?? first?.message
}

/**
 * Sign in with a one-time code sent to the account's email. It all happens
 * inside the app — no browser, no redirect — so it works in Expo Go, where
 * handing a Google sign-in back from the browser can hang. Any account works,
 * including one made with Google on the website: it signs in by its email.
 */
function EmailCodeSignIn() {
  const { signIn, setActive, isLoaded } = useSignIn()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const sendCode = async () => {
    if (!isLoaded || !email.trim()) return
    setBusy(true)
    setError(null)
    try {
      const attempt = await signIn.create({ identifier: email.trim() })
      const factor = attempt.supportedFirstFactors?.find(
        (f): f is Extract<typeof f, { strategy: 'email_code' }> => f.strategy === 'email_code'
      )
      if (!factor) {
        setError("Email codes aren't switched on for this app yet. Use Continue with Google instead.")
        return
      }
      await signIn.prepareFirstFactor({ strategy: 'email_code', emailAddressId: factor.emailAddressId })
      setCodeSent(true)
    } catch (err) {
      console.error('[sign-in email]', err)
      setError(clerkMessage(err) ?? "Couldn't send a code. Check the email address and try again.")
    } finally {
      setBusy(false)
    }
  }

  const checkCode = async () => {
    if (!isLoaded || !code.trim()) return
    setBusy(true)
    setError(null)
    try {
      const attempt = await signIn.attemptFirstFactor({ strategy: 'email_code', code: code.trim() })
      if (attempt.status === 'complete' && attempt.createdSessionId) {
        await setActive({ session: attempt.createdSessionId })
      } else {
        setError("Sign-in didn't finish. Ask for a new code and try again.")
      }
    } catch (err) {
      console.error('[sign-in code]', err)
      setError(clerkMessage(err) ?? "That code didn't work. Check it and try again.")
    } finally {
      setBusy(false)
    }
  }

  const input = 'mt-10 min-h-12 rounded-lg border border-input bg-card px-3 font-sans text-base text-foreground'

  return (
    <View>
      {codeSent ? (
        <>
          <Text className="mt-10 font-sans text-sm text-muted-foreground">
            We emailed a code to {email.trim()}. Enter it here.
          </Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder="6-digit code"
            accessibilityLabel="6-digit code"
            placeholderTextColor={colours.mutedForeground}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
            autoFocus
            className={input.replace('mt-10', 'mt-3')}
          />
        </>
      ) : (
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email address"
          accessibilityLabel="Email address"
          placeholderTextColor={colours.mutedForeground}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          autoCapitalize="none"
          autoCorrect={false}
          className={input}
        />
      )}

      <Pressable
        onPress={codeSent ? checkCode : sendCode}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={codeSent ? 'Sign in' : 'Email me a code'}
        accessibilityState={{ busy, disabled: busy }}
        className="mt-3 min-h-12 flex-row items-center justify-center rounded-lg bg-primary px-4 active:opacity-80"
      >
        {busy ? (
          <ActivityIndicator color="white" />
        ) : (
          <Text className="font-sans-semibold text-base text-primary-foreground">
            {codeSent ? 'Sign in' : 'Email me a code'}
          </Text>
        )}
      </Pressable>

      {codeSent && (
        <Pressable
          onPress={() => {
            setCodeSent(false)
            setCode('')
            setError(null)
          }}
          accessibilityRole="button"
          className="mt-1 min-h-11 items-center justify-center"
        >
          <Text className="font-sans-medium text-sm text-muted-foreground">Use a different email</Text>
        </Pressable>
      )}

      {error && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="mt-3 font-sans text-sm text-destructive">
          {error}
        </Text>
      )}
    </View>
  )
}
