/** Hardware-agnostic contract for queueing radio transmissions. */
import { DEFAULT_RADIO_VOICE_PROFILE, type RadioVoiceProfile } from './radioVoiceProfile';

export interface ITransmissionPlayer extends EventTarget { enqueue(transmissionId: string): boolean; cancel?(): void; }
export interface TransmissionManifest { [transmissionId: string]: { file: string; durationMs: number }; }
export async function preloadTransmissions(manifest: TransmissionManifest, audioContext: AudioContext): Promise<Map<string, AudioBuffer>> {
  const buffers = new Map<string, AudioBuffer>();
  await Promise.all(Object.entries(manifest).map(async ([id, clip]) => { try {
    const response = await fetch(resolveTransmissionUrl(clip.file));
    if (!response.ok) throw new Error(`Request failed with status ${response.status}.`);
    buffers.set(id, await audioContext.decodeAudioData(await response.arrayBuffer()));
  } catch (error) { console.error(`Could not preload transmission "${id}".`, error); } }));
  return buffers;
}
export interface AudioOutput { getDestination(): AudioDestinationNode; }
const QUEUE_CAPACITY = 2;
export const STATIC_ENVELOPE_CADENCE_MS = 180;
export const STATIC_BURST_MIN_INTERVAL_MS = 1_400;
const STATIC_SQUELCH_SECONDS = 0.045;
const MAX_STATIC_GAIN = 0.12;
export const TRANSMISSION_START_DELAY_SECONDS = 0.06;
export const TRANSMISSION_START_TRANSIENT_SECONDS = 0.032;
export const TRANSMISSION_RELEASE_TRANSIENT_SECONDS = 0.04;
const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value));

/**
 * Keeps hiss below the slider ceiling. Speech reduces, rather than increases, it;
 * a rare burst raises only the otherwise quiet noise floor.
 */
export function calculateStaticEnvelope(staticGain: number, speechLevel: number, variation: number, burst = false): number {
  const ceiling = clamp(staticGain, 0, MAX_STATIC_GAIN);
  if (ceiling === 0) return 0;
  const irregularFloor = 0.48 + clamp(variation, 0, 1) * 0.22;
  const speechReduction = 1 - clamp(speechLevel, 0, 1) * 0.55;
  const burstLift = burst ? 0.20 : 0;
  return clamp(ceiling * (irregularFloor + burstLift) * speechReduction, 0, ceiling);
}
/** @deprecated Use RadioVoiceProfile. */
export type RadioEffectsConfig = RadioVoiceProfile;
export const DEFAULT_RADIO_EFFECTS = DEFAULT_RADIO_VOICE_PROFILE;
const DISTORTION_SAMPLES = 44_100;
export type ProcessingNodes = { compressor: DynamicsCompressorNode; highPass: BiquadFilterNode; lowPass: BiquadFilterNode; distortion: WaveShaperNode; delay: DelayNode; echoGain: GainNode; analyser: AnalyserNode; };
type StaticRoute = { source: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode; analyser: AnalyserNode; timer: ReturnType<typeof setInterval> | null; lastBurstAt: number };
type TransientRoute = { source: AudioBufferSourceNode; gain: GainNode };

/** Creates the production dialogue DSP graph for both live and offline contexts. */
export function createRadioProcessingGraph(context: BaseAudioContext, source: AudioBufferSourceNode, destination: AudioNode, profile: Readonly<RadioVoiceProfile>): ProcessingNodes {
  const gain = context.createGain(); gain.gain.value = profile.outputGain;
  const nodes: ProcessingNodes = { compressor: context.createDynamicsCompressor(), highPass: context.createBiquadFilter(), lowPass: context.createBiquadFilter(), distortion: context.createWaveShaper(), delay: context.createDelay(0.1), echoGain: context.createGain(), analyser: context.createAnalyser() };
  nodes.highPass.type = 'highpass'; nodes.lowPass.type = 'lowpass'; applyRadioVoiceProfile(nodes, profile);
  source.connect(nodes.compressor); nodes.compressor.connect(nodes.distortion); nodes.distortion.connect(nodes.highPass); nodes.highPass.connect(nodes.lowPass); nodes.lowPass.connect(gain); gain.connect(destination);
  nodes.lowPass.connect(nodes.delay); nodes.delay.connect(nodes.echoGain); nodes.echoGain.connect(gain); nodes.lowPass.connect(nodes.analyser);
  return nodes;
}
/** Applies the exact production profile values without changing their interpretation. */
export function applyRadioVoiceProfile(nodes: ProcessingNodes, profile: Readonly<RadioVoiceProfile>): void {
  nodes.compressor.threshold.value = profile.compressorThresholdDb; nodes.compressor.knee.value = profile.compressorKneeDb;
  nodes.compressor.ratio.value = profile.compressorRatio; nodes.compressor.attack.value = profile.compressorAttackSeconds; nodes.compressor.release.value = profile.compressorReleaseSeconds;
  nodes.highPass.frequency.value = profile.highPassFrequencyHz; nodes.highPass.Q.value = profile.highPassQ;
  nodes.lowPass.frequency.value = profile.lowPassFrequencyHz; nodes.lowPass.Q.value = profile.lowPassQ;
  nodes.distortion.curve = profile.distortionAmount > 0 ? createSigmoidCurve(profile.distortionAmount) : null;
  nodes.delay.delayTime.value = profile.echoDelaySeconds; nodes.echoGain.gain.value = profile.echoMix;
}

/** Plays narrative buffers and isolated previews through the same live-updatable radio profile. */
export class AudioSystem extends EventTarget implements ITransmissionPlayer {
  private queue: string[] = [];
  private isPlaying = false;
  private activeSource: AudioBufferSourceNode | null = null;
  private previewSource: AudioBufferSourceNode | null = null;
  private readonly activeProcessing = new Set<ProcessingNodes>();
  private readonly staticRoutes = new Map<AudioBufferSourceNode, StaticRoute>();
  private staticBuffer: AudioBuffer | null = null;
  private readonly transientRoutes = new Map<AudioBufferSourceNode, Set<TransientRoute>>();
  private readonly audioContext: AudioContext;
  private readonly buffers: ReadonlyMap<string, AudioBuffer>;
  private readonly outputGain: GainNode;
  private effects: RadioVoiceProfile;
  constructor(audioContext: AudioContext, audioOutput: AudioOutput, buffers: ReadonlyMap<string, AudioBuffer>, effects: Readonly<RadioVoiceProfile> = DEFAULT_RADIO_VOICE_PROFILE) {
    super(); this.audioContext = audioContext; this.buffers = buffers; this.effects = { ...effects };
    this.outputGain = audioContext.createGain(); this.outputGain.gain.value = 1; this.outputGain.connect(audioOutput.getDestination());
  }
  /** Sets the listener volume without altering the radio voice profile or playback lifecycle. */
  setVolume(volume: number): void { this.outputGain.gain.value = clamp(volume, 0, 1); }
  enqueue(transmissionId: string): boolean {
    if (this.queue.length >= QUEUE_CAPACITY) { console.warn(`Transmission queue is full; rejected "${transmissionId}".`); return false; }
    this.queue.push(transmissionId); if (!this.isPlaying) this.playCurrent(); return true;
  }
  /** Updates every active dialogue, preview, and parallel static route without restarting playback. */
  setRadioVoiceProfile(profile: Readonly<RadioVoiceProfile>): void {
    this.effects = { ...profile };
    this.activeProcessing.forEach((nodes) => applyRadioVoiceProfile(nodes, this.effects));
    for (const [mainSource, route] of this.staticRoutes) this.fadeStaticRoute(mainSource, route, this.effects.staticGain);
    if (this.effects.staticGain > 0) this.getActiveSources().forEach((source) => this.startStatic(source));
  }
  /** Plays a buffer outside the narrative queue; it never emits completion events. */
  playPreview(transmissionId: string): boolean {
    this.stopPreview();
    const buffer = this.buffers.get(transmissionId); if (!buffer) return false;
    const source = this.createSource(buffer); this.previewSource = source;
    source.onended = () => { if (this.previewSource === source) this.previewSource = null; this.stopStatic(source); };
    this.playTransmissionStart(source); source.start((this.audioContext.currentTime ?? 0) + TRANSMISSION_START_DELAY_SECONDS); this.startStatic(source); return true;
  }
  cancel(): void {
    this.queue = []; this.isPlaying = false; this.stopSource(this.activeSource); this.activeSource = null; this.stopPreview(); this.stopAllTransients();
  }
  private getActiveSources(): AudioBufferSourceNode[] { return [this.activeSource, this.previewSource].filter((source): source is AudioBufferSourceNode => source !== null); }
  private stopPreview(): void { this.stopSource(this.previewSource); this.previewSource = null; }
  private stopSource(source: AudioBufferSourceNode | null): void { if (!source) return; source.onended = null; this.stopStatic(source); this.stopTransients(source); try { source.stop(); } catch { /* source may have ended */ } }
  private playCurrent(): void {
    const id = this.queue[0]; if (id === undefined) return; this.isPlaying = true;
    const buffer = this.buffers.get(id); if (!buffer) { this.completeCurrent(); return; }
    const source = this.createSource(buffer); this.activeSource = source;
    source.onended = () => {
      if (this.activeSource !== source) return;
      this.activeSource = null; this.stopStatic(source);
      // The release starts only after speech ends, then keeps the queue quiet until it settles.
      this.playTransmissionRelease(source, () => this.completeCurrent());
    };
    this.playTransmissionStart(source);
    source.start((this.audioContext.currentTime ?? 0) + TRANSMISSION_START_DELAY_SECONDS); this.startStatic(source);
  }
  private createSource(buffer: AudioBuffer): AudioBufferSourceNode {
    const source = this.audioContext.createBufferSource(); source.buffer = buffer;
    const nodes = createRadioProcessingGraph(this.audioContext, source, this.outputGain, this.effects);
    this.activeProcessing.add(nodes);
    (source as AudioBufferSourceNode & { __radioProcessing?: ProcessingNodes }).__radioProcessing = nodes;
    source.addEventListener('ended', () => { this.activeProcessing.delete(nodes); this.stopStatic(source); this.stopTransients(source); }, { once: true });
    return source;
  }
  /** Builds local transmission clicks rather than downloading or redistributing a reference recording. */
  private playTransmissionStart(mainSource: AudioBufferSourceNode): void { this.playTransient(mainSource, 'start'); }
  private playTransmissionRelease(mainSource: AudioBufferSourceNode, onEnded: () => void): void { this.playTransient(mainSource, 'release', onEnded); }
  private playTransient(mainSource: AudioBufferSourceNode, kind: 'start' | 'release', onEnded?: () => void): void {
    const duration = kind === 'start' ? TRANSMISSION_START_TRANSIENT_SECONDS : TRANSMISSION_RELEASE_TRANSIENT_SECONDS;
    const buffer = this.createTransientBuffer(kind, duration);
    const source = this.audioContext.createBufferSource(); const gain = this.audioContext.createGain();
    source.buffer = buffer; gain.gain.value = 1; source.connect(gain); gain.connect(this.outputGain);
    const route = { source, gain }; const routes = this.transientRoutes.get(mainSource) ?? new Set<TransientRoute>();
    routes.add(route); this.transientRoutes.set(mainSource, routes);
    source.onended = () => { routes.delete(route); if (routes.size === 0) this.transientRoutes.delete(mainSource); source.disconnect(); gain.disconnect(); onEnded?.(); };
    source.start();
  }
  private stopAllTransients(): void { for (const source of [...this.transientRoutes.keys()]) this.stopTransients(source); }
  private stopTransients(mainSource: AudioBufferSourceNode): void {
    const routes = this.transientRoutes.get(mainSource); if (!routes) return; this.transientRoutes.delete(mainSource);
    for (const route of routes) { route.source.onended = null; try { route.source.stop(); } catch { /* source may already have ended */ } route.source.disconnect(); route.gain.disconnect(); }
  }
  private createTransientBuffer(kind: 'start' | 'release', duration: number): AudioBuffer {
    const frames = Math.max(1, Math.round(this.audioContext.sampleRate * duration));
    const buffer = this.audioContext.createBuffer(1, frames, this.audioContext.sampleRate); const channel = buffer.getChannelData(0);
    for (let index = 0; index < frames; index += 1) {
      const progress = index / Math.max(1, frames - 1); const envelope = kind === 'start' ? (1 - progress) ** 2 : Math.sin(Math.PI * progress) * (1 - progress);
      const tone = Math.sin(2 * Math.PI * (kind === 'start' ? 1_450 : 980) * index / this.audioContext.sampleRate);
      channel[index] = (tone * 0.7 + (Math.random() * 2 - 1) * 0.3) * envelope * 0.045;
    }
    return buffer;
  }
  /** One reusable white-noise buffer with a bounded, speech-aware envelope. */
  private startStatic(mainSource: AudioBufferSourceNode): void {
    if (this.effects.staticGain <= 0 || this.staticRoutes.has(mainSource)) return;
    const source = this.audioContext.createBufferSource(); source.buffer = this.getStaticBuffer(); source.loop = true;
    const filter = this.audioContext.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 2_000; filter.Q.value = 0.7;
    const gain = this.audioContext.createGain(); gain.gain.value = 0;
    const analyser = this.findProcessing(mainSource)?.analyser ?? this.audioContext.createAnalyser();
    source.connect(filter); filter.connect(gain); gain.connect(this.outputGain);
    const route: StaticRoute = { source, filter, gain, analyser, timer: null, lastBurstAt: -Infinity };
    this.staticRoutes.set(mainSource, route);
    source.start();
    // A short opening squelch makes the carrier arrival audible without a click.
    this.rampGain(gain, Math.min(this.effects.staticGain * 0.32, MAX_STATIC_GAIN), true, STATIC_SQUELCH_SECONDS);
    this.updateStaticEnvelope(route);
    route.timer = setInterval(() => this.updateStaticEnvelope(route), STATIC_ENVELOPE_CADENCE_MS);
  }
  private findProcessing(source: AudioBufferSourceNode): ProcessingNodes | undefined {
    // Processing nodes are created once per source, and source's ended listener cleans them up.
    // The analyser is attached in createSource; retain the association without exposing it publicly.
    return (source as AudioBufferSourceNode & { __radioProcessing?: ProcessingNodes }).__radioProcessing;
  }
  private updateStaticEnvelope(route: StaticRoute): void {
    if (!this.staticRoutesHas(route) || this.effects.staticGain <= 0) return;
    const nowMs = (this.audioContext.currentTime ?? 0) * 1_000;
    const burst = nowMs - route.lastBurstAt >= STATIC_BURST_MIN_INTERVAL_MS && Math.random() < 0.12;
    if (burst) route.lastBurstAt = nowMs;
    this.rampGain(route.gain, calculateStaticEnvelope(this.effects.staticGain, this.readSpeechLevel(route.analyser), Math.random(), burst), false, STATIC_ENVELOPE_CADENCE_MS / 1_000);
  }
  private staticRoutesHas(route: StaticRoute): boolean { return [...this.staticRoutes.values()].includes(route); }
  private readSpeechLevel(analyser: AnalyserNode): number {
    const bins = new Uint8Array(analyser.frequencyBinCount || 32); analyser.getByteTimeDomainData(bins);
    let sum = 0; for (const value of bins) { const sample = (value - 128) / 128; sum += sample * sample; }
    return clamp(Math.sqrt(sum / bins.length) * 3, 0, 1);
  }
  private fadeStaticRoute(mainSource: AudioBufferSourceNode, route: StaticRoute, target: number): void {
    if (target > 0) { this.updateStaticEnvelope(route); return; }
    this.stopStatic(mainSource);
  }
  private stopStatic(mainSource: AudioBufferSourceNode): void {
    const route = this.staticRoutes.get(mainSource); if (!route) return;
    this.staticRoutes.delete(mainSource); if (route.timer !== null) clearInterval(route.timer);
    // Closing squelch is intentionally brief; all graph objects are detached afterwards.
    this.rampGain(route.gain, Math.min(this.effects.staticGain * 0.22, MAX_STATIC_GAIN), false, STATIC_SQUELCH_SECONDS / 2);
    this.rampGain(route.gain, 0, false, STATIC_SQUELCH_SECONDS);
    route.source.onended = () => { route.source.disconnect(); route.filter.disconnect(); route.gain.disconnect(); };
    try { route.source.stop((this.audioContext.currentTime ?? 0) + STATIC_SQUELCH_SECONDS); } catch { route.source.onended?.(new Event('ended')); }
  }
  private rampGain(gain: GainNode, target: number, fromSilence: boolean, seconds: number): void {
    const parameter = gain.gain; const now = this.audioContext.currentTime ?? 0;
    parameter.cancelScheduledValues(now); parameter.setValueAtTime(fromSilence ? 0 : parameter.value, now); parameter.linearRampToValueAtTime(target, now + seconds);
  }
  private getStaticBuffer(): AudioBuffer {
    if (this.staticBuffer !== null) return this.staticBuffer;
    const frames = Math.max(1, Math.round(this.audioContext.sampleRate * 2));
    const buffer = this.audioContext.createBuffer(1, frames, this.audioContext.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) channel[index] = Math.random() * 2 - 1;
    this.staticBuffer = buffer; return buffer;
  }
  private completeCurrent(): void { const transmissionId = this.queue.shift(); this.isPlaying = false; if (this.queue.length) this.playCurrent(); this.dispatchEvent(new CustomEvent('playback:complete', { detail: { transmissionId } })); }
}
function resolveTransmissionUrl(file: string): string { return file.startsWith('/') || /^https?:\/\//.test(file) ? file : `/audio/${file}`; }
function createSigmoidCurve(amount: number): Float32Array<ArrayBuffer> { const curve = new Float32Array(DISTORTION_SAMPLES) as Float32Array<ArrayBuffer>; const normalizer = Math.tanh(amount); for (let i = 0; i < curve.length; i += 1) { const input = (i * 2) / (curve.length - 1) - 1; curve[i] = Math.tanh(amount * input) / normalizer; } return curve; }
