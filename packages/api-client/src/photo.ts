/** Where the website serves photos from the user's Google Drive. */
const DRIVE_PHOTO_PREFIX = '/api/drive/image/'

/** The longest edge, in pixels, of the small version of a photo. */
export const SMALL_PHOTO_EDGE = 640

/**
 * The small version of a Drive photo, for lists, grids, cards and collages.
 * Photos are stored at up to 1600px, which is far more than a thumbnail needs.
 *
 * Anything that isn't a Drive photo, such as a local preview or a Google
 * Photos link, is returned unchanged.
 */
export function smallPhotoUrl(url: string): string {
  if (!url.startsWith(DRIVE_PHOTO_PREFIX) || url.endsWith('/small')) return url
  return `${url}/small`
}
