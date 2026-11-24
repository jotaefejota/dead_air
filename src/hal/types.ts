/** PTT signal contract — implemented by BrowserHAL and future physical HAL */
export interface IPTTSource extends EventTarget {
  /** Fires when the PTT button (physical or virtual) is pressed. */
  addEventListener(type: 'ptt:pressed', listener: () => void): void;
  /** Fires when the PTT button is released. */
  addEventListener(type: 'ptt:released', listener: () => void): void;
}

/** Microphone access contract — isolates getUserMedia from the rest of the app. */
export interface IMicrophoneSource {
  /** Returns a live MediaStream. */
  getStream(): Promise<MediaStream>;
}

/** Audio output routing contract. */
export interface IAudioOutput {
  /** Returns the AudioContext destination that all audio should route through. */
  getDestination(): AudioDestinationNode;
}
