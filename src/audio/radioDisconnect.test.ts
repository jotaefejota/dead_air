import { describe, expect, it, vi } from 'vitest'
import { playRadioDisconnect } from './radioDisconnect'

type MockSource = {
  buffer: AudioBuffer | null
  connect: ReturnType<typeof vi.fn>
  onended: (() => void) | null
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}

function createAudioContext() {
  const source: MockSource = {
    buffer: null,
    connect: vi.fn(),
    onended: null,
    start: vi.fn(),
    stop: vi.fn(),
  }
  const context = {
    sampleRate: 44_100,
    destination: {} as AudioDestinationNode,
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(7_938) })),
    createBufferSource: vi.fn(() => source),
    createBiquadFilter: vi.fn(() => ({
      Q: { value: 0 },
      connect: vi.fn(),
      frequency: { value: 0 },
      type: 'lowpass',
    })),
  } as unknown as AudioContext

  return { context, source }
}

describe('playRadioDisconnect', () => {
  it('settles completion once when cancelled, even if the source then ends', async () => {
    const { context, source } = createAudioContext()
    const playback = playRadioDisconnect(context)
    const completed = vi.fn()
    void playback.completion.then(completed)

    const staleOnEnded = source.onended
    playback.cancel()
    playback.cancel()
    staleOnEnded?.()
    await playback.completion

    expect(source.stop).toHaveBeenCalledOnce()
    expect(completed).toHaveBeenCalledOnce()
  })

  it('settles completion once for natural completion followed by cancellation', async () => {
    const { context, source } = createAudioContext()
    const playback = playRadioDisconnect(context)
    const completed = vi.fn()
    void playback.completion.then(completed)

    source.onended?.()
    playback.cancel()
    await playback.completion

    expect(source.stop).not.toHaveBeenCalled()
    expect(completed).toHaveBeenCalledOnce()
  })
})
