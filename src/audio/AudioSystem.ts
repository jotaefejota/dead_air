/**
 * Hardware-agnostic contract for queueing radio transmissions.
 */
export interface ITransmissionPlayer extends EventTarget {
  /** Adds an item to the bounded transmission queue. */
  enqueue(transmissionId: string): boolean;
}

/** Metadata for the audio clips available to a chapter. */
export interface TransmissionManifest {
  [transmissionId: string]: {
    /** Path served from the application's public audio directory. */
    file: string;
    /** Informational duration. Playback uses the decoded buffer duration. */
    durationMs: number;
  };
}

/**
 * Fetches and decodes each manifest clip independently.
 *
 * A failed clip is omitted so AudioSystem can complete that transmission
 * immediately rather than blocking the narrative.
 */
export async function preloadTransmissions(
  manifest: TransmissionManifest,
  audioContext: AudioContext,
): Promise<Map<string, AudioBuffer>> {
  const buffers = new Map<string, AudioBuffer>();

  await Promise.all(Object.entries(manifest).map(async ([transmissionId, clip]) => {
    try {
      const response = await fetch(resolveTransmissionUrl(clip.file));
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}.`);
      }

      const encodedAudio = await response.arrayBuffer();
      const buffer = await audioContext.decodeAudioData(encodedAudio);
      buffers.set(transmissionId, buffer);
    } catch (error) {
      console.error(`Could not preload transmission "${transmissionId}".`, error);
    }
  }));

  return buffers;
}

/** The audio-routing portion of the HAL needed by AudioSystem. */
export interface AudioOutput {
  getDestination(): AudioDestinationNode;
}

const QUEUE_CAPACITY = 2;
export interface RadioEffectsConfig {
  filterFrequencyHz: number;
  filterQ: number;
  distortionAmount: number;
}

export const DEFAULT_RADIO_EFFECTS: Readonly<RadioEffectsConfig> = {
  filterFrequencyHz: 1500,
  filterQ: 1.5,
  distortionAmount: 50,
};

const DISTORTION_SAMPLES = 44_100;

/**
 * Plays pre-decoded transmission buffers through a radio-style effects chain.
 *
 * The active item remains at the head of the queue until it completes. This
 * keeps the queue bounded across both the current item and pending items.
 */
export class AudioSystem extends EventTarget implements ITransmissionPlayer {
  private queue: string[] = [];
  private isPlaying = false;

  private readonly audioContext: AudioContext;
  private readonly audioOutput: AudioOutput;
  private readonly buffers: ReadonlyMap<string, AudioBuffer>;
  private readonly effects: RadioEffectsConfig;

  constructor(
    audioContext: AudioContext,
    audioOutput: AudioOutput,
    buffers: ReadonlyMap<string, AudioBuffer>,
    effects: RadioEffectsConfig = DEFAULT_RADIO_EFFECTS,
  ) {
    super();
    this.audioContext = audioContext;
    this.audioOutput = audioOutput;
    this.buffers = buffers;
    this.effects = effects;
  }

  enqueue(transmissionId: string): boolean {
    if (this.queue.length >= QUEUE_CAPACITY) {
      console.warn(`Transmission queue is full; rejected "${transmissionId}".`);
      return false;
    }

    this.queue.push(transmissionId);
    if (!this.isPlaying) {
      this.playCurrent();
    }
    return true;
  }

  private playCurrent(): void {
    const transmissionId = this.queue[0];
    if (transmissionId === undefined) {
      return;
    }

    this.isPlaying = true;
    const buffer = this.buffers.get(transmissionId);
    if (buffer === undefined) {
      this.completeCurrent();
      return;
    }

    // AudioBufferSourceNodes are one-shot nodes, so a new source is required
    // for every transmission, including repeated transmission ids.
    const source = this.audioContext.createBufferSource();
    const distortion = this.audioContext.createWaveShaper();
    const filter = this.audioContext.createBiquadFilter();

    source.buffer = buffer;
    distortion.curve = createSigmoidCurve(this.effects.distortionAmount);
    filter.type = 'bandpass';
    filter.frequency.value = this.effects.filterFrequencyHz;
    filter.Q.value = this.effects.filterQ;

    source.connect(distortion);
    distortion.connect(filter);
    filter.connect(this.audioOutput.getDestination());
    source.onended = () => this.completeCurrent();
    source.start();
  }

  private completeCurrent(): void {
    const transmissionId = this.queue.shift();
    this.isPlaying = false;

    if (this.queue.length > 0) {
      this.playCurrent();
    }

    this.dispatchEvent(new CustomEvent('playback:complete', { detail: { transmissionId } }));
  }
}

function resolveTransmissionUrl(file: string): string {
  return file.startsWith('/') || /^https?:\/\//.test(file) ? file : `/audio/${file}`;
}

function createSigmoidCurve(amount: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(DISTORTION_SAMPLES) as Float32Array<ArrayBuffer>;
  const normalizer = Math.tanh(amount);

  for (let index = 0; index < curve.length; index += 1) {
    const input = (index * 2) / (curve.length - 1) - 1;
    curve[index] = Math.tanh(amount * input) / normalizer;
  }

  return curve;
}
