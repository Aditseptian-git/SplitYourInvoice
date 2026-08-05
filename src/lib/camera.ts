import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * `idle` is the moment before the first request; everything after it is a
 * settled answer, so the UI can tell "not asked yet" from "asked and refused"
 * and only offer the file-picker fallback in the second case.
 */
export type CameraState = 'idle' | 'starting' | 'live' | 'denied' | 'unavailable'

/**
 * Ask high and let the browser round down. The preprocessor caps the long edge
 * at 1600px, so anything from 1080p up survives the trip to Tesseract intact
 * and the extra pixels only buy headroom for a receipt held at an angle.
 */
const CONSTRAINTS: MediaStreamConstraints = {
  video: {
    facingMode: { ideal: 'environment' },
    width: { ideal: 2560 },
    height: { ideal: 1440 },
  },
  audio: false,
}

/** The torch is a real capability on Android Chrome and absent everywhere else. */
type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean }
type TorchConstraint = MediaTrackConstraintSet & { torch?: boolean }

export interface Camera {
  state: CameraState
  videoRef: React.RefObject<HTMLVideoElement | null>
  /** `null` when the hardware has no controllable lamp. */
  torch: boolean | null
  start: () => Promise<void>
  stop: () => void
  toggleTorch: () => Promise<void>
  capture: () => Promise<File | null>
}

/**
 * A live rear-camera preview, with the stream held outside React state so that
 * stopping it is never at the mercy of a render. The caller owns the `<video>`
 * element and must keep it mounted for the whole session.
 */
export function useCamera(): Camera {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [state, setState] = useState<CameraState>('idle')
  const [torch, setTorch] = useState<boolean | null>(null)

  const stop = useCallback(() => {
    for (const track of streamRef.current?.getTracks() ?? []) track.stop()
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setTorch(null)
    setState('idle')
  }, [])

  const start = useCallback(async () => {
    if (streamRef.current) return
    // getUserMedia exists but always rejects outside a secure context, which
    // would read as a denial rather than as the deployment problem it is.
    const usable =
      typeof navigator !== 'undefined' &&
      typeof navigator.mediaDevices?.getUserMedia === 'function' &&
      window.isSecureContext
    if (!usable) {
      setState('unavailable')
      return
    }

    setState('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia(CONSTRAINTS)
      streamRef.current = stream

      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        // Autoplay can still be refused; the frames arrive either way and the
        // preview is worth having even if it starts paused.
        await video.play().catch(() => undefined)
      }

      const [track] = stream.getVideoTracks()
      const capabilities = (track?.getCapabilities?.() ?? {}) as TorchCapabilities
      setTorch(capabilities.torch ? false : null)
      setState('live')
    } catch (cause) {
      streamRef.current = null
      const refused =
        cause instanceof DOMException &&
        (cause.name === 'NotAllowedError' || cause.name === 'SecurityError')
      setState(refused ? 'denied' : 'unavailable')
    }
  }, [])

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track || torch === null) return
    const next = !torch
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as TorchConstraint] })
      setTorch(next)
    } catch {
      /* The lamp is busy or the constraint was refused; leave the state alone. */
    }
  }, [torch])

  const capture = useCallback(async (): Promise<File | null> => {
    const video = videoRef.current
    if (!video?.videoWidth) return null

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    // JPEG at high quality: the preprocessor throws the colour away moments
    // later, so PNG here would only cost memory.
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.95),
    )
    return blob ? new File([blob], 'receipt.jpg', { type: 'image/jpeg' }) : null
  }, [])

  // Leaving a stream running holds the camera open and keeps the recording
  // indicator lit long after the user has moved on.
  useEffect(() => stop, [stop])

  return { state, videoRef, torch, start, stop, toggleTorch, capture }
}
