import { createRadioProcessingGraph, type ProcessingNodes } from './AudioSystem';
import { DEFAULT_RADIO_VOICE_PROFILE, type RadioVoiceProfile } from './radioVoiceProfile';

export type AudioCompareVariant = 'DRY' | 'WET' | 'RADIO';
export interface AudioMeasurement { durationSeconds: number; sampleRate: number; peak: number; rms: number; clippedSamples: number; }
export interface AudioStageReport { enabled: boolean; rms: number; differenceRms: number; attenuationDbVsDry: number; }
export interface OfflineComparison {
  dry: AudioBuffer;
  wet: AudioBuffer;
  radio: AudioBuffer;
  measurements: Record<AudioCompareVariant, AudioMeasurement>;
  difference: Record<'wetVsDry' | 'radioVsDry' | 'wetVsRadio', number>;
  attenuationDb: Record<'dryVsDry' | 'wetVsDry' | 'radioVsDry', number>;
  stages: { dsp: AudioStageReport; static: AudioStageReport; transients: AudioStageReport };
  profile: RadioVoiceProfile;
}
const transientDuration = { start: 0.032, release: 0.04 } as const;

/** Offline-only A/B/C candidates. They use the production graph but never change live defaults. */
export interface OfflineComparisonProfile {
  id: 'A-SOFT' | 'B-WALKIE' | 'C-WEAK-SIGNAL';
  outputFile: string;
  description: string;
  profile: RadioVoiceProfile;
  /** Reserved for comparison experiments; all shipped offline renders leave it disabled. */
  weakSignalFade: { enabled: false; startSeconds: number; endSeconds: number; targetGain: number };
}
const noWeakSignalFade = { enabled: false, startSeconds: 0, endSeconds: 0, targetGain: 1 } as const;
export interface OfflineCompressionCandidate {
  id: 'C1-BASELINE' | 'C2-COMPRESSED' | 'C3-LIMITED';
  outputFile: string;
  description: string;
  profile: RadioVoiceProfile;
}
/** Profile C with every non-dialogue artifact disabled for the compression study. */
export const PROFILE_C_COMPRESSION_BASELINE: Readonly<RadioVoiceProfile> = {
  ...DEFAULT_RADIO_VOICE_PROFILE, highPassFrequencyHz: 420, highPassQ: 0.9, lowPassFrequencyHz: 2_500, lowPassQ: 0.9,
  outputGain: 1, compressorThresholdDb: -28, compressorKneeDb: 10, compressorRatio: 3.2, compressorAttackSeconds: 0.01,
  compressorReleaseSeconds: 0.15, distortionAmount: 0.35, staticGain: 0, echoDelaySeconds: 0, echoFeedback: 0, echoMix: 0,
};
/** Artifact-free compression study derived from Profile C. These candidates do not alter live defaults. */
export const OFFLINE_COMPRESSION_CANDIDATES: readonly OfflineCompressionCandidate[] = [
  { id: 'C1-BASELINE', outputFile: 'C1-BASELINE.wav', description: 'Profile C voice settings with its baseline 3.2:1 compressor; static, echo, transients, and weak-signal fade are disabled.', profile: { ...PROFILE_C_COMPRESSION_BASELINE } },
  { id: 'C2-COMPRESSED', outputFile: 'C2-COMPRESSED.wav', description: 'Profile C voice settings with approximately 4:1 compression and the same soft knee; artifacts are disabled.', profile: { ...PROFILE_C_COMPRESSION_BASELINE, compressorRatio: 4 } },
  { id: 'C3-LIMITED', outputFile: 'C3-LIMITED.wav', description: 'Profile C voice settings with approximately 6:1 gentle limiting and gentle soft saturation; artifacts are disabled.', profile: { ...PROFILE_C_COMPRESSION_BASELINE, compressorRatio: 6, distortionAmount: 0.5 } },
];
export const OFFLINE_COMPARISON_PROFILES: readonly OfflineComparisonProfile[] = [
  {
    id: 'A-SOFT', outputFile: 'PROFILE-A-SOFT.wav', description: 'Gentle narrow-band radio; no saturation, echo, or carrier noise.',
    profile: { ...DEFAULT_RADIO_VOICE_PROFILE, highPassFrequencyHz: 220, highPassQ: 0.7, lowPassFrequencyHz: 3_200, lowPassQ: 0.7, outputGain: 0.84, compressorThresholdDb: -25, compressorKneeDb: 12, compressorRatio: 2.2, compressorAttackSeconds: 0.012, compressorReleaseSeconds: 0.18, distortionAmount: 0, echoDelaySeconds: 0, echoFeedback: 0, echoMix: 0, staticGain: 0 },
    weakSignalFade: noWeakSignalFade,
  },
  {
    id: 'B-WALKIE', outputFile: 'PROFILE-B-WALKIE.wav', description: 'Clear walkie-talkie bandwidth with deliberately modest saturation and no echo or carrier noise.',
    profile: { ...DEFAULT_RADIO_VOICE_PROFILE, highPassFrequencyHz: 360, highPassQ: 0.8, lowPassFrequencyHz: 2_850, lowPassQ: 0.8, outputGain: 0.94, compressorThresholdDb: -27, compressorKneeDb: 10, compressorRatio: 3, compressorAttackSeconds: 0.01, compressorReleaseSeconds: 0.16, distortionAmount: 0.55, echoDelaySeconds: 0, echoFeedback: 0, echoMix: 0, staticGain: 0 },
    weakSignalFade: noWeakSignalFade,
  },
  {
    id: 'C-WEAK-SIGNAL', outputFile: 'PROFILE-C-WEAK-SIGNAL.wav', description: 'Weak but intelligible radio link with modest saturation and a quiet filtered carrier.',
    profile: { ...DEFAULT_RADIO_VOICE_PROFILE, highPassFrequencyHz: 420, highPassQ: 0.9, lowPassFrequencyHz: 2_500, lowPassQ: 0.9, outputGain: 1, compressorThresholdDb: -28, compressorKneeDb: 10, compressorRatio: 3.2, compressorAttackSeconds: 0.01, compressorReleaseSeconds: 0.15, distortionAmount: 0.35, echoDelaySeconds: 0, echoFeedback: 0, echoMix: 0, staticGain: 0.025 },
    weakSignalFade: noWeakSignalFade,
  },
];

/** Seeded source used only for reproducible developer comparison renders. */
export function seededRandom(seed = 0x92): () => number { let state = seed >>> 0; return () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 0x1_0000_0000; }; }
function transient(context: OfflineAudioContext, kind: keyof typeof transientDuration, random: () => number): AudioBuffer {
  const frames = Math.round(context.sampleRate * transientDuration[kind]); const buffer = context.createBuffer(1, frames, context.sampleRate); const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) { const p = i / Math.max(1, frames - 1); const envelope = kind === 'start' ? (1 - p) ** 2 : Math.sin(Math.PI * p) * (1 - p); const frequency = kind === 'start' ? 1450 : 980; data[i] = (Math.sin(2 * Math.PI * frequency * i / context.sampleRate) * .7 + (random() * 2 - 1) * .3) * envelope * .045; }
  return buffer;
}
function connectTransient(context: OfflineAudioContext, destination: AudioNode, when: number, kind: keyof typeof transientDuration, random: () => number): void { const source = context.createBufferSource(); source.buffer = transient(context, kind, random); source.connect(destination); source.start(when); }
function staticNoise(context: OfflineAudioContext, destination: AudioNode, duration: number, profile: RadioVoiceProfile, random: () => number): void {
  if (profile.staticGain <= 0) return;
  const buffer = context.createBuffer(1, Math.ceil(duration * context.sampleRate), context.sampleRate); const data = buffer.getChannelData(0); for (let i = 0; i < data.length; i += 1) data[i] = random() * 2 - 1;
  const source = context.createBufferSource(); source.buffer = buffer; const filter = context.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 2000; filter.Q.value = .7; const gain = context.createGain(); source.connect(filter); filter.connect(gain); gain.connect(destination);
  for (let seconds = 0; seconds < duration; seconds += .18) { const burst = random() < .12 && seconds >= 1.4; const target = Math.min(profile.staticGain, profile.staticGain * (.48 + random() * .22 + (burst ? .2 : 0))); gain.gain.setValueAtTime(target, seconds); } source.start(0);
}
function measure(buffer: AudioBuffer): AudioMeasurement { let peak = 0; let square = 0; let clippedSamples = 0; const samples = buffer.getChannelData(0); for (const sample of samples) { peak = Math.max(peak, Math.abs(sample)); square += sample * sample; if (Math.abs(sample) >= .999999) clippedSamples += 1; } return { durationSeconds: buffer.duration, sampleRate: buffer.sampleRate, peak, rms: Math.sqrt(square / samples.length), clippedSamples }; }
function difference(left: AudioBuffer, right: AudioBuffer): number { const a = left.getChannelData(0), b = right.getChannelData(0); const length = Math.min(a.length, b.length); let square = 0; for (let i = 0; i < length; i += 1) { const d = a[i] - b[i]; square += d * d; } return Math.sqrt(square / length); }
function attenuationDb(rms: number, dryRms: number): number { return rms === 0 ? -Infinity : 20 * Math.log10(rms / dryRms); }
function stageReport(rms: number, differenceRms: number, dryRms: number, enabled: boolean): AudioStageReport { return { enabled, rms, differenceRms, attenuationDbVsDry: attenuationDb(rms, dryRms) }; }
function renderLength(input: AudioBuffer, profile: RadioVoiceProfile, includeRelease: boolean): number { return Math.ceil((input.duration + Math.max(profile.echoDelaySeconds + .1, includeRelease ? transientDuration.release : 0)) * input.sampleRate); }
async function render(input: AudioBuffer, variant: AudioCompareVariant, profile: RadioVoiceProfile): Promise<AudioBuffer> {
  // DRY is the untouched source. RADIO and WET deliberately share the production voice graph.
  const context = new OfflineAudioContext(1, variant === 'DRY' ? input.length : renderLength(input, profile, variant === 'WET'), input.sampleRate);
  const source = context.createBufferSource(); source.buffer = input; source.start(0);
  if (variant === 'DRY') source.connect(context.destination);
  else {
    const nodes: ProcessingNodes = createRadioProcessingGraph(context, source, context.destination, profile); void nodes;
    if (variant === 'WET') { const random = seededRandom(); connectTransient(context, context.destination, 0, 'start', random); connectTransient(context, context.destination, input.duration, 'release', random); staticNoise(context, context.destination, context.length / context.sampleRate, profile, random); }
  }
  return context.startRendering();
}
export interface CompressorReport {
  thresholdDb: number;
  ratio: number;
  kneeDb: number;
  attackSeconds: number;
  releaseSeconds: number;
  gainReduction: { method: 'estimated-static-soft-knee'; peakDb: number; rmsDb: number; note: string };
}
export interface OfflineCompressionComparison {
  audio: AudioBuffer;
  measurement: AudioMeasurement;
  compressor: CompressorReport;
}
function db(value: number): number { return value === 0 ? -Infinity : 20 * Math.log10(value); }
/** Estimates the compressor's instantaneous soft-knee transfer. Attack and release require implementation-specific detector state, so they are reported separately. */
function estimatedGainReduction(input: AudioBuffer, profile: RadioVoiceProfile): CompressorReport['gainReduction'] {
  const samples = input.getChannelData(0); const threshold = profile.compressorThresholdDb; const knee = profile.compressorKneeDb; const ratio = profile.compressorRatio;
  const reduction = (levelDb: number): number => {
    if (!Number.isFinite(levelDb) || levelDb <= threshold - knee / 2) return 0;
    if (levelDb >= threshold + knee / 2) return levelDb - (threshold + (levelDb - threshold) / ratio);
    const over = levelDb - threshold + knee / 2;
    return (1 - 1 / ratio) * over * over / (2 * knee);
  };
  let inputSquares = 0; let compressedSquares = 0; let peak = 0;
  for (const sample of samples) { const magnitude = Math.abs(sample); const gain = 10 ** (-reduction(db(magnitude)) / 20); inputSquares += sample * sample; compressedSquares += (sample * gain) ** 2; peak = Math.max(peak, reduction(db(magnitude))); }
  return { method: 'estimated-static-soft-knee', peakDb: peak, rmsDb: -20 * Math.log10(Math.sqrt(compressedSquares / inputSquares)), note: 'Estimated from input samples using the configured static soft-knee transfer; it excludes detector attack/release dynamics and downstream filtering/saturation.' };
}
/** Renders one artifact-free compression candidate through the unmodified production dialogue graph. */
export async function renderOfflineCompressionComparison(input: AudioBuffer, candidate: OfflineCompressionCandidate): Promise<OfflineCompressionComparison> {
  const audio = await render(input, 'RADIO', candidate.profile);
  return { audio, measurement: measure(audio), compressor: { thresholdDb: candidate.profile.compressorThresholdDb, ratio: candidate.profile.compressorRatio, kneeDb: candidate.profile.compressorKneeDb, attackSeconds: candidate.profile.compressorAttackSeconds, releaseSeconds: candidate.profile.compressorReleaseSeconds, gainReduction: estimatedGainReduction(input, candidate.profile) } };
}

/** Renders direct source, shared dialogue DSP, and DSP plus production-style carrier/transients. */
export async function renderOfflineComparison(input: AudioBuffer, profile: Readonly<RadioVoiceProfile> = DEFAULT_RADIO_VOICE_PROFILE): Promise<OfflineComparison> {
  const selected = { ...profile };
  const [dry, wet, radio, transientOnly, staticOnly] = await Promise.all([
    render(input, 'DRY', selected), render(input, 'WET', selected), render(input, 'RADIO', selected),
    render(input, 'WET', { ...selected, outputGain: 0, staticGain: 0 }),
    render(input, 'WET', { ...selected, outputGain: 0 }),
  ]);
  const measurements = { DRY: measure(dry), WET: measure(wet), RADIO: measure(radio) };
  return {
    dry, wet, radio, measurements,
    difference: { wetVsDry: difference(wet, dry), radioVsDry: difference(radio, dry), wetVsRadio: difference(wet, radio) },
    attenuationDb: { dryVsDry: 0, wetVsDry: attenuationDb(measurements.WET.rms, measurements.DRY.rms), radioVsDry: attenuationDb(measurements.RADIO.rms, measurements.DRY.rms) },
    stages: {
      dsp: stageReport(measurements.RADIO.rms, difference(radio, dry), measurements.DRY.rms, true),
      // This is the isolated carrier contribution: WET without dialogue minus WET without dialogue/static.
      static: stageReport(difference(staticOnly, transientOnly), difference(staticOnly, transientOnly), measurements.DRY.rms, selected.staticGain > 0),
      transients: stageReport(measure(transientOnly).rms, measure(transientOnly).rms, measurements.DRY.rms, true),
    },
    profile: selected,
  };
}
