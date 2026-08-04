import { createWorker, OEM, PSM, type Worker } from 'tesseract.js'

/**
 * tesseract.js 7 ships tesseract.js-core 7, which is the Tesseract 5.5.3 engine
 * compiled to WebAssembly. Nothing here touches a server: the core and the
 * language data are fetched once from the CDN and then cached in IndexedDB.
 */
export const TESSERACT_ENGINE_VERSION = '5.5.3'

/** Latin + Indonesian covers the receipts this app targets. */
const LANGS = ['eng', 'ind']

export interface OcrLine {
  text: string
  confidence: number
  top: number
  bottom: number
}

export interface OcrResult {
  text: string
  lines: OcrLine[]
  confidence: number
}

export type OcrPhase = 'loading' | 'recognizing' | 'done'

export interface OcrProgress {
  phase: OcrPhase
  /** 0-1 within the current phase. */
  progress: number
  message: string
}

type ProgressHandler = (progress: OcrProgress) => void

let workerPromise: Promise<Worker> | null = null
let activeHandler: ProgressHandler | null = null

const PHASE_LABELS: Record<string, string> = {
  'loading tesseract core': 'Loading OCR engine',
  'initializing tesseract': 'Starting engine',
  'loading language traineddata': 'Loading language data',
  'initializing api': 'Preparing recognizer',
  'recognizing text': 'Reading receipt',
}

function report(status: string, progress: number) {
  if (!activeHandler) return
  const phase: OcrPhase = status === 'recognizing text' ? 'recognizing' : 'loading'
  activeHandler({
    phase,
    progress,
    message: PHASE_LABELS[status] ?? 'Working',
  })
}

async function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = createWorker(LANGS, OEM.LSTM_ONLY, {
      // The legacy engine is a separate multi-megabyte download that the LSTM
      // recognizer does not need.
      legacyCore: false,
      legacyLang: false,
      logger: (m) => report(m.status, m.progress),
    }).catch((error) => {
      // A failed load must not poison every later attempt.
      workerPromise = null
      throw error
    })
  }
  return workerPromise
}

/** Warms the engine up in the background while the user frames their photo. */
export function preloadOcr(): void {
  void getWorker().catch(() => {
    /* Surfaced later, when the user actually runs a scan. */
  })
}

function flattenLines(blocks: NonNullable<Awaited<ReturnType<Worker['recognize']>>['data']['blocks']>): OcrLine[] {
  const lines: OcrLine[] = []
  for (const block of blocks) {
    for (const paragraph of block.paragraphs ?? []) {
      for (const line of paragraph.lines ?? []) {
        const text = line.text.replace(/\s+/g, ' ').trim()
        if (!text) continue
        lines.push({
          text,
          confidence: line.confidence,
          top: line.bbox.y0,
          bottom: line.bbox.y1,
        })
      }
    }
  }
  // Receipts read top to bottom; block order is not guaranteed to.
  return lines.sort((a, b) => a.top - b.top)
}

export async function recognizeReceipt(
  image: Blob,
  onProgress?: ProgressHandler,
): Promise<OcrResult> {
  activeHandler = onProgress ?? null
  try {
    const worker = await getWorker()
    await worker.setParameters({
      // A receipt is one narrow column of text of varying sizes.
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      // Keeps the run of spaces between an item name and its price, which is
      // the main cue for telling the two apart.
      preserve_interword_spaces: '1',
      // The image comes from a phone camera with no meaningful DPI metadata.
      user_defined_dpi: '300',
    })

    const { data } = await worker.recognize(image, {}, { text: true, blocks: true })
    onProgress?.({ phase: 'done', progress: 1, message: 'Done' })

    return {
      text: data.text ?? '',
      lines: data.blocks ? flattenLines(data.blocks) : [],
      confidence: data.confidence ?? 0,
    }
  } finally {
    activeHandler = null
  }
}

export async function terminateOcr(): Promise<void> {
  const pending = workerPromise
  workerPromise = null
  if (!pending) return
  try {
    const worker = await pending
    await worker.terminate()
  } catch {
    /* Already gone. */
  }
}
