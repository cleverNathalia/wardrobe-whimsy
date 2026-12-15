import { useCallback, useRef, useState, type ComponentType, type ReactNode } from 'react'
import type { WebView as WebViewType, WebViewMessageEvent, WebViewProps } from 'react-native-webview'
import { apiUrl } from '@/lib/api'
import { photoAsDataUrl, type LocalPhoto } from '@/lib/photo'
import { PHOTO_PIXELS_PAGE, type PixelsPageMessage, type PixelsRequest } from '@/lib/photo-pixels-page'

/** A photo's pixels, as a canvas's `getImageData` gives them. */
export interface Pixels {
  width: number
  height: number
  /** RGBA, four bytes a pixel, row by row. */
  data: Uint8ClampedArray
}

/** The page is inline, so it's ready almost at once; this only catches a WebView that never starts. */
const START_TIMEOUT_MS = 15_000

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const BASE64_VALUES = new Map([...BASE64].map((char, index) => [char, index]))

/** Base64 to bytes, without relying on `atob` being there. */
function decodeBase64(text: string): Uint8ClampedArray {
  const clean = text.replace(/=+$/, '')
  const bytes = new Uint8ClampedArray(Math.floor((clean.length * 3) / 4))
  let buffer = 0
  let bits = 0
  let index = 0
  for (const char of clean) {
    buffer = (buffer << 6) | (BASE64_VALUES.get(char) ?? 0)
    bits += 6
    if (bits >= 8) {
      bits -= 8
      bytes[index++] = (buffer >> bits) & 0xff
    }
  }
  return bytes
}

interface Pending {
  id: number
  resolve: (pixels: Pixels) => void
  reject: (err: Error) => void
}

/**
 * Reads a photo's pixels in a hidden WebView (see photo-pixels-page.ts for
 * why). Render `host` somewhere on the screen; the WebView is only created
 * the first time a photo is read.
 */
export function usePhotoPixels(): { host: ReactNode; readPixels: (photo: LocalPhoto) => Promise<Pixels> } {
  const [WebView, setWebView] = useState<ComponentType<WebViewProps & { ref?: unknown }> | null>(null)
  const webView = useRef<WebViewType | null>(null)
  const ready = useRef<Promise<void> | null>(null)
  const markReady = useRef<(() => void) | null>(null)
  const pending = useRef<Pending | null>(null)
  const nextId = useRef(0)

  const fail = useCallback((err: Error) => {
    pending.current?.reject(err)
    pending.current = null
    ready.current = null
    markReady.current = null
    setWebView(null)
  }, [])

  const start = useCallback(() => {
    if (!ready.current) {
      ready.current = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error("Couldn't open the photo. Please try again."))
          fail(new Error("Couldn't open the photo. Please try again."))
        }, START_TIMEOUT_MS)
        markReady.current = () => {
          clearTimeout(timer)
          resolve()
        }
      })
      import('react-native-webview').then(
        (module) => setWebView(() => module.WebView as ComponentType<WebViewProps & { ref?: unknown }>),
        () => fail(new Error("This version of the app can't read photos. Try updating Expo Go, or the app."))
      )
    }
    return ready.current
  }, [fail])

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    let message: PixelsPageMessage
    try {
      message = JSON.parse(event.nativeEvent.data) as PixelsPageMessage
    } catch {
      return
    }

    if (message.type === 'ready') {
      markReady.current?.()
      markReady.current = null
      return
    }

    const current = pending.current
    if (!current || current.id !== message.id) return
    pending.current = null
    if (message.type === 'pixels') {
      current.resolve({ width: message.width, height: message.height, data: decodeBase64(message.data) })
    } else {
      current.reject(new Error(message.message))
    }
  }, [])

  const readPixels = useCallback(
    async (photo: LocalPhoto): Promise<Pixels> => {
      const [{ dataUrl }] = await Promise.all([photoAsDataUrl(photo), start()])
      // Only the latest photo matters; an older read still in flight is dropped.
      pending.current?.reject(new Error('Another photo was chosen.'))
      const id = nextId.current++
      return new Promise<Pixels>((resolve, reject) => {
        pending.current = { id, resolve, reject }
        webView.current?.postMessage(JSON.stringify({ type: 'read', id, image: dataUrl } satisfies PixelsRequest))
      })
    },
    [start]
  )

  const host = WebView ? (
    <WebView
      ref={webView}
      source={{ html: PHOTO_PIXELS_PAGE, baseUrl: apiUrl('/') }}
      originWhitelist={['*']}
      onMessage={onMessage}
      onError={() => fail(new Error("Couldn't open the photo. Please try again."))}
      onRenderProcessGone={() => fail(new Error('The phone ran out of memory opening the photo.'))}
      onContentProcessDidTerminate={() => fail(new Error('The phone ran out of memory opening the photo.'))}
      style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
      pointerEvents="none"
    />
  ) : null

  return { host, readPixels }
}
