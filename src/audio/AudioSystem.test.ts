import { afterEach, describe, expect, it, vi } from 'vitest'
import { AudioSystem, calculateStaticEnvelope, preloadTransmissions, STATIC_BURST_MIN_INTERVAL_MS, TRANSMISSION_RELEASE_TRANSIENT_SECONDS, TRANSMISSION_START_DELAY_SECONDS, type AudioOutput, type TransmissionManifest } from './AudioSystem'
import { DEFAULT_RADIO_VOICE_PROFILE } from './radioVoiceProfile'
type MockSource = {
  addEventListener: ReturnType<typeof vi.fn>;
  buffer: AudioBuffer | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  onended: (() => void) | null;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
};
type MockCompressor = { attack: { value: number }; connect: ReturnType<typeof vi.fn>; knee: { value: number }; ratio: { value: number }; release: { value: number }; threshold: { value: number } };
type MockWaveShaper = { connect: ReturnType<typeof vi.fn>; curve: Float32Array<ArrayBuffer> | null };
type MockFilter = { Q: { value: number }; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; frequency: { value: number }; type: BiquadFilterType };
type MockGain = { connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn>; gain: { cancelScheduledValues: ReturnType<typeof vi.fn>; linearRampToValueAtTime: ReturnType<typeof vi.fn>; setValueAtTime: ReturnType<typeof vi.fn>; value: number } };
function createAudioMocks(buffers: ReadonlyMap<string, AudioBuffer> = new Map()) {
  const sources: MockSource[] = [];
  const compressors: MockCompressor[] = [];
  const distortions: MockWaveShaper[] = [];
  const filters: MockFilter[] = [];
  const gains: MockGain[] = [];
  const delays: Array<{ connect: ReturnType<typeof vi.fn>; delayTime: { value: number } }> = [];
  const destination = {} as AudioDestinationNode;
  const audioContext = {
    createBufferSource: vi.fn(() => {
      const source: MockSource = { addEventListener: vi.fn(), buffer: null, connect: vi.fn(), disconnect: vi.fn(), onended: null, start: vi.fn(), stop: vi.fn() };
      sources.push(source);
      return source;
    }),
    createDynamicsCompressor: vi.fn(() => {
      const compressor: MockCompressor = { connect: vi.fn(), threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 }, attack: { value: 0 }, release: { value: 0 } };
      compressors.push(compressor); return compressor;
    }),
    createWaveShaper: vi.fn(() => {
      const distortion: MockWaveShaper = { connect: vi.fn(), curve: null };
      distortions.push(distortion);
      return distortion;
    }),
    createBiquadFilter: vi.fn(() => {
      const filter: MockFilter = { Q: { value: 0 }, connect: vi.fn(), disconnect: vi.fn(), frequency: { value: 0 }, type: 'lowpass' };
      filters.push(filter);
      return filter;
    }),
    createAnalyser: vi.fn(() => ({ connect: vi.fn(), frequencyBinCount: 32, getByteTimeDomainData: vi.fn((data: Uint8Array) => data.fill(128)) })),
    createGain: vi.fn(() => {
      const gain: MockGain = { connect: vi.fn(), disconnect: vi.fn(), gain: { cancelScheduledValues: vi.fn(), linearRampToValueAtTime: vi.fn(function (this: { value: number }, value: number) { this.value = value }), setValueAtTime: vi.fn(function (this: { value: number }, value: number) { this.value = value }), value: 0 } };
      gains.push(gain);
      return gain;
    }),
    currentTime: 0,
    sampleRate: 44_100,
    createBuffer: vi.fn(() => ({ getChannelData: () => new Float32Array(88_200) })),
    createDelay: vi.fn(() => {
      const delay = { connect: vi.fn(), delayTime: { value: 0 } };
      delays.push(delay);
      return delay;
    }),
  } as unknown as AudioContext;
  const audioOutput: AudioOutput = { getDestination: vi.fn(() => destination) };
  return { audioContext, audioOutput, buffers, compressors, delays, destination, distortions, filters, gains, sources };
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
describe('AudioSystem', () => {
  it('bounds irregular static, reduces it for speech, and keeps bursts below the slider ceiling', () => {
    const quiet = calculateStaticEnvelope(.12, 0, 1); const voiced = calculateStaticEnvelope(.12, 1, 1); const burst = calculateStaticEnvelope(.12, 0, 1, true);
    expect(quiet).toBeGreaterThan(voiced); expect(burst).toBeLessThanOrEqual(.12); expect(calculateStaticEnvelope(.12, 0, 0)).toBeGreaterThanOrEqual(0); expect(STATIC_BURST_MIN_INTERVAL_MS).toBe(1400);
  });
  it('routes dialogue through restrained speech filters and headroom gain', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);
    player.enqueue('first');
    expect(mocks.distortions).toHaveLength(1);
    expect(mocks.distortions[0].curve).toBeNull();
    expect(mocks.filters).toMatchObject([
      { type: 'highpass', frequency: { value: 250 }, Q: { value: 0.7 } },
      { type: 'lowpass', frequency: { value: 3600 }, Q: { value: 0.7 } },
    ]);
    expect(mocks.gains[1].gain.value).toBe(0.8);
    expect(mocks.compressors[0]).toMatchObject({ threshold: { value: -24 }, knee: { value: 12 }, ratio: { value: 2.5 }, attack: { value: .012 }, release: { value: .18 } });
    expect(mocks.sources[0].connect).toHaveBeenCalledWith(mocks.compressors[0]);
    expect(mocks.compressors[0].connect).toHaveBeenCalledWith(mocks.distortions[0]);
    expect(mocks.distortions[0].connect).toHaveBeenCalledWith(mocks.filters[0]);
    expect(mocks.filters[0].connect).toHaveBeenCalledWith(mocks.filters[1]);
    expect(mocks.filters[1].connect).toHaveBeenCalledWith(mocks.gains[1]);
    expect(mocks.gains[1].connect).toHaveBeenCalledWith(mocks.gains[0]);
    expect(mocks.gains[0].connect).toHaveBeenCalledWith(mocks.destination);
  });
  it('places short procedural transients outside speech and waits for release before completion', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]])); const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers); const complete = vi.fn();
    player.addEventListener('playback:complete', complete); player.enqueue('first');
    expect(mocks.sources[0].start).toHaveBeenCalledWith(TRANSMISSION_START_DELAY_SECONDS);
    expect(mocks.sources[1].start).toHaveBeenCalledWith();
    mocks.sources[0].onended?.(); expect(mocks.sources[2].start).toHaveBeenCalledWith(); expect(complete).not.toHaveBeenCalled();
    mocks.sources[2].onended?.(); expect(complete).toHaveBeenCalledOnce(); expect(TRANSMISSION_RELEASE_TRANSIENT_SECONDS).toBe(.04);
  });
  it('only creates a waveshaper when an explicit profile enables distortion', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers, {
      ...DEFAULT_RADIO_VOICE_PROFILE,
      distortionAmount: 0.25,
    });
    player.enqueue('first');
    expect(mocks.distortions).toHaveLength(1);
    expect(mocks.distortions[0].curve).toBeInstanceOf(Float32Array);
    expect(mocks.sources[0].connect).toHaveBeenCalledWith(mocks.compressors[0]);
    expect(mocks.compressors[0].connect).toHaveBeenCalledWith(mocks.distortions[0]);
    expect(mocks.distortions[0].connect).toHaveBeenCalledWith(mocks.filters[0]);
  });
  it('keeps radio static absent at zero and creates no static buffer', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);
    player.enqueue('first');
    // The procedural opening transient uses a short local buffer; no static route is created at zero.
    expect(mocks.audioContext.createBuffer).toHaveBeenCalledTimes(1);
    expect(mocks.sources).toHaveLength(2);
  });
  it('mixes live-updated filtered static in parallel for active narrative and sample routes', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);
    player.enqueue('first'); expect(player.playPreview('first')).toBe(true);
    player.setRadioVoiceProfile({ ...DEFAULT_RADIO_VOICE_PROFILE, staticGain: 0.12 });
    expect(mocks.audioContext.createBuffer).toHaveBeenCalledTimes(3);
    expect(mocks.sources).toHaveLength(6);
    expect(mocks.gains.slice(-2).every((gain) => gain.gain.value > 0 && gain.gain.value <= 0.12)).toBe(true);
    expect(mocks.filters.slice(-2).every((filter) => filter.type === 'bandpass')).toBe(true);
  });
  it('stops parallel static on cancellation and narrative completion', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers, { ...DEFAULT_RADIO_VOICE_PROFILE, staticGain: 0.12 });
    player.enqueue('first'); const staticSource = mocks.sources[2];
    mocks.sources[0].onended?.(); expect(staticSource.stop).toHaveBeenCalledOnce();
    mocks.sources[3].onended?.();
    player.enqueue('first'); const cancelledStatic = mocks.sources[6]; player.cancel();
    expect(cancelledStatic.stop).toHaveBeenCalledOnce();
  });
  it('cancels a pending PTT release without emitting a completion event', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]])); const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers); const completed = vi.fn();
    player.addEventListener('playback:complete', completed); player.enqueue('first'); mocks.sources[0].onended?.();
    const release = mocks.sources[2]; player.cancel(); expect(release.stop).toHaveBeenCalledOnce(); release.onended?.(); expect(completed).not.toHaveBeenCalled();
  });
  it('cancels every static timer and route when the static slider reaches zero', () => {
    vi.useFakeTimers(); const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers, { ...DEFAULT_RADIO_VOICE_PROFILE, staticGain: .12 });
    player.enqueue('first'); player.setRadioVoiceProfile({ ...DEFAULT_RADIO_VOICE_PROFILE, staticGain: 0 });
    expect((player as unknown as { staticRoutes: Map<unknown, unknown> }).staticRoutes.size).toBe(0);
    expect(mocks.sources[2].stop).toHaveBeenCalledOnce(); vi.advanceTimersByTime(STATIC_BURST_MIN_INTERVAL_MS * 2);
    vi.useRealTimers();
  });
  it('continues the FIFO queue and emits completion for each completed item', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer], ['second', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);
    const onComplete = vi.fn(); player.addEventListener('playback:complete', onComplete);
    player.enqueue('first'); player.enqueue('second'); mocks.sources[0].onended?.();
    // Completion waits for the post-speech PTT release before the next narration begins.
    expect(onComplete).not.toHaveBeenCalled(); expect(mocks.sources[2].start).toHaveBeenCalledOnce();
    mocks.sources[2].onended?.(); expect(onComplete).toHaveBeenCalledTimes(1); expect(mocks.sources[3].start).toHaveBeenCalledOnce();
    mocks.sources[3].onended?.(); mocks.sources[5].onended?.(); expect(onComplete).toHaveBeenCalledTimes(2);
  });
  it('completes a missing buffer immediately so playback cannot stall', () => {
    const mocks = createAudioMocks(); const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers); const onComplete = vi.fn();
    player.addEventListener('playback:complete', onComplete); expect(player.enqueue('missing')).toBe(true);
    expect(onComplete).toHaveBeenCalledOnce(); expect(mocks.audioContext.createBufferSource).not.toHaveBeenCalled(); expect((player as unknown as { queue: string[] }).queue).toEqual([]);
  });
  it('rejects every additional transmission when its two slots are occupied', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]])); const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers); const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(player.enqueue('first')).toBe(true); expect(player.enqueue('second')).toBe(true); expect(player.enqueue('third')).toBe(false);
    expect((player as unknown as { queue: string[] }).queue).toEqual(['first', 'second']); expect(warn).toHaveBeenCalledWith(expect.stringContaining('third'));
  });
  it('updates active processing and cancels an isolated preview without completing narrative playback', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);
    const completed = vi.fn(); player.addEventListener('playback:complete', completed);
    player.enqueue('first'); expect(player.playPreview('first')).toBe(true);
    player.setRadioVoiceProfile({ ...DEFAULT_RADIO_VOICE_PROFILE, lowPassFrequencyHz: 800, distortionAmount: 2, echoDelaySeconds: .03, echoFeedback: 0, echoMix: .18 });
    expect(mocks.filters.map((filter) => filter.frequency.value)).toContain(800);
    expect(mocks.distortions[0].curve).toBeInstanceOf(Float32Array);
    expect(mocks.delays[0].delayTime.value).toBe(.03);
    player.cancel();
    expect(mocks.sources[2].stop).toHaveBeenCalledOnce();
    expect(completed).not.toHaveBeenCalled();
  });
});
describe('preloadTransmissions', () => {
  it('decodes every fetched clip and keys the result by transmission id', async () => {
    const encodedAudio = new ArrayBuffer(8); const decodedAudio = {} as AudioBuffer; const decodeAudioData = vi.fn().mockResolvedValue(decodedAudio);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(encodedAudio, { status: 200 })));
    const buffers = await preloadTransmissions({ opening: { file: 'opening.mp3', durationMs: 1000 } }, { decodeAudioData } as unknown as AudioContext);
    expect(fetch).toHaveBeenCalledWith('/audio/opening.mp3'); expect(decodeAudioData).toHaveBeenCalledWith(encodedAudio); expect(buffers).toEqual(new Map([['opening', decodedAudio]]));
  });
  it('logs and omits only clips whose fetch or decode fails', async () => {
    const manifest: TransmissionManifest = { fetchFailure: { file: 'fetch-failure.mp3', durationMs: 1 }, decodeFailure: { file: 'decode-failure.mp3', durationMs: 1 }, valid: { file: '/audio/valid.mp3', durationMs: 1 } };
    const validBuffer = {} as AudioBuffer; const fetchMock = vi.fn().mockRejectedValueOnce(new Error('network unavailable')).mockResolvedValueOnce(new Response(new ArrayBuffer(1), { status: 200 })).mockResolvedValueOnce(new Response(new ArrayBuffer(1), { status: 200 }));
    const decodeAudioData = vi.fn().mockRejectedValueOnce(new Error('invalid audio')).mockResolvedValueOnce(validBuffer); const error = vi.spyOn(console, 'error').mockImplementation(() => undefined); vi.stubGlobal('fetch', fetchMock);
    const buffers = await preloadTransmissions(manifest, { decodeAudioData } as unknown as AudioContext);
    expect(buffers).toEqual(new Map([['valid', validBuffer]])); expect(error).toHaveBeenCalledTimes(2); expect(error).toHaveBeenCalledWith(expect.stringContaining('fetchFailure'), expect.any(Error)); expect(error).toHaveBeenCalledWith(expect.stringContaining('decodeFailure'), expect.any(Error));
  });
});
