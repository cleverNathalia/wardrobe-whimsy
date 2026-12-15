import { useEffect, useState } from 'react'
import { Image, type ImageProps } from 'expo-image'
import { smallPhotoUrl } from '@wardrobe-whimsy/api-client'
import { apiUrl, useGetToken } from '@/lib/api'

type AuthedImageProps = Omit<ImageProps, 'source'> & {
  /** An API-relative image path, e.g. "/api/drive/image/abc". */
  path: string
  /**
   * `small` for lists, grids, cards and collages: a version about 640px across
   * instead of the stored 1600px, so it loads several times faster. `full`
   * for a photo shown on its own page or being edited.
   */
  size: 'small' | 'full'
}

/**
 * Photos live in the user's Google Drive and are served through the web app,
 * which checks who is asking — so, like any other API call, the request has
 * to carry the user's token.
 *
 * Cached by path rather than by URL + token: the token changes every minute,
 * the photo behind a path never does.
 */
export function AuthedImage({ path, size, ...props }: AuthedImageProps) {
  const getToken = useGetToken()
  const [token, setToken] = useState<string | null>(null)
  const sizedPath = size === 'small' ? smallPhotoUrl(path) : path

  useEffect(() => {
    let live = true
    void getToken().then((value) => {
      if (live) setToken(value)
    })
    return () => {
      live = false
    }
  }, [getToken])

  return (
    <Image
      {...props}
      source={
        token ? { uri: apiUrl(sizedPath), headers: { Authorization: `Bearer ${token}` }, cacheKey: sizedPath } : null
      }
      cachePolicy="disk"
      transition={150}
    />
  )
}
