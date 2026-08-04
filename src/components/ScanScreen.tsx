import { useEffect, useRef, useState } from 'react'
import { preprocessImage } from '../lib/preprocess'
import { recognizeReceipt, TESSERACT_ENGINE_VERSION, type OcrProgress } from '../lib/ocr'
import { parseReceipt, type ParsedReceipt } from '../lib/parseReceipt'
import { Button, Card, Notice } from './ui'
import { CameraIcon, ImageIcon, ReceiptIcon, RotateIcon } from './icons'

type Rotation = 0 | 90 | 180 | 270

interface Props {
  onScanned: (parsed: ParsedReceipt, rawText: string) => void
  onManualEntry: () => void
}

export function ScanScreen({ onScanned, onManualEntry }: Props) {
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

  return (
    <div className="flex min-h-full flex-col">
      <header className="pt-safe px-4 pt-2 pb-4">
        <h1 className="text-text text-xl font-semibold tracking-tight">Scan a receipt</h1>
        <p className="text-text-muted mt-0.5 text-sm">Flat, well lit, and the whole slip in frame.</p>
      </header>

      <main className="flex-1 space-y-3 px-4">
        {/* The viewfinder goes dark whatever the theme: a receipt is white, and
            it needs something to sit against. */}
        <div className="rounded-panel bg-accent relative overflow-hidden">
          {preview ? (
            <img src={preview} alt="Receipt preview" className="max-h-[46vh] w-full object-contain" />
          ) : (
            <div className="text-accent-fg flex min-h-[42vh] flex-col items-center justify-center gap-3 px-8 py-12 text-center">
              <ReceiptIcon className="size-12 opacity-40" />
              <p className="text-sm opacity-80">Nothing captured yet.</p>
              <p className="text-xs opacity-50">
                Tesseract {TESSERACT_ENGINE_VERSION} runs in your browser. The photo never leaves
                this device.
              </p>
            </div>
          )}

          {busy ? (
            <div className="bg-accent/85 text-accent-fg absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 backdrop-blur-sm">
              <p className="text-sm font-medium">{progress.message}</p>
              <div className="h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-current transition-[width] duration-200"
                  style={{ width: `${Math.round((progress.progress || 0) * 100)}%` }}
                />
              </div>
              <p className="text-xs opacity-60">
                {progress.phase === 'loading'
                  ? 'First run downloads the engine, then it is cached.'
                  : `${Math.round(progress.progress * 100)}%`}
              </p>
            </div>
          ) : null}

          {file && !busy ? (
            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-2 p-3">
              <SheetButton label="Rotate" onClick={() => setRotation((r) => ((r + 90) % 360) as Rotation)}>
                <RotateIcon className="size-5" />
              </SheetButton>
              <SheetButton label="Retake" onClick={() => cameraRef.current?.click()}>
                <CameraIcon className="size-5" />
              </SheetButton>
              <SheetButton label="Choose from gallery" onClick={() => galleryRef.current?.click()}>
                <ImageIcon className="size-5" />
              </SheetButton>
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
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            disabled={busy}
            onClick={() => runScan()}
          >
            {busy ? 'Scanning…' : 'Scan receipt'}
          </Button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="primary" size="lg" onClick={() => cameraRef.current?.click()}>
              <CameraIcon className="size-4.5" />
              Take photo
            </Button>
            <Button size="lg" onClick={() => galleryRef.current?.click()}>
              <ImageIcon className="size-4.5" />
              Gallery
            </Button>
          </div>
        )}

        <Card className="flex items-center justify-between gap-3 py-3">
          <p className="text-text-muted text-sm">No receipt handy?</p>
          <Button size="sm" disabled={busy} onClick={onManualEntry}>
            Enter by hand
          </Button>
        </Card>
      </main>
    </div>
  )
}

function SheetButton({
  children,
  label,
  onClick,
}: {
  children: React.ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="bg-surface text-text shadow-panel flex size-11 items-center justify-center rounded-full transition-transform active:scale-95"
    >
      {children}
    </button>
  )
}
