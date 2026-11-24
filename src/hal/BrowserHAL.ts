import type { IAudioOutput } from './types'

/** Browser implementation of the audio-output HAL contract. */
export class BrowserHAL implements IAudioOutput {
  private readonly audioContext: AudioContext

  constructor(audioContext: AudioContext) {
    this.audioContext = audioContext
  }

  getDestination(): AudioDestinationNode {
    return this.audioContext.destination
  }

  // TODO(M5): Implement IPTTSource using the on-screen PTT button.
  // TODO(M5): Implement IMicrophoneSource with cached getUserMedia access.
}
