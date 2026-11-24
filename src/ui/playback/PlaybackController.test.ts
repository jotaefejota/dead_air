import { describe, expect, it, vi } from 'vitest'
import type { ITransmissionPlayer } from '../../audio/AudioSystem'
import { PlaybackController } from './PlaybackController'

class ControlledPlayer extends EventTarget implements ITransmissionPlayer {
  readonly ids: string[] = []
  enqueue(id: string): boolean {
    this.ids.push(id)
    return true
  }

  complete(): void {
    this.dispatchEvent(new Event('playback:complete'))
  }
}

describe('PlaybackController', () => {
  it('enqueues exactly one id and waits for its completion before the next', () => {
    const player = new ControlledPlayer()
    const controller = new PlaybackController()
    const complete = vi.fn()
    controller.setPlayer(player)

    controller.drain(['one', 'two', 'three'], complete)
    expect(player.ids).toEqual(['one'])
    expect(complete).not.toHaveBeenCalled()

    player.complete()
    expect(player.ids).toEqual(['one', 'two'])
    player.complete()
    expect(player.ids).toEqual(['one', 'two', 'three'])
    player.complete()
    expect(complete).toHaveBeenCalledOnce()
  })

  it('retains text progression when no audio player is available', () => {
    const complete = vi.fn()
    new PlaybackController().drain(['one', 'two'], complete)
    expect(complete).toHaveBeenCalledOnce()
  })
})

  it('ignores completion events from an abandoned sequence', () => {
    const player = new ControlledPlayer()
    const controller = new PlaybackController()
    const firstComplete = vi.fn()
    const secondComplete = vi.fn()
    controller.setPlayer(player)
    controller.drain(['first'], firstComplete)
    controller.drain(['second'], secondComplete)
    player.complete()
    expect(firstComplete).not.toHaveBeenCalled()
    expect(secondComplete).toHaveBeenCalledOnce()
  })
  it('continues after a missing audio buffer completes synchronously', () => {
    class MissingBufferPlayer extends EventTarget implements ITransmissionPlayer {
      ids: string[] = []
      enqueue(id: string) { this.ids.push(id); this.dispatchEvent(new CustomEvent('playback:complete', { detail: { transmissionId: id } })); return true }
    }
    const player = new MissingBufferPlayer(); const complete = vi.fn(); const controller = new PlaybackController()
    controller.setPlayer(player); controller.drain(['missing', 'next'], complete)
    expect(player.ids).toEqual(['missing', 'next'])
    expect(complete).toHaveBeenCalledOnce()
  })
