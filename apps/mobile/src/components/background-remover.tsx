import { useCallback, useRef, useState, type ComponentType, type ReactNode } from 'react'
import type { WebView as WebViewType, WebViewMessageEvent, WebViewProps } from 'react-native-webview'
import { apiUrl } from '@/lib/api'
import { BACKGROUND_REMOVAL_PAGE, type CutOutRequest, type PageMessage } from '@/lib/background-removal-page'
import { photoAsDataUrl, saveCutOut, type LocalPhoto } from '@/lib/photo'

export type RemovalStage = 'loading-model' | 'processing'

/** How long to wait for the page and its code to load before giving up. */
const START_TIMEOUT_MS = 60_000

interface Waiting {
  resolve: () => void
  reject: (err: Error) => void
}

interface Request {
  id: number
  resolve: (dataUrl: string) => void
  reject: (err: Error) => void
  onStage: (stage: RemovalStage) => void
}

/**
 * Background removal on the phone, in a hidden WebView (see
 * background-removal-page.ts for why a WebView).
 *
 * Render `host` somewhere on the screen. The WebView is only created the first
 * time a background is removed, then kept while the screen is open, so the
 * model loads once however many photos are tried.
 */
export function useBackgroundRemover(): {
  host: ReactNode
  removeBackground: (photo: LocalPhoto, onStage: (stage: RemovalStage) => void) => Promise<LocalPhoto>
} {
  // The WebView is a native module, loaded on first use like the photo tools.
  const [WebView, setWebView] = useState<ComponentType<WebViewProps & { ref?: unknown }> | null>(null)

  const webView = useRef<WebViewType | null>(null)
  const ready = useRef<Promise<void> | null>(null)
  const waiting = useRef<Waiting | null>(null)
  const request = useRef<Request | null>(null)
  const nextId = useRef(0)

  /**
   * Fails whatever is in flight and removes the WebView. The next attempt
   * mounts a fresh one, which only reports "ready" once someone is waiting.
   */
  const reset = useCallback((err: Error) => {
    waiting.current?.reject(err)
    waiting.current = null
    request.current?.reject(err)
    request.current = null
    ready.current = null
    setWebView(null)
  }, [])

  const start = useCallback(() => {
    if (!ready.current) {
      ready.current = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => reset(new Error('Background removal took too long to start. Check your connection and try again.')),
          START_TIMEOUT_MS
        )
        waiting.current = {
          resolve: () => {
            clearTimeout(timer)
            resolve()
          },
          reject: (err) => {
            clearTimeout(timer)
            reject(err)
          },
        }
      })
      // Mounting the WebView is what starts the page loading.
      import('react-native-webview').then(
        (module) => setWebView(() => module.WebView as ComponentType<WebViewProps & { ref?: unknown }>),
        () => reset(new Error("This version of the app can't remove backgrounds. Try updating Expo Go, or the app."))
      )
    }
    return ready.current
  }, [reset])

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      let message: PageMessage
      try {
        message = JSON.parse(event.nativeEvent.data) as PageMessage
      } catch {
        return
      }

      if (message.type === 'ready') {
        waiting.current?.resolve()
        waiting.current = null
        return
      }
      if (message.type === 'load-error') {
        reset(new Error(message.message))
        return
      }

      const current = request.current
      if (!current || current.id !== message.id) return
      if (message.type === 'stage') {
        current.onStage(message.stage)
      } else if (message.type === 'result') {
        request.current = null
        current.resolve(message.image)
      } else {
        request.current = null
        current.reject(new Error(message.message))
      }
    },
    [reset]
  )

  const removeBackground = useCallback(
    async (photo: LocalPhoto, onStage: (stage: RemovalStage) => void): Promise<LocalPhoto> => {
      onStage('loading-model')
      const [{ dataUrl, width, height }] = await Promise.all([photoAsDataUrl(photo), start()])

      const id = nextId.current++
      const result = await new Promise<string>((resolve, reject) => {
        request.current = { id, resolve, reject, onStage }
        webView.current?.postMessage(JSON.stringify({ type: 'cut-out', id, image: dataUrl } satisfies CutOutRequest))
      })
      return saveCutOut(result, width, height)
    },
    [start]
  )

  const host = WebView ? (
    <WebView
      ref={webView}
      // An https origin, so the page counts as secure and may cache the model.
      source={{ html: BACKGROUND_REMOVAL_PAGE, baseUrl: apiUrl('/') }}
      originWhitelist={['*']}
      onMessage={onMessage}
      onError={() => reset(new Error('Background removal could not start. Check your connection and try again.'))}
      // The model can be too much for a phone's memory; start fresh next time.
      onRenderProcessGone={() => reset(new Error('The phone ran out of memory removing the background.'))}
      onContentProcessDidTerminate={() => reset(new Error('The phone ran out of memory removing the background.'))}
      style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
      pointerEvents="none"
    />
  ) : null

  return { host, removeBackground }
}
