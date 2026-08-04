import { useEffect, useRef, useState } from 'react'
import { preprocessImage } from '../lib/preprocess'
import { recognizeReceipt, TESSERACT_ENGINE_VERSION, type OcrProgress } from '../lib/ocr'
import { parseReceipt, type ParsedReceipt } from '../lib/parseReceipt'
import { Button, Card, Notice } from './ui'

type Rotation = 0 | 90 | 180 | 270

interface Props {
  onScanned: (parsed: ParsedReceipt, rawText: string) => void
  onManualEntry: () => void
  hasExistingBill: boolean
  onResume: () => void
}

export function ScanStep({ onScanned, onManualEntry, hasExistingBill, onResume }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [rotation, setRotation] = useState<Rotation>(0)
  const [progress, setProgress] = useState<OcrProgress | null>(null)
  const [error, setError] = useState<string | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const previewRef = useRef<string | null>(null)

  function showPreview(url: string | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = url
    setPreview(url)
  }

  // Render the preview through the same pipeline the scan uses, minus the
  // binarization, so what the user sees is what Tesseract will get.
  useEffect(() => {
    if (!file) return
    let cancelled = false
    preprocessImage(file, { rotation, binarize: false })
      .then((result) => {
        if (cancelled) {
          URL.revokeObjectURL(result.previewUrl)
          return
        }
        showPreview(result.previewUrl)
      })
      .catch(() => setError('Could not read that image. Try another photo.'))
    return () => {
      cancelled = true
    }
  }, [file, rotation])

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    [],
  )

  const busy = progress !== null

  function pick(next: File | null | undefined) {
    if (!next) return
    setError(null)
    setRotation(0)
    setFile(next)
  }

  async function runScan() {
    if (!file) return
    setError(null)
    setProgress({ phase: 'loading', progress: 0, message: 'Preparing image' })
    try {
      const processed = await preprocessImage(file, { rotation })
      showPreview(processed.previewUrl)

      const result = await recognizeReceipt(processed.blob, setProgress)
      if (result.lines.length === 0) {
        setError('No text was found. Try a straighter, better-lit photo of the receipt.')
        setProgress(null)
        return
      }
      onScanned(parseReceipt(result.lines), result.text)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Scanning failed. Please try again.')
    } finally {
      setProgress(null)
    }
  }

  function rotate() {
    setRotation((r) => ((r + 90) % 360) as Rotation)
  }

  return (
    <div className="space-y-4">
      {hasExistingBill && !file ? (
        <Card className="flex items-center justify-between gap-3">
          <div>
            <p className="text-text text-sm font-medium">You have a bill in progress</p>
            <p className="text-text-subtle text-xs">Pick up where you left off.</p>
          </div>
          <Button size="sm" variant="primary" onClick={onResume}>
            Resume
          </Button>
        </Card>
      ) : null}

      <div className="rounded-panel border-border bg-bg-inset relative overflow-hidden border">
        {preview ? (
          <img
            src={preview}
            alt="Receipt preview"
            className="max-h-[46vh] w-full bg-white object-contain"
          />
        ) : (
          <div className="flex min-h-[38vh] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <ReceiptGlyph />
            <p className="text-text-muted text-sm">
              Take a photo of the whole receipt, flat and well lit.
            </p>
            <p className="text-text-subtle text-xs">
              Tesseract {TESSERACT_ENGINE_VERSION} runs in your browser. The photo never leaves this
              device.
            </p>
          </div>
        )}

        {busy ? (
          <div className="bg-bg-inset/90 absolute inset-0 flex flex-col items-center justify-center gap-3 px-8">
            <p className="text-text text-sm font-medium">{progress.message}</p>
            <div className="bg-surface-3 h-1.5 w-full max-w-56 overflow-hidden rounded-full">
              <div
                className="bg-accent h-full rounded-full transition-[width] duration-200"
                style={{ width: `${Math.round((progress.progress || 0) * 100)}%` }}
              />
            </div>
            <p className="text-text-subtle text-xs">
              {progress.phase === 'loading'
                ? 'First run downloads the engine, then it is cached.'
                : `${Math.round(progress.progress * 100)}%`}
            </p>
          </div>
        ) : null}
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />

      {file ? (
        <div className="space-y-2">
          <Button variant="primary" className="w-full" disabled={busy} onClick={() => runScan()}>
            {busy ? 'Scanning…' : 'Scan receipt'}
          </Button>
          <div className="grid grid-cols-3 gap-2">
            <Button size="sm" disabled={busy} onClick={rotate}>
              Rotate
            </Button>
            <Button size="sm" disabled={busy} onClick={() => cameraRef.current?.click()}>
              Retake
            </Button>
            <Button size="sm" disabled={busy} onClick={() => galleryRef.current?.click()}>
              Gallery
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <Button variant="primary" className="w-full" onClick={() => cameraRef.current?.click()}>
            Take photo
          </Button>
          <Button className="w-full" onClick={() => galleryRef.current?.click()}>
            Choose from gallery
          </Button>
        </div>
      )}

      <button
        type="button"
        onClick={onManualEntry}
        disabled={busy}
        className="text-text-subtle hover:text-text-muted min-h-11 w-full text-sm underline underline-offset-4 transition-colors disabled:opacity-45"
      >
        Skip scanning and enter items by hand
      </button>
    </div>
  )
}

function ReceiptGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="text-text-subtle/60 h-12 w-12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 3.5h14v17l-2.3-1.6-2.3 1.6-2.4-1.6-2.3 1.6L7.4 19 5 20.5z" />
      <path d="M8.5 8h7M8.5 11.5h7M8.5 15h4" />
    </svg>
  )
}
