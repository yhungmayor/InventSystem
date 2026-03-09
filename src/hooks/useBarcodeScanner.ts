import { useEffect, useRef, useCallback } from 'react'

interface UseBarcodeOptions {
  /** Called when a barcode is fully scanned */
  onScan: (barcode: string) => void
  /** Max ms between keystrokes to be considered scanner input (default: 50) */
  maxInterval?: number
  /** Min barcode length to be considered valid (default: 4) */
  minLength?: number
  /** Whether the scanner is currently active (default: true) */
  enabled?: boolean
}

/**
 * Detect hardware barcode scanner input.
 * Barcode scanners act as keyboard devices — they type characters rapidly
 * and end with Enter. This hook distinguishes scanner input from human typing
 * by checking the speed between keystrokes.
 *
 * Usage:
 *   useBarcodeScanner({
 *     onScan: (barcode) => addToCart(barcode),
 *     enabled: !isModalOpen,
 *   })
 */
export function useBarcodeScanner({
  onScan,
  maxInterval = 50,
  minLength = 4,
  enabled = true,
}: UseBarcodeOptions) {
  const bufferRef = useRef('')
  const lastKeystrokeRef = useRef(0)
  const onScanRef = useRef(onScan)

  const resetBuffer = useCallback(() => {
    bufferRef.current = ''
  }, [])

  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  useEffect(() => {
    if (!enabled) {
      resetBuffer()
      return
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea
      const target = e.target as HTMLElement
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return
      }

      const now = Date.now()
      const timeSinceLastKeystroke = now - lastKeystrokeRef.current
      lastKeystrokeRef.current = now

      // If too much time has passed, reset the buffer (human typing)
      if (timeSinceLastKeystroke > maxInterval && bufferRef.current.length > 0) {
        bufferRef.current = ''
      }

      if (e.key === 'Enter') {
        if (bufferRef.current.length >= minLength) {
          e.preventDefault()
          onScanRef.current(bufferRef.current)
        }
        bufferRef.current = ''
        return
      }

      // Only accept printable characters
      if (e.key.length === 1) {
        bufferRef.current += e.key
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [enabled, maxInterval, minLength, resetBuffer])
}
