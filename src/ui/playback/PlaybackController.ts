import type { ITransmissionPlayer } from '../../audio/AudioSystem'

/**
 * Coordinates one narrative result at a time with an ITransmissionPlayer.
 * It never puts more than one item into the player's queue before observing
 * that item's completion event.
 */
export class PlaybackController {
  private player: ITransmissionPlayer | null = null

  setPlayer(player: ITransmissionPlayer | null): void {
    this.player = player
  }

  drain(ids: readonly string[], onComplete: () => void): void {
    const pending = [...ids]
    const playNext = (): void => {
      const transmissionId = pending.shift()
      if (transmissionId === undefined) {
        onComplete()
        return
      }

      const player = this.player
      if (player === null) {
        // Text remains a usable fallback when Web Audio is unavailable.
        playNext()
        return
      }

      const onPlaybackComplete = (): void => playNext()
      player.addEventListener('playback:complete', onPlaybackComplete, { once: true })
      if (!player.enqueue(transmissionId)) {
        // A full queue can only result from outside playback. Keep this id and
        // wait for the next completion rather than silently losing it.
        pending.unshift(transmissionId)
      }
    }

    playNext()
  }
}
