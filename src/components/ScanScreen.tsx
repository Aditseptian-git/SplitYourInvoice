import { useCallback, useEffect, useRef, useState } from 'react'
import { preprocessImage } from '../lib/preprocess'
import { recognizeReceipt, TESSERACT_ENGINE_VERSION, type OcrProgress } from '../lib/ocr'
import { parseReceipt, type ParsedReceipt } from '../lib/parseReceipt'
import { useCamera } from '../lib/camera'
import { cx } from '../lib/cx'
import { Button, Card, Notice } from './ui'
import { BoltIcon, CameraIcon, ImageIcon, ReceiptIcon, RotateIcon } from './icons'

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

  const camera = useCamera()
  const { start: startCamera, stop: stopCamera } = camera

  // Opening this screen is unambiguously a request to point the camera at
  // something, so the viewfinder comes up without a second tap.
  useEffect(() => {
    void startCamera()
  }, [startCamera])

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
  const live = camera.state === 'live'

  const scan = useCallback(
    async (source: File, turn: Rotation) => {
      setError(null)
      setProgress({ phase: 'loading', progress: 0, message: 'Preparing image' })
      try {
        const processed = await preprocessImage(source, { rotation: turn })
        showPreview(processed.previewUrl)

        const result = await recognizeReceipt(processed.blob, setProgress)
        if (result.lines.length === 0) {
          setError('No text was found. Try a straighter, better-lit photo of the receipt.')
          return
        }

        // Text without a single priced line is not a receipt, or is one the
        // engine could not read. Either way, handing back an empty bill would
        // bury the failure one screen away from where it can be fixed.
        const parsed = parseReceipt(result.lines)
        if (parsed.items.length === 0) {
          setError(
            'Text was found, but no priced items. Make sure the whole receipt is in frame and try again.',
          )
          return
        }
        onScanned(parsed, result.text)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Scanning failed. Please try again.')
      } finally {
        setProgress(null)
      }
    },
    [onScanned],
  )

  function pick(next: File | null | undefined) {
    if (!next) return
    setError(null)
    setRotation(0)
    setFile(next)
    stopCamera()
  }

  // The whole point of a live viewfinder is that framing and capture are one
  // gesture, so the shutter goes straight into the scan rather than parking on
  // a confirmation step the user has already made with their eyes.
  async function shoot() {
    const shot = await camera.capture()
    if (!shot) {
      setError('The camera did not return a frame. Try again.')
      return
    }
    setRotation(0)
    setFile(shot)
    stopCamera()
    await scan(shot, 0)
  }

  function retake() {
    setFile(null)
    showPreview(null)
    setError(null)
    setRotation(0)
    if (camera.state === 'idle') void startCamera()
    else cameraRef.current?.click()
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="pt-safe px-4 pt-2 pb-4">
        <h1 className="text-text text-xl font-semibold tracking-tight">Scan a receipt</h1>
        <p className="text-text-muted mt-0.5 text-sm">
          Flat, well lit, and the whole slip in frame.
        </p>
      </header>

      <main className="flex-1 space-y-3 px-4">
        {/* The viewfinder goes dark whatever the theme: a receipt is white, and
            it needs something to sit against. */}
        <div className="rounded-panel bg-accent relative aspect-[3/4] overflow-hidden">
          {/* Mounted for the whole session, so the stream always has somewhere
              to attach the moment permission comes back. */}
          <video
            ref={camera.videoRef}
            playsInline
            muted
            autoPlay
            className={cx(
              'size-full object-cover',
              live && !preview ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          />

          {preview ? (
            <img
              src={preview}
              alt="Receipt preview"
              className="absolute inset-0 size-full bg-white object-contain"
            />
          ) : null}

          {!preview && !live ? (
            <div className="text-accent-fg absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center">
              <ReceiptIcon className="size-12 opacity-40" />
              <p className="text-sm opacity-80">{HINTS[camera.state]}</p>
              <p className="text-xs opacity-50">
                Tesseract {TESSERACT_ENGINE_VERSION} runs in your browser. The photo never leaves
                this device.
              </p>
            </div>
          ) : null}

          {/* A frame to aim with, rather than a full overlay that would fight
              the receipt for contrast. */}
          {live && !preview ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-white/35"
            />
          ) : null}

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

          {live && !preview && !busy ? (
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-6 pb-5">
              <RoundButton label="Choose from gallery" onClick={() => galleryRef.current?.click()}>
                <ImageIcon className="size-5" />
              </RoundButton>

              <button
                type="button"
                aria-label="Capture and scan"
                onClick={() => void shoot()}
                className="size-18 rounded-full border-4 border-white/80 p-1 transition-transform active:scale-95"
              >
                <span className="block size-full rounded-full bg-white" />
              </button>

              {camera.torch === null ? (
                <span className="size-11" />
              ) : (
                <RoundButton
                  label={camera.torch ? 'Turn off the light' : 'Turn on the light'}
                  active={camera.torch}
                  onClick={() => void camera.toggleTorch()}
                >
                  <BoltIcon className="size-5" />
                </RoundButton>
              )}
            </div>
          ) : null}

          {preview && !busy ? (
            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-2 p-3">
              <RoundButton
                label="Rotate"
                onClick={() => setRotation((r) => ((r + 90) % 360) as Rotation)}
              >
                <RotateIcon className="size-5" />
              </RoundButton>
              <RoundButton label="Retake" onClick={retake}>
                <CameraIcon className="size-5" />
              </RoundButton>
              <RoundButton label="Choose from gallery" onClick={() => galleryRef.current?.click()}>
                <ImageIcon className="size-5" />
              </RoundButton>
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

        {/* Re-scanning matters after a rotate, and after a failure the captured
            frame is the only thing standing between the user and a retry. */}
        {preview ? (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            disabled={busy || !file}
            onClick={() => file && void scan(file, rotation)}
          >
            {busy ? 'Scanning…' : 'Scan this photo'}
          </Button>
        ) : null}

        {!preview && !live ? (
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
        ) : null}

        {camera.state === 'denied' ? (
          <Notice tone="warn">
            Camera access was blocked. Allow it in your browser's site settings to use the live
            viewfinder, or take a photo the usual way.
          </Notice>
        ) : null}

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

const HINTS: Record<string, string> = {
  idle: 'Starting the camera…',
  starting: 'Starting the camera…',
  denied: 'Camera preview is off.',
  unavailable: 'No camera available here.',
  live: '',
}

function RoundButton({
  children,
  label,
  active = false,
  onClick,
}: {
  children: React.ReactNode
  label: string
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        'flex size-11 items-center justify-center rounded-full transition-transform active:scale-95',
        active ? 'bg-white text-black' : 'bg-black/45 text-white backdrop-blur-sm',
      )}
    >
      {children}
    </button>
  )
}
