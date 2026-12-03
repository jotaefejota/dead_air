import { useEffect, useRef, useState } from 'react'
import type { IPTTSource } from '../../hal/types'
import type { ISpeechRecognizer, SpeechRecognizerEvent } from '../../speech/SpeechRecognizer'
import { logVoice, markVoicePress } from '../../speech/voiceDiagnostics'
/** Errors that mean "nothing was heard this time", not "speech is broken": PTT stays enabled so the player can retry. */
const RETRYABLE_ERRORS: ReadonlySet<string> = new Set(['no-speech', 'aborted'])
/** After onend with no result, wait briefly in case a late result is still delivered, then free PTT. */
const END_WITHOUT_RESULT_GRACE_MS = 400
export type PTTPhase = 'idle' | 'recording' | 'processing'
export type InputMode = 'ptt' | 'text'
export type SpeechRecognitionStatus = 'unknown' | 'started' | 'ended' | 'unavailable' | 'permission-denied' | 'error'
interface UsePTTOptions {
  source: IPTTSource; recognizer: ISpeechRecognizer; enabled: boolean; isPlaying: boolean
  onTranscript: (text: string) => void; recoveryNoResponse?: string; captureDiagnostics?: boolean
}
export function usePTT({ source, recognizer, enabled, isPlaying, onTranscript, recoveryNoResponse = 'No se ha detectado respuesta. Inténtalo de nuevo o cambia al modo texto.', captureDiagnostics = false }: UsePTTOptions) {
  const [pttPhase, setPTTPhase] = useState<PTTPhase>('idle')
  const [inputMode, setInputMode] = useState<InputMode>('ptt')
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null)
  const [lastTranscript, setLastTranscript] = useState<string | null>(null)
  const [speechStatus, setSpeechStatus] = useState<SpeechRecognitionStatus>('unknown')
  const [speechError, setSpeechError] = useState<string | null>(null)
  const [submissionAttempted, setSubmissionAttempted] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const active = useRef(false); const released = useRef(false); const submitted = useRef(false)
  const pendingTranscript = useRef<string | null>(null); const phase = useRef<PTTPhase>('idle'); const timedOutAt = useRef<number | null>(null)
  const setPhase = (next: PTTPhase) => { phase.current = next; setPTTPhase(next) }
  const clearTimer = () => { if (timer.current) clearTimeout(timer.current); timer.current = null }
  useEffect(() => {
    /** The attempt produced nothing. Frees PTT immediately and opens the typed fallback, without disabling voice. */
    const endWithoutResponse = (reason: string) => {
      clearTimer(); logVoice('no response; PTT stays enabled for a retry', reason)
      active.current = false; setPhase('idle'); setRecoveryMessage(recoveryNoResponse)
    }
    const finishWithTranscript = () => {
      const transcript = pendingTranscript.current
      if (!active.current || !released.current || submitted.current || transcript === null) return
      clearTimer(); submitted.current = true; active.current = false; setPhase('idle')
      if (captureDiagnostics) setSubmissionAttempted(true)
      logVoice('transcript submitted to narrative engine', JSON.stringify(transcript))
      onTranscript(transcript)
    }
    const onPressed = () => {
      if (!enabled || isPlaying || inputMode === 'text' || active.current) { markVoicePress(); logVoice('PTT pressed (ignored)', `enabled=${enabled} playing=${isPlaying} inputMode=${inputMode} alreadyActive=${active.current}`); return }
      markVoicePress(); logVoice('PTT pressed', `inputMode=${inputMode}`)
      clearTimer(); timedOutAt.current = null; active.current = true; released.current = false; submitted.current = false; pendingTranscript.current = null
      setRecoveryMessage(null); if (captureDiagnostics) { setSubmissionAttempted(false); setSpeechError(null) }
      setPhase('recording'); recognizer.start()
    }
    const onReleased = () => {
      if (!active.current || phase.current !== 'recording') { logVoice('PTT released (ignored)', `active=${active.current} phase=${phase.current}`); return }
      logVoice('PTT released', `transcript already buffered=${pendingTranscript.current !== null}`)
      released.current = true; setPhase('processing'); recognizer.stop(); finishWithTranscript()
      if (!submitted.current) timer.current = setTimeout(() => {
        if (!active.current || submitted.current) return
        timedOutAt.current = performance.now(); logVoice('TIMEOUT', 'no transcript 3000 ms after release; recovery message shown, narrative unchanged')
        active.current = false; setPhase('idle'); setRecoveryMessage(recoveryNoResponse)
      }, 3000)
    }
    const onRecognizerEvent = (event: SpeechRecognizerEvent) => {
      if (event.type === 'status') {
        if (captureDiagnostics) setSpeechStatus(event.status)
        // The browser says recognition is over and nothing arrived. Do not leave PTT locked until the 3 s backstop.
        if (event.status === 'ended' && active.current && released.current && !submitted.current && pendingTranscript.current === null) {
          clearTimer(); timer.current = setTimeout(() => { if (active.current && !submitted.current && pendingTranscript.current === null) endWithoutResponse('onend arrived with no result') }, END_WITHOUT_RESULT_GRACE_MS)
        }
        return
      }
      if (event.type === 'transcript') {
        if (!active.current || submitted.current) {
          const late = timedOutAt.current === null ? '' : ` — arrived ${((performance.now() - timedOutAt.current) / 1000).toFixed(2)} s AFTER the 3 s timeout fired`
          logVoice('transcript IGNORED', `${submitted.current ? 'already submitted' : 'no active PTT interaction'}${late}: ${JSON.stringify(event.text)}`); return
        }
        if (!released.current) logVoice('transcript buffered', 'arrived before PTT release; will submit on release')
        pendingTranscript.current = event.text
        if (captureDiagnostics) setLastTranscript(event.text)
        finishWithTranscript(); return
      }
      if (!active.current) { logVoice('recognizer event ignored', `${event.type} with no active PTT interaction`); return }
      if (event.type === 'error' && RETRYABLE_ERRORS.has(event.error)) {
        if (captureDiagnostics) { setSpeechStatus('error'); setSpeechError(event.error) }
        endWithoutResponse(`retryable error: ${event.error}`); return
      }
      logVoice('recognizer failure → typed fallback', event.type === 'error' ? event.error : event.type)
      clearTimer(); active.current = false; setPhase('idle')
      if (captureDiagnostics) { setSpeechStatus(event.type); setSpeechError(event.type === 'error' ? event.error : event.type) }
      setInputMode('text')
    }
    source.addEventListener('ptt:pressed', onPressed); source.addEventListener('ptt:released', onReleased); recognizer.onEvent(onRecognizerEvent)
    if (!enabled && active.current) {
      active.current = false; released.current = false; pendingTranscript.current = null; clearTimer(); recognizer.stop(); setPhase('idle')
    }
    return () => {
      source.removeEventListener('ptt:pressed', onPressed); source.removeEventListener('ptt:released', onReleased); clearTimer()
      if (active.current) { active.current = false; recognizer.stop(); setPhase('idle') }
    }
  }, [captureDiagnostics, enabled, inputMode, isPlaying, onTranscript, recognizer, recoveryNoResponse, source])
  return { pttPhase, inputMode, recoveryMessage, lastTranscript, speechStatus, speechError, submissionAttempted, setInputMode, clearRecoveryMessage: () => setRecoveryMessage(null) }
}
