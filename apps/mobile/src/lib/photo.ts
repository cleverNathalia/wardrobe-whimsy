import type { ImagePickerOptions } from 'expo-image-picker'

/** A photo on the device, ready to show as a preview and to upload. */
export interface LocalPhoto {
  uri: string
  width: number
  height: number
}

export type PhotoSource = 'camera' | 'library'

export class PhotoPermissionError extends Error {
  constructor(readonly source: PhotoSource) {
    super(
      source === 'camera'
        ? 'Camera access is off for this app. Turn it on in your phone settings to take a photo.'
        : 'Photo access is off for this app. Turn it on in your phone settings to choose a photo.'
    )
    this.name = 'PhotoPermissionError'
  }
}

/** The phone's copy of the app (e.g. an out-of-date Expo Go) lacks the camera or photo tools. */
export class PhotoToolsMissingError extends Error {
  constructor() {
    super("This version of the app can't open the camera or your photos. Try updating Expo Go, or the app.")
    this.name = 'PhotoToolsMissingError'
  }
}

/*
 * The picker and resizer are native modules, loaded only when a photo is
 * actually taken or saved. Imported at the top, a missing native module would
 * crash the whole screen on open — as a missing ExpoCrypto once crashed the
 * sign-in screen — instead of showing a message when the button is tapped.
 */
async function load<T>(importer: () => Promise<T>): Promise<T> {
  try {
    return await importer()
  } catch {
    throw new PhotoToolsMissingError()
  }
}

/**
 * Takes a photo or lets the user pick one. Null when they back out.
 * Throws PhotoPermissionError when they have said no to access.
 */
export async function pickPhoto(source: PhotoSource): Promise<LocalPhoto | null> {
  const ImagePicker = await load(() => import('expo-image-picker'))

  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permission.granted) throw new PhotoPermissionError(source)

  const options: ImagePickerOptions = { mediaTypes: ['images'], quality: 1 }
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)

  const asset = result.canceled ? undefined : result.assets[0]
  return asset ? { uri: asset.uri, width: asset.width, height: asset.height } : null
}

/** The server stores photos at most this many pixels on the long edge. */
const MAX_EDGE = 1600

/**
 * Shrinks a photo to what the server would keep anyway, as a JPEG. A phone
 * camera's original is often bigger than the 4.5 MB a request to the web app
 * can carry, and sending pixels the server throws away is slow on mobile data.
 *
 * Returns it as a file that can go straight into FormData. Expo's fetch only
 * takes real files there: React Native's old `{ uri, name, type }` stand-in
 * fails with "Unsupported FormDataPart implementation".
 */
export async function preparePhotoForUpload(photo: LocalPhoto): Promise<Blob> {
  const [{ ImageManipulator, SaveFormat }, { File }] = await Promise.all([
    load(() => import('expo-image-manipulator')),
    load(() => import('expo-file-system')),
  ])

  const context = ImageManipulator.manipulate(photo.uri)
  if (Math.max(photo.width, photo.height) > MAX_EDGE) {
    context.resize(photo.width >= photo.height ? { width: MAX_EDGE } : { height: MAX_EDGE })
  }
  const image = await context.renderAsync()
  const { uri } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 })
  return new File(uri)
}
