/**
 * Phone photos of receipts are the worst case for OCR: uneven lighting, curled
 * paper, shadows across half the page. Cleaning the image up here moves the
 * needle far more than any Tesseract parameter does.
 */

/** Above this, detail is wasted and OCR just gets slower. */
const MAX_EDGE = 1600
/** Below this, glyph strokes are too thin for the LSTM recognizer. */
const MIN_WIDTH = 1000

export interface PreprocessResult {
  /** Binarized PNG handed to Tesseract. */
  blob: Blob
  /** Object URL for the preview thumbnail; revoke when done. */
  previewUrl: string
  width: number
  height: number
}

export interface PreprocessOptions {
  /** Extra clockwise rotation in degrees, for sideways photos. */
  rotation?: 0 | 90 | 180 | 270
  /** Skip binarization and only resize; useful when the receipt is glossy. */
  binarize?: boolean
}

async function loadBitmap(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      // 'from-image' applies the EXIF orientation, otherwise photos taken in
      // portrait come through rotated 90 degrees on iOS.
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      /* Safari < 16.4 lacks the options bag; fall through to the img path. */
    }
  }
  const url = URL.createObjectURL(file)
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Could not read that image file.'))
      img.src = url
    })
  } finally {
    // Revoking immediately is safe: decoding has already finished.
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

function sizeOf(source: ImageBitmap | HTMLImageElement) {
  return source instanceof HTMLImageElement
    ? { width: source.naturalWidth, height: source.naturalHeight }
    : { width: source.width, height: source.height }
}

/** Stretches the grey range so the darkest 2% is black and lightest 2% is white. */
function stretchContrast(grey: Uint8ClampedArray): void {
  const histogram = new Uint32Array(256)
  for (let i = 0; i < grey.length; i++) histogram[grey[i]]++

  const cut = Math.floor(grey.length * 0.02)
  let low = 0
  let high = 255
  let seen = 0
  for (let v = 0; v < 256; v++) {
    seen += histogram[v]
    if (seen > cut) {
      low = v
      break
    }
  }
  seen = 0
  for (let v = 255; v >= 0; v--) {
    seen += histogram[v]
    if (seen > cut) {
      high = v
      break
    }
  }
  if (high - low < 16) return

  const scale = 255 / (high - low)
  const lut = new Uint8ClampedArray(256)
  for (let v = 0; v < 256; v++) lut[v] = (v - low) * scale
  for (let i = 0; i < grey.length; i++) grey[i] = lut[grey[i]]
}

/**
 * Sauvola local thresholding. A global Otsu cut turns the shadowed half of a
 * photographed receipt into a solid black block; Sauvola adapts per region and
 * leaves genuinely blank areas white because their local variance is near zero.
 */
function sauvola(grey: Uint8ClampedArray, width: number, height: number): void {
  const radius = Math.max(7, Math.round(Math.min(width, height) / 24))
  const k = 0.25
  const R = 128
  const w1 = width + 1

  // Integral images of the value and its square, for O(1) window statistics.
  const sum = new Float64Array(w1 * (height + 1))
  const sumSq = new Float64Array(w1 * (height + 1))
  for (let y = 0; y < height; y++) {
    let rowSum = 0
    let rowSumSq = 0
    for (let x = 0; x < width; x++) {
      const v = grey[y * width + x]
      rowSum += v
      rowSumSq += v * v
      sum[(y + 1) * w1 + x + 1] = sum[y * w1 + x + 1] + rowSum
      sumSq[(y + 1) * w1 + x + 1] = sumSq[y * w1 + x + 1] + rowSumSq
    }
  }

  const out = new Uint8ClampedArray(grey.length)
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius)
    const y1 = Math.min(height - 1, y + radius)
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius)
      const x1 = Math.min(width - 1, x + radius)
      const area = (y1 - y0 + 1) * (x1 - x0 + 1)

      const a = y1 + 1
      const b = y0
      const total = sum[a * w1 + x1 + 1] - sum[b * w1 + x1 + 1] - sum[a * w1 + x0] + sum[b * w1 + x0]
      const totalSq =
        sumSq[a * w1 + x1 + 1] - sumSq[b * w1 + x1 + 1] - sumSq[a * w1 + x0] + sumSq[b * w1 + x0]

      const mean = total / area
      const variance = Math.max(0, totalSq / area - mean * mean)
      const threshold = mean * (1 + k * (Math.sqrt(variance) / R - 1))
      out[y * width + x] = grey[y * width + x] > threshold ? 255 : 0
    }
  }
  grey.set(out)
}

export async function preprocessImage(
  file: Blob,
  { rotation = 0, binarize = true }: PreprocessOptions = {},
): Promise<PreprocessResult> {
  const source = await loadBitmap(file)
  const natural = sizeOf(source)
  if (!natural.width || !natural.height) throw new Error('That image looks empty.')

  const swapped = rotation === 90 || rotation === 270
  const srcW = swapped ? natural.height : natural.width
  const srcH = swapped ? natural.width : natural.height

  let scale = Math.min(1, MAX_EDGE / Math.max(srcW, srcH))
  if (srcW * scale < MIN_WIDTH) scale = Math.min(2, MIN_WIDTH / srcW)

  const width = Math.max(1, Math.round(srcW * scale))
  const height = Math.max(1, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas is unavailable in this browser.')

  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.drawImage(
    source as CanvasImageSource,
    (-natural.width * scale) / 2,
    (-natural.height * scale) / 2,
    natural.width * scale,
    natural.height * scale,
  )
  ctx.restore()
  if (source instanceof ImageBitmap) source.close()

  const image = ctx.getImageData(0, 0, width, height)
  const pixels = image.data
  const grey = new Uint8ClampedArray(width * height)
  for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
    // Rec. 601 luma; green dominates perceived brightness.
    grey[p] = (pixels[i] * 299 + pixels[i + 1] * 587 + pixels[i + 2] * 114) / 1000
  }

  stretchContrast(grey)
  if (binarize) sauvola(grey, width, height)

  for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
    pixels[i] = pixels[i + 1] = pixels[i + 2] = grey[p]
    pixels[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Could not process that image.')

  return { blob, previewUrl: URL.createObjectURL(blob), width, height }
}
