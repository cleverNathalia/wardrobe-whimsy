/**
 * A tiny page, run in a hidden WebView, that turns a photo into raw pixels.
 *
 * React Native can show a photo but has no way to read its pixels, which
 * picking a colour from it needs. A WebView has the browser's canvas, the
 * same tool the website samples colours with. Nothing is downloaded: the
 * page is inline and the photo is sent to it as a data URL, so the photo
 * never leaves the phone, as on the website.
 */

/** Long edge of the pixel grid sent back: enough to tap accurately, small enough to send quickly. */
export const PIXELS_MAX_EDGE = 400

export type PixelsPageMessage =
  | { type: 'ready' }
  | { type: 'pixels'; id: number; width: number; height: number; /** RGBA bytes, base64. */ data: string }
  | { type: 'error'; id: number; message: string }

export interface PixelsRequest {
  type: 'read'
  id: number
  /** A `data:image/jpeg;base64,…` URL. */
  image: string
}

export const PHOTO_PIXELS_PAGE = `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body>
<canvas id="canvas"></canvas>
<script>
  const MAX_EDGE = ${PIXELS_MAX_EDGE};
  const send = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message));

  function read(request) {
    const image = new Image();
    image.onload = function () {
      try {
        const fit = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
        const width = Math.max(1, Math.round(image.naturalWidth * fit));
        const height = Math.max(1, Math.round(image.naturalHeight * fit));
        const canvas = document.getElementById('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, width, height);
        const bytes = context.getImageData(0, 0, width, height).data;

        // btoa wants a "binary string"; built in chunks, as one call per byte is slow
        // and one call for all of them overflows the stack.
        let binary = '';
        for (let i = 0; i < bytes.length; i += 0x8000) {
          binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        }
        send({ type: 'pixels', id: request.id, width: width, height: height, data: btoa(binary) });
      } catch (err) {
        send({ type: 'error', id: request.id, message: String((err && err.message) || err) });
      }
    };
    image.onerror = function () {
      send({ type: 'error', id: request.id, message: "Couldn't open that photo." });
    };
    image.src = request.image;
  }

  function onMessage(event) {
    let request;
    try {
      request = JSON.parse(event.data);
    } catch (err) {
      return;
    }
    if (request && request.type === 'read') read(request);
  }

  // Android delivers messages to document, iOS to window.
  window.addEventListener('message', onMessage);
  document.addEventListener('message', onMessage);
  send({ type: 'ready' });
</script>
</body>
</html>`
