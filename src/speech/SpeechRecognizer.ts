export type SpeechRecognizerEvent =
  | { type: 'transcript'; text: string }
  | { type: 'unavailable' }
  | { type: 'permission-denied' }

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
  onresult: ((event: RecognitionResultEventLike) => void) | null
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

  constructor() {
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
    this.recognition = recognition
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = (event) => this.emit({ type: 'transcript', text: event.results?.[0]?.[0]?.transcript ?? '' })
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') this.emit({ type: 'permission-denied' })
    }
    recognition.start()
  }

  stop(): void {
    this.recognition?.stop()
  }

  private emit(event: SpeechRecognizerEvent): void {
    this.handler?.(event)
  }
}
