import type { ITransmissionPlayer } from './AudioSystem';

/**
 * Test-double transmission player that completes every queued item on the
 * next timer turn without accessing browser audio APIs.
 */
export class StubAudioSystem extends EventTarget implements ITransmissionPlayer {
  enqueue(transmissionId: string): boolean {
    void transmissionId;

    setTimeout(() => {
      this.dispatchEvent(new CustomEvent('playback:complete', { detail: { transmissionId } }));
    }, 0);

    return true;
  }
}
