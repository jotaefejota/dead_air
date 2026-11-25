/** Centralized, production-safe processing for radio dialogue. */
export interface RadioVoiceProfile {
  highPassFrequencyHz: number;
  highPassQ: number;
  lowPassFrequencyHz: number;
  lowPassQ: number;
  outputGain: number;
  /** Conservative speech leveling applied before saturation and bandwidth filtering. */
  compressorThresholdDb: number;
  compressorKneeDb: number;
  compressorRatio: number;
  compressorAttackSeconds: number;
  compressorReleaseSeconds: number;
  distortionAmount: number;
  echoDelaySeconds: number;
  echoFeedback: number;
  echoMix: number;
  /** Parallel filtered noise gain, capped independently of dialogue output. */
  staticGain: number;
  disconnectNoiseGain: number;
}

export interface RadioTuningValues {
  muffle: number;
  distortion: number;
  shortEcho: number;
  radioStatic: number;
}

export const DEFAULT_RADIO_VOICE_PROFILE: Readonly<RadioVoiceProfile> = {
  highPassFrequencyHz: 250,
  highPassQ: 0.7,
  lowPassFrequencyHz: 3_600,
  lowPassQ: 0.7,
  outputGain: 0.8,
  // Moderate leveling preserves consonants while leaving ordinary narration natural.
  compressorThresholdDb: -24,
  compressorKneeDb: 12,
  compressorRatio: 2.5,
  compressorAttackSeconds: 0.012,
  compressorReleaseSeconds: 0.18,
  distortionAmount: 0,
  echoDelaySeconds: 0,
  echoFeedback: 0,
  echoMix: 0,
  staticGain: 0,
  disconnectNoiseGain: 0.06,
};

export const DEFAULT_RADIO_TUNING: Readonly<RadioTuningValues> = { muffle: 0, distortion: 0, shortEcho: 0, radioStatic: 0 };

const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, Number.isFinite(value) ? value : minimum));

/** Converts the 0–100 control to a quiet, perceptually useful parallel-noise gain. */
export function mapRadioStaticGain(value: number): number {
  const normalized = clamp(value, 0, 100) / 100;
  return normalized === 0 ? 0 : 0.12 * normalized * normalized;
}

/** Maps the panel's bounded values to the one audio profile used by all dialogue. */
export function createRadioVoiceProfile(values: RadioTuningValues): RadioVoiceProfile {
  const muffle = clamp(values.muffle, 0, 100);
  const distortion = clamp(values.distortion, 0, 100);
  const shortEcho = clamp(values.shortEcho, 0, 30);
  const radioStatic = clamp(values.radioStatic, 0, 100);
  return {
    ...DEFAULT_RADIO_VOICE_PROFILE,
    // Preserve the production bandwidth at zero, then progressively reduce it.
    lowPassFrequencyHz: 3_600 - (muffle / 100) * 2_800,
    // Saturation stays deliberately bounded even at the panel maximum.
    distortionAmount: (distortion / 100) * 3,
    echoDelaySeconds: shortEcho / 1_000,
    // A single quiet repeat avoids an accumulating echo tail.
    echoFeedback: 0,
    echoMix: shortEcho === 0 ? 0 : 0.18,
    staticGain: mapRadioStaticGain(radioStatic),
  };
}

export function normalizeRadioTuning(values: RadioTuningValues): RadioTuningValues {
  return { muffle: clamp(values.muffle, 0, 100), distortion: clamp(values.distortion, 0, 100), shortEcho: clamp(values.shortEcho, 0, 30), radioStatic: clamp(values.radioStatic, 0, 100) };
}
