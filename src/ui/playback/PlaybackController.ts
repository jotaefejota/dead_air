import type { ITransmissionPlayer } from '../../audio/AudioSystem'

/** Coordinates a single, cancellable narrative playback sequence. */
export class PlaybackController {
  private player: ITransmissionPlayer | null = null
  private runId = 0
  private removeListener: (() => void) | null = null

  setPlayer(player: ITransmissionPlayer | null): void {
    this.player = player
  }

  /** Invalidates the active sequence and detaches its completion listener. */
  cancel(): void {
    ++this.runId
    this.removeListener?.()
    this.removeListener = null
  }

  drain(ids: readonly string[], onComplete: () => void): void {
    const runId = ++this.runId
    this.removeListener?.()
    this.removeListener = null
    const pending = [...ids]
    const playNext = (): void => {
      if (runId !== this.runId) return
      const transmissionId = pending.shift()
      if (transmissionId === undefined) {
        this.removeListener = null
        onComplete()
        return
      }
      const player = this.player
      if (player === null) {
        playNext()
        return
      }
      const onPlaybackComplete = (event: Event): void => {
        const completedId = event instanceof CustomEvent ? event.detail?.transmissionId : undefined
        if (runId !== this.runId || (completedId !== undefined && completedId !== transmissionId)) return
        player.removeEventListener('playback:complete', onPlaybackComplete)
        this.removeListener = null
        playNext()
      }
      player.addEventListener('playback:complete', onPlaybackComplete)
      this.removeListener = () => player.removeEventListener('playback:complete', onPlaybackComplete)
      if (!player.enqueue(transmissionId)) {
        player.removeEventListener('playback:complete', onPlaybackComplete)
        this.removeListener = null
        // A rejected item cannot make progress without another external event.
        // Treat it like unavailable audio so the narrative never remains locked.
        playNext()
      }
    }
    playNext()
  }
}
