/**
 * The web page that cuts backgrounds out, run in a hidden WebView on the phone.
 *
 * The website removes backgrounds in the browser with transformers.js and the
 * BRIA RMBG-1.4 model (apps/web/lib/background-removal.worker.ts). React
 * Native has no WebAssembly, and the native ML libraries need a custom build
 * rather than Expo Go — but a WebView is a browser, so the phone runs the very
 * same model the same way: on the device, with no server, no API key and no
 * per-image cost. The photo never leaves the phone until the item is saved.
 *
 * The model is downloaded from Hugging Face the first time (about 45 MB) and
 * then comes from the WebView's cache.
 *
 * RMBG-1.4 is licensed for noncommercial use, the same terms as this project
 * (see LICENSE.md). Anyone forking this for commercial use must replace it.
 *
 * Keep the model settings in step with the website's worker.
 */

/** Messages from the page to the app. */
export type PageMessage =
  | { type: 'ready' }
  | { type: 'load-error'; message: string }
  | { type: 'stage'; id: number; stage: 'loading-model' | 'processing' }
  | { type: 'result'; id: number; image: string }
  | { type: 'error'; id: number; message: string }

/** Messages from the app to the page. `image` is a data: URL. */
export interface CutOutRequest {
  type: 'cut-out'
  id: number
  image: string
}

/** The same transformers.js release the website uses. */
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0'

export const BACKGROUND_REMOVAL_PAGE = `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body>
<script>
  // A module that fails to load (no signal, CDN down) never runs, so say so here.
  window.addEventListener('error', function (event) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'load-error',
      message: (event && event.message) || 'Background removal could not start.'
    }));
  });
</script>
<script type="module">
  import { AutoModel, AutoProcessor, RawImage } from '${TRANSFORMERS_URL}';

  const send = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message));

  // As on the website: RMBG-1.4's config names the wrong architecture, and it
  // ships no usable preprocessor config, so both are given here.
  const MODEL_ID = 'briaai/RMBG-1.4';
  const MODEL_OPTIONS = { config: { model_type: 'custom' } };
  const PROCESSOR_OPTIONS = {
    config: {
      do_normalize: true,
      do_pad: false,
      do_rescale: true,
      do_resize: true,
      image_mean: [0.5, 0.5, 0.5],
      image_std: [1, 1, 1],
      resample: 2,
      rescale_factor: 1 / 255,
      size: { width: 1024, height: 1024 },
    },
  };

  let loading = null;
  function load() {
    if (!loading) {
      loading = Promise.all([
        AutoModel.from_pretrained(MODEL_ID, MODEL_OPTIONS),
        AutoProcessor.from_pretrained(MODEL_ID, PROCESSOR_OPTIONS),
      ]).catch((err) => {
        loading = null;
        throw err;
      });
    }
    return loading;
  }

  // Lets the "processing" message go out before the long synchronous work.
  const yieldToApp = () => new Promise((resolve) => setTimeout(resolve, 0));

  async function cutOut(id, dataUrl) {
    send({ type: 'stage', id, stage: 'loading-model' });
    const [model, processor] = await load();
    send({ type: 'stage', id, stage: 'processing' });
    await yieldToApp();

    // The app has already resized the photo and turned it the right way up.
    const image = new Image();
    image.src = dataUrl;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);

    const { pixel_values } = await processor(RawImage.fromCanvas(canvas).rgb());
    const { output } = await model({ input: pixel_values });
    const mask = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(width, height);

    const frame = context.getImageData(0, 0, width, height);
    const pixels = width * height;
    if (mask.data.length !== pixels) {
      throw new Error('Mask/image size mismatch: mask has ' + mask.data.length + ' values, image has ' + pixels + ' pixels');
    }
    // The mask becomes the alpha channel, so the item keeps its own pixels.
    for (let i = 0; i < pixels; i += 1) frame.data[i * 4 + 3] = mask.data[i];
    context.putImageData(frame, 0, 0);

    // WebP keeps the transparency and is a fraction of a PNG's size, which
    // matters for the 4.5 MB request limit. Browsers that can't write WebP
    // hand back a PNG instead.
    const webp = canvas.toDataURL('image/webp', 0.9);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
  }

  async function onMessage(event) {
    let request;
    try {
      request = JSON.parse(event.data);
    } catch {
      return;
    }
    if (!request || request.type !== 'cut-out') return;

    try {
      send({ type: 'result', id: request.id, image: await cutOut(request.id, request.image) });
    } catch (err) {
      send({ type: 'error', id: request.id, message: (err && err.message) || String(err) });
    }
  }

  // Android delivers the app's messages on document, iOS on window.
  window.addEventListener('message', onMessage);
  document.addEventListener('message', onMessage);
  send({ type: 'ready' });
</script>
</body>
</html>`
