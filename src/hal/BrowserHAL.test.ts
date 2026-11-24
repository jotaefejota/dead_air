import { describe, expect, it } from 'vitest'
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
