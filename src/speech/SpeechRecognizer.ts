import { isVoiceDiagnosticsEnabled, logVoice } from './voiceDiagnostics'

export type SpeechRecognizerEvent =
  | { type: 'transcript'; text: string }
  | { type: 'status'; status: 'started' | 'ended' }
  | { type: 'unavailable' }
  | { type: 'permission-denied' }
  | { type: 'error'; error: string }
export interface ISpeechRecognizer {
  start(): void
  stop(): void
  onEvent(handler: (event: SpeechRecognizerEvent) => void): void
}
type RecognitionAlternativeLike = { transcript?: string; confidence?: number }
type RecognitionResultLike = { isFinal?: boolean; length?: number; [index: number]: RecognitionAlternativeLike }
type RecognitionResultEventLike = { resultIndex?: number; results?: { length?: number; [index: number]: RecognitionResultLike } }
type RecognitionErrorEventLike = { error?: string; message?: string }
interface RecognitionLike {
  interimResults: boolean
  continuous: boolean
  lang: string
  onresult: ((event: RecognitionResultEventLike) => void) | null
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: RecognitionErrorEventLike) => void) | null
  // Lifecycle events used only for diagnostics. Some browsers never fire them.
  onaudiostart?: (() => void) | null
  onaudioend?: (() => void) | null
  onsoundstart?: (() => void) | null
  onsoundend?: (() => void) | null
  onspeechstart?: (() => void) | null
  onspeechend?: (() => void) | null
  onnomatch?: (() => void) | null
  start(): void
  stop(): void
}
type RecognitionConstructor = new () => RecognitionLike

/** Diagnostic watchdogs: report silence from the browser, never change behaviour. */
const WATCHDOG_START_MS = 2000
const WATCHDOG_END_MS = 3000

/** Thin, UI-independent wrapper around the browser Web Speech API. */
export class SpeechRecognizer implements ISpeechRecognizer {
  private handler: ((event: SpeechRecognizerEvent) => void) | null = null
  private recognition: RecognitionLike | null = null
  private readonly unavailable: boolean
  private readonly recognitionConstructor: RecognitionConstructor | null
  private sessionId = 0
  private readonly locale: string
  private watchdogs: Array<ReturnType<typeof setTimeout>> = []
  constructor(locale = 'en-US') {
    this.locale = locale
    const browserWindow = window as Window & typeof globalThis & {
      SpeechRecognition?: RecognitionConstructor
      webkitSpeechRecognition?: RecognitionConstructor
    }
    this.recognitionConstructor = browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition ?? null
    this.unavailable = !this.recognitionConstructor
  }
  onEvent(handler: (event: SpeechRecognizerEvent) => void): void {
    this.handler = handler
    if (this.unavailable) handler({ type: 'unavailable' })
  }
  start(): void {
    if (!this.recognitionConstructor) { logVoice('recognition.start() skipped', 'no SpeechRecognition constructor'); return }
    this.clearWatchdogs()
    const recognition = new this.recognitionConstructor()
    const sessionId = ++this.sessionId
    this.recognition = recognition
    recognition.lang = this.locale
    recognition.interimResults = false
    recognition.continuous = false
    const diagnostics = isVoiceDiagnosticsEnabled()
    const seen = { started: false, audio: false, result: false }
    const emitCurrent = (event: SpeechRecognizerEvent) => {
      if (sessionId === this.sessionId) this.emit(event)
      else logVoice('stale event dropped', `session ${sessionId} (current ${this.sessionId}): ${event.type}`)
    }
    const tag = `#${sessionId}`
    recognition.onstart = () => { seen.started = true; logVoice('onstart', tag); emitCurrent({ type: 'status', status: 'started' }) }
    recognition.onaudiostart = () => { seen.audio = true; logVoice('onaudiostart', tag) }
    recognition.onsoundstart = () => logVoice('onsoundstart', tag)
    recognition.onspeechstart = () => logVoice('onspeechstart', tag)
    recognition.onspeechend = () => logVoice('onspeechend', tag)
    recognition.onsoundend = () => logVoice('onsoundend', tag)
    recognition.onaudioend = () => logVoice('onaudioend', tag)
    recognition.onnomatch = () => logVoice('onnomatch', tag)
    recognition.onend = () => {
      this.clearWatchdogs()
      logVoice('onend', `${tag}${seen.result ? '' : ' — ended WITHOUT any result'}`)
      emitCurrent({ type: 'status', status: 'ended' })
    }
    recognition.onresult = (event) => {
      seen.result = true
      const results = event.results; const first = results?.[0]; const alternative = first?.[0]
      const transcript = alternative?.transcript ?? ''
      logVoice('onresult', `${tag} ${first?.isFinal === undefined ? 'final=?' : first.isFinal ? 'FINAL' : 'interim'} results=${results?.length ?? '?'} confidence=${alternative?.confidence ?? '?'} text=${JSON.stringify(transcript)}`)
      emitCurrent({ type: 'transcript', text: transcript })
    }
    recognition.onerror = (event) => {
      const error = event.error ?? 'unknown'
      logVoice('onerror', `${tag} ${error}${event.message ? ` (${event.message})` : ''}`)
      emitCurrent(error === 'not-allowed' ? { type: 'permission-denied' } : { type: 'error', error })
    }
    logVoice('recognition.start()', `${tag} lang=${this.locale} continuous=false interimResults=false`)
    try {
      recognition.start()
    } catch (error) {
      // A synchronous failure (for example InvalidStateError) would otherwise leave the PTT button recording forever.
      const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
      logVoice('recognition.start() THREW', `${tag} ${message}`)
      emitCurrent({ type: 'error', error: message })
      return
    }
    if (diagnostics) {
      this.watchdogs.push(setTimeout(() => {
        if (!seen.started) logVoice('WATCHDOG', `${tag} no onstart ${WATCHDOG_START_MS} ms after start()`)
        else if (!seen.audio) logVoice('WATCHDOG', `${tag} onstart fired but no onaudiostart ${WATCHDOG_START_MS} ms after start()`)
      }, WATCHDOG_START_MS))
    }
  }
  /** Releases the PTT button. Uses stop() so the final result is still delivered; abort() would discard it. */
  stop(): void {
    const recognition = this.recognition; const tag = `#${this.sessionId}`
    if (!recognition) { logVoice('recognition.stop() skipped', 'no active recognition'); return }
    logVoice('recognition.stop()', `${tag} (stop, not abort: final result may still arrive)`)
    try { recognition.stop() } catch (error) { logVoice('recognition.stop() THREW', `${tag} ${error instanceof Error ? error.message : String(error)}`) }
    if (isVoiceDiagnosticsEnabled()) {
      const sessionAtStop = this.sessionId
      this.watchdogs.push(setTimeout(() => {
        if (sessionAtStop === this.sessionId) logVoice('WATCHDOG', `${tag} no onend ${WATCHDOG_END_MS} ms after stop() — recognition may be hung`)
      }, WATCHDOG_END_MS))
    }
  }
  private clearWatchdogs(): void { this.watchdogs.forEach(clearTimeout); this.watchdogs = [] }
  private emit(event: SpeechRecognizerEvent): void { this.handler?.(event) }
}
