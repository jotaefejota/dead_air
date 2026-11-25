import { DEFAULT_RADIO_VOICE_PROFILE } from './radioVoiceProfile'

/** A procedural local power-down chirp, separate from narrative transmission assets. */
export interface DisconnectPlayback { completion: Promise<void>; cancel: () => void }
export function playRadioDisconnect(audioContext: AudioContext | null): DisconnectPlayback {
  if (audioContext === null) return { completion: Promise.resolve(), cancel: () => {} }
  const sampleRate = audioContext.sampleRate
  const frames = Math.max(1, Math.round(sampleRate * 0.18))
  const buffer = audioContext.createBuffer(1, frames, sampleRate)
  const data = buffer.getChannelData(0)
  for (let index = 0; index < frames; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / frames) * DEFAULT_RADIO_VOICE_PROFILE.disconnectNoiseGain
  let source: AudioBufferSourceNode | null = audioContext.createBufferSource()
  let settleCompletion: (() => void) | null = null
  const filter = audioContext.createBiquadFilter()
  source.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = 1100; filter.Q.value = 1.2
  source.connect(filter); filter.connect(audioContext.destination)
  const completion = new Promise<void>((resolve) => {
    settleCompletion = () => {
      if (settleCompletion === null) return
      settleCompletion = null
      source = null
      resolve()
    }
    source!.onended = settleCompletion
    source!.start()
  })
  return {
    completion,
    cancel: () => {
      const activeSource = source
      settleCompletion?.()
      if (activeSource === null) return
      activeSource.onended = null
      try { activeSource.stop() } catch { /* source may already have ended */ }
    },
  }
}
