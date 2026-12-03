import { isVoiceDiagnosticsEnabled, logVoice } from '../speech/voiceDiagnostics'
import type { IAudioOutput, IMicrophoneSource, IPTTSource } from './types'

/** Browser implementation of the audio, microphone, and PTT HAL contracts. */
export class BrowserHAL extends EventTarget implements IAudioOutput, IMicrophoneSource, IPTTSource {
  private readonly audioContext: AudioContext | null
  private stream: MediaStream | null = null
  private streamRequest: Promise<MediaStream> | null = null
  private pttElement: HTMLElement | null = null

  constructor(audioContext: AudioContext | null) {
    super()
    this.audioContext = audioContext
  }

  getDestination(): AudioDestinationNode {
    if (!this.audioContext) throw new Error('No audio context was configured.')
    return this.audioContext.destination
  }

  bindPTTElement(element: HTMLElement | null): void {
    if (this.pttElement === element) return
    this.pttElement?.removeEventListener('pointerdown', this.handlePressed)
    this.pttElement?.removeEventListener('pointerup', this.handleReleased)
    this.pttElement?.removeEventListener('pointercancel', this.handleCancelled)
    this.pttElement = element
    element?.addEventListener('pointerdown', this.handlePressed)
    element?.addEventListener('pointerup', this.handleReleased)
    element?.addEventListener('pointercancel', this.handleCancelled)
  }

  getStream(): Promise<MediaStream> {
    if (this.stream) return Promise.resolve(this.stream)
    if (this.streamRequest) return this.streamRequest
    if (!navigator.mediaDevices?.getUserMedia) {
      return Promise.reject(new Error('Microphone access is unavailable.'))
    }
    logVoice('getUserMedia requested', 'a separate microphone stream is being opened')
    this.streamRequest = navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      this.stream = stream
      if (isVoiceDiagnosticsEnabled()) { const tracks = stream.getAudioTracks?.() ?? []; logVoice('getUserMedia granted', `${tracks.length} audio track(s), live=${tracks.some((track) => track.readyState === 'live')}`) }
      return stream
    }).finally(() => {
      this.streamRequest = null
    })
    return this.streamRequest
  }

  private handlePressed = (event: Event): void => { logVoice('pointerdown', (event as PointerEvent).pointerType ?? ''); this.dispatchEvent(new Event('ptt:pressed')) }
  private handleReleased = (event: Event): void => { logVoice('pointerup', (event as PointerEvent).pointerType ?? ''); this.dispatchEvent(new Event('ptt:released')) }
  /** A cancelled pointer (for example the OS taking the touch) still releases PTT; logged separately so it is visible. */
  private handleCancelled = (event: Event): void => { logVoice('pointercancel', `${(event as PointerEvent).pointerType ?? ''} — treated as release`); this.dispatchEvent(new Event('ptt:released')) }
}
