/**
 * Text-only playback coordinator used before the AudioSystem is introduced.
 */
export class PlaybackController {
  /**
   * Completes a batch immediately because this milestone has no audio playback.
   */
  drain(ids: string[], onComplete: () => void): void {
    void ids
    onComplete()
  }
}
