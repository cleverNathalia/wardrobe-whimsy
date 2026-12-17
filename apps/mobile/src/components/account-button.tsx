import { useState } from 'react'
import { Alert, Modal, Pressable, Text, View } from 'react-native'
import { useAuth, useUser } from '@clerk/expo'
import { Image } from 'expo-image'
import * as WebBrowser from 'expo-web-browser'
import { SafeAreaView } from 'react-native-safe-area-context'
import { apiUrl } from '@/lib/api'

/** First letters of the name, or of the email when there's no name. */
function initials(name: string | null | undefined, email: string | undefined) {
  const source = name?.trim() || email || '?'
  const parts = source.split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : source[0]).toUpperCase()
}

function Avatar({ size, imageUrl, fallback }: { size: number; imageUrl?: string; fallback: string }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className="items-center justify-center overflow-hidden bg-secondary"
    >
      {imageUrl ? (
        <Image source={{ uri: imageUrl }} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <Text className="font-sans-semibold text-secondary-foreground" style={{ fontSize: size * 0.4 }}>
          {fallback}
        </Text>
      )}
    </View>
  )
}

/**
 * The signed-in user's picture, like the website's Clerk account button.
 * Tapping it opens a sheet with who's signed in, a way to manage the account
 * and sign out. Managing the account opens the website's Settings page, which
 * has Clerk's full profile editor, rather than a native copy of it.
 */
export function AccountButton() {
  const { user } = useUser()
  const { signOut } = useAuth()
  const [open, setOpen] = useState(false)

  if (!user) return null

  const name = user.fullName || user.firstName || user.username
  const email = user.primaryEmailAddress?.emailAddress
  const fallback = initials(name, email)

  const manageAccount = () => {
    setOpen(false)
    void WebBrowser.openBrowserAsync(apiUrl('/settings'))
  }

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'You can sign back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          setOpen(false)
          void signOut()
        },
      },
    ])

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Your account"
        hitSlop={8}
        className="active:opacity-70"
      >
        <Avatar size={32} imageUrl={user.imageUrl} fallback={fallback} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View className="flex-1 justify-end bg-black/30">
          {/* Tapping outside the sheet closes it. A sibling behind the sheet, not
              its parent: a pressable parent makes iOS read the whole sheet as one
              "Close" button, so VoiceOver couldn't reach the rows inside. */}
          <Pressable
            className="absolute inset-0"
            onPress={() => setOpen(false)}
            accessible={false}
            importantForAccessibility="no"
          />
          <View accessibilityViewIsModal onAccessibilityEscape={() => setOpen(false)}>
            <SafeAreaView edges={['bottom']} className="rounded-t-2xl bg-background px-4 pb-4 pt-5">
              <View className="flex-row items-center gap-3 pb-4">
                <Avatar size={48} imageUrl={user.imageUrl} fallback={fallback} />
                <View className="flex-1">
                  {name && (
                    <Text numberOfLines={1} className="font-sans-semibold text-base text-foreground">
                      {name}
                    </Text>
                  )}
                  {email && (
                    <Text numberOfLines={1} className="font-sans text-sm text-muted-foreground">
                      {email}
                    </Text>
                  )}
                </View>
              </View>

              <View className="overflow-hidden rounded-xl border border-border bg-card">
                <SheetRow label="Manage account" hint="Profile, email, password and Google Drive, on the website" onPress={manageAccount} />
                <View className="h-px bg-border" />
                <SheetRow label="Sign out" destructive onPress={confirmSignOut} />
              </View>

              {/* A visible way out for anyone who can't tap the dimmed area or swipe back. */}
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                className="mt-3 min-h-12 items-center justify-center rounded-xl active:bg-muted"
              >
                <Text className="font-sans-medium text-base text-foreground">Close</Text>
              </Pressable>
            </SafeAreaView>
          </View>
        </View>
      </Modal>
    </>
  )
}

function SheetRow({
  label,
  hint,
  destructive,
  onPress,
}: {
  label: string
  hint?: string
  destructive?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      className="min-h-14 flex-row items-center justify-between gap-3 px-4 py-3 active:bg-muted"
    >
      <View className="flex-1">
        <Text className={`font-sans-medium text-base ${destructive ? 'text-destructive' : 'text-foreground'}`}>
          {label}
        </Text>
        {hint && <Text className="font-sans text-xs text-muted-foreground">{hint}</Text>}
      </View>
      {!destructive && <Text className="font-sans-medium text-base text-muted-foreground">→</Text>}
    </Pressable>
  )
}
