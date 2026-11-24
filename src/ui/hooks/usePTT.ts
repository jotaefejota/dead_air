import { useEffect, useRef, useState } from 'react'
import type { IPTTSource } from '../../hal/types'
import type { ISpeechRecognizer } from '../../speech/SpeechRecognizer'

export type PTTPhase = 'idle' | 'recording' | 'processing'
export type InputMode = 'ptt' | 'text'

interface UsePTTOptions {
  source: IPTTSource
  recognizer: ISpeechRecognizer
  enabled: boolean
  isPlaying: boolean
  onTranscript: (text: string) => void
}

export function usePTT({ source, recognizer, enabled, isPlaying, onTranscript }: UsePTTOptions) {
  const [pttPhase, setPTTPhase] = useState<PTTPhase>('idle')
  const [inputMode, setInputMode] = useState<InputMode>('ptt')
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const active = useRef(false)
  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  useEffect(() => {
    const onPressed = () => {
      if (!enabled || isPlaying || inputMode === 'text' || active.current) return
      clearTimer()
      active.current = true
      setRecoveryMessage(null)
      setPTTPhase('recording')
      recognizer.start()
    }
    const onReleased = () => {
      if (!active.current || pttPhase !== 'recording') return
      recognizer.stop()
      setPTTPhase('processing')
      timer.current = setTimeout(() => {
        active.current = false
        setPTTPhase('idle')
        setRecoveryMessage('No response detected — try again or switch to text')
      }, 3000)
    }
    const onRecognizerEvent = (event: Parameters<ISpeechRecognizer['onEvent']>[0] extends (event: infer E) => void ? E : never) => {
      if (event.type === 'transcript') {
        // A result is actionable only after release begins the processing window.
        if (!active.current || pttPhase !== 'processing') return
        clearTimer()
        active.current = false
        setPTTPhase('idle')
        onTranscript(event.text)
      } else {
        clearTimer()
        active.current = false
        setPTTPhase('idle')
        setInputMode('text')
      }
    }
    source.addEventListener('ptt:pressed', onPressed)
    source.addEventListener('ptt:released', onReleased)
    recognizer.onEvent(onRecognizerEvent)
    return () => {
      source.removeEventListener('ptt:pressed', onPressed)
      source.removeEventListener('ptt:released', onReleased)
      clearTimer()
    }
  }, [enabled, inputMode, isPlaying, onTranscript, pttPhase, recognizer, source])

  return { pttPhase, inputMode, recoveryMessage, setInputMode, clearRecoveryMessage: () => setRecoveryMessage(null) }
}
