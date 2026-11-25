import { describe, expect, it } from 'vitest'
import { createRadioVoiceProfile, mapRadioStaticGain, normalizeRadioTuning } from './radioVoiceProfile'

describe('radio static tuning', () => {
  it('maps zero to exact silence and caps the 0–100 endpoints safely', () => {
    expect(mapRadioStaticGain(0)).toBe(0)
    expect(mapRadioStaticGain(-10)).toBe(0)
    expect(mapRadioStaticGain(100)).toBe(0.12)
    expect(mapRadioStaticGain(150)).toBe(0.12)
  })

  it('includes static in profile and reset-safe tuning normalization', () => {
    expect(createRadioVoiceProfile({ muffle: 0, distortion: 0, shortEcho: 0, radioStatic: 50 }).staticGain).toBe(0.03)
    expect(normalizeRadioTuning({ muffle: 0, distortion: 0, shortEcho: 0, radioStatic: 120 }).radioStatic).toBe(100)
  })
})
