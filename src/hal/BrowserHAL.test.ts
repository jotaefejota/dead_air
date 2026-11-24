import { describe, expect, it, vi } from 'vitest'
import { BrowserHAL } from './BrowserHAL'
import type { IAudioOutput } from './types'

describe('BrowserHAL', () => {
  it('returns the destination from its injected AudioContext', () => {
    const destination = {} as AudioDestinationNode
    const audioContext = { destination } as AudioContext
    const output: IAudioOutput = new BrowserHAL(audioContext)

    expect(output.getDestination()).toBe(destination)
  })
})

describe('BrowserHAL PTT and microphone', () => {
  it('re-emits pointer PTT events and caches the microphone stream', async () => {
    const destination = {} as AudioDestinationNode
    const hal = new BrowserHAL({ destination } as AudioContext)
    const element = document.createElement('button')
    const pressed = vi.fn(); const released = vi.fn()
    hal.addEventListener('ptt:pressed', pressed); hal.addEventListener('ptt:released', released)
    hal.bindPTTElement(element)
    element.dispatchEvent(new Event('pointerdown')); element.dispatchEvent(new Event('pointerup'))
    expect(pressed).toHaveBeenCalledOnce(); expect(released).toHaveBeenCalledOnce()
    const stream = {} as MediaStream
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue(stream) } })
    expect(await hal.getStream()).toBe(stream); expect(await hal.getStream()).toBe(stream)
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledOnce()
  })
})
