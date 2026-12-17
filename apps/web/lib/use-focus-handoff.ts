'use client'

import { useEffect, useRef } from 'react'

const FOCUSABLE = 'button:not([disabled]), a[href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * Keeps keyboard focus in the right place for an inline panel that replaces
 * the button that opened it, such as a "Change" button swapped for a list of
 * choices with Save and Cancel.
 *
 * Without it, opening the panel unmounts the focused button and focus falls
 * back to the top of the page, so a keyboard or screen reader user loses
 * their place twice: once on opening, again on closing.
 *
 * Attach `panelRef` to the panel and `triggerRef` to the opening button.
 */
export function useFocusHandoff<
  Trigger extends HTMLElement = HTMLButtonElement,
  Panel extends HTMLElement = HTMLDivElement,
>(open: boolean) {
  const triggerRef = useRef<Trigger>(null)
  const panelRef = useRef<Panel>(null)
  const wasOpen = useRef(open)

  useEffect(() => {
    if (wasOpen.current === open) return
    wasOpen.current = open

    if (open) panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    else triggerRef.current?.focus()
  }, [open])

  return { triggerRef, panelRef }
}
