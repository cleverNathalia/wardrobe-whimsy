import { useCallback, useRef } from 'react'
import { useFocusEffect } from 'expo-router'

/**
 * Reloads a screen's data when the user comes back to it — from adding,
 * editing or deleting an item — so it shows the change. The first focus is
 * skipped, because the screen has only just loaded.
 */
export function useRefreshOnReturn(refresh: () => Promise<void>) {
  const focusedBefore = useRef(false)
  useFocusEffect(
    useCallback(() => {
      if (focusedBefore.current) void refresh()
      focusedBefore.current = true
    }, [refresh])
  )
}
