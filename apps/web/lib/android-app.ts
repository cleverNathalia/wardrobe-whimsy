/**
 * The Android app, until it is on Google Play.
 *
 * Each build is published as a GitHub release on the (public) repo, always
 * with this file name, so GitHub's "latest" link always gets the newest one
 * and the website never needs changing for a new build. Publish a build with
 * `apps/mobile/scripts/publish-apk.sh <EAS build id>`.
 */
export const LATEST_APK_URL =
  'https://github.com/cleverNathalia/wardrobe-whimsy/releases/latest/download/wardrobe-whimsy.apk'

/**
 * Our own address for the download. Links and the QR code use this rather
 * than GitHub's, so the APK can move (to Google Play, say) without breaking
 * any link people have shared.
 */
export const APK_DOWNLOAD_PATH = '/download/android'

/** The page with the download button and install steps. */
export const ANDROID_PAGE_PATH = '/android'

/** Roughly, for the "use Wi-Fi" note. The universal APK holds every CPU type. */
export const APK_SIZE_LABEL = 'about 100 MB'
