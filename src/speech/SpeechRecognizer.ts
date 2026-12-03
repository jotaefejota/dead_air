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
type RecognitionResultEventLike = { results?: { [index: number]: { [index: number]: { transcript?: string } } } }
type RecognitionErrorEventLike = { error?: string }
interface RecognitionLike {
  interimResults: boolean
  continuous: boolean
  lang: string
  onresult: ((event: RecognitionResultEventLike) => void) | null
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((event: RecognitionErrorEventLike) => void) | null
  start(): void
  stop(): void
}
type RecognitionConstructor = new () => RecognitionLike
/** Thin, UI-independent wrapper around the browser Web Speech API. */
export class SpeechRecognizer implements ISpeechRecognizer {
  private handler: ((event: SpeechRecognizerEvent) => void) | null = null
  private recognition: RecognitionLike | null = null
  private readonly unavailable: boolean
  private readonly recognitionConstructor: RecognitionConstructor | null
  private sessionId = 0
  private readonly locale: string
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
    if (!this.recognitionConstructor) return
    const recognition = new this.recognitionConstructor()
    const sessionId = ++this.sessionId
    this.recognition = recognition
    recognition.lang = this.locale
    recognition.interimResults = false
    recognition.continuous = false
    const emitCurrent = (event: SpeechRecognizerEvent) => {
      if (sessionId === this.sessionId) this.emit(event)
    }
    recognition.onstart = () => emitCurrent({ type: 'status', status: 'started' })
    recognition.onend = () => emitCurrent({ type: 'status', status: 'ended' })
    recognition.onresult = (event) => emitCurrent({ type: 'transcript', text: event.results?.[0]?.[0]?.transcript ?? '' })
    recognition.onerror = (event) => {
      const error = event.error ?? 'unknown'
      emitCurrent(error === 'not-allowed' ? { type: 'permission-denied' } : { type: 'error', error })
    }
    recognition.start()
  }
  stop(): void { this.recognition?.stop() }
  private emit(event: SpeechRecognizerEvent): void { this.handler?.(event) }
}
