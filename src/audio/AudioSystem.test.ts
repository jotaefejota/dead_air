import { afterEach, describe, expect, it, vi } from 'vitest'
import { AudioSystem, preloadTransmissions, type AudioOutput, type TransmissionManifest } from './AudioSystem'

type MockSource = {
  buffer: AudioBuffer | null;
  connect: ReturnType<typeof vi.fn>;
  onended: (() => void) | null;
  start: ReturnType<typeof vi.fn>;
};

type MockWaveShaper = {
  connect: ReturnType<typeof vi.fn>;
  curve: Float32Array<ArrayBuffer> | null;
};

type MockFilter = {
  Q: { value: number };
  connect: ReturnType<typeof vi.fn>;
  frequency: { value: number };
  type: BiquadFilterType;
};

function createAudioMocks(buffers: ReadonlyMap<string, AudioBuffer> = new Map()) {
  const sources: MockSource[] = [];
  const distortions: MockWaveShaper[] = [];
  const filters: MockFilter[] = [];
  const destination = {} as AudioDestinationNode;
  const audioContext = {
    createBufferSource: vi.fn(() => {
      const source: MockSource = {
        buffer: null,
        connect: vi.fn(),
        onended: null,
        start: vi.fn(),
      };
      sources.push(source);
      return source;
    }),
    createWaveShaper: vi.fn(() => {
      const distortion: MockWaveShaper = { connect: vi.fn(), curve: null };
      distortions.push(distortion);
      return distortion;
    }),
    createBiquadFilter: vi.fn(() => {
      const filter: MockFilter = {
        Q: { value: 0 },
        connect: vi.fn(),
        frequency: { value: 0 },
        type: 'lowpass',
      };
      filters.push(filter);
      return filter;
    }),
  } as unknown as AudioContext;
  const audioOutput: AudioOutput = { getDestination: vi.fn(() => destination) };

  return {
    audioContext,
    audioOutput,
    buffers,
    destination,
    distortions,
    filters,
    sources,
  };
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('AudioSystem', () => {
  it('plays with a fresh source and the configured radio effects chain', () => {
    const firstBuffer = {} as AudioBuffer;
    const secondBuffer = {} as AudioBuffer;
    const mocks = createAudioMocks(new Map([
      ['first', firstBuffer],
      ['second', secondBuffer],
    ]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);

    expect(player.enqueue('first')).toBe(true);
    mocks.sources[0].onended?.();
    expect(player.enqueue('second')).toBe(true);

    expect(mocks.sources).toHaveLength(2);
    expect(mocks.sources[0]).not.toBe(mocks.sources[1]);
    expect(mocks.sources[0].buffer).toBe(firstBuffer);
    expect(mocks.sources[1].buffer).toBe(secondBuffer);
    expect(mocks.sources[0].connect).toHaveBeenCalledWith(mocks.distortions[0]);
    expect(mocks.distortions[0].connect).toHaveBeenCalledWith(mocks.filters[0]);
    expect(mocks.filters[0].connect).toHaveBeenCalledWith(mocks.destination);
    expect(mocks.distortions[0].curve).toBeInstanceOf(Float32Array);
    expect(mocks.filters[0]).toMatchObject({
      type: 'bandpass',
      frequency: { value: 1500 },
      Q: { value: 1.5 },
    });
  });

  it('accepts configurable radio-effect values while retaining default values', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers, {
      filterFrequencyHz: 900,
      filterQ: 2.25,
      distortionAmount: 12,
    });
    player.enqueue('first');
    expect(mocks.filters[0]).toMatchObject({ frequency: { value: 900 }, Q: { value: 2.25 } });
    expect(mocks.distortions[0].curve).not.toEqual(null);
  });
  it('continues the FIFO queue and emits completion for each completed item', () => {
    const mocks = createAudioMocks(new Map([
      ['first', {} as AudioBuffer],
      ['second', {} as AudioBuffer],
    ]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);
    const onComplete = vi.fn();
    player.addEventListener('playback:complete', onComplete);

    player.enqueue('first');
    player.enqueue('second');
    mocks.sources[0].onended?.();

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(mocks.sources).toHaveLength(2);
    expect(mocks.sources[1].start).toHaveBeenCalledOnce();

    mocks.sources[1].onended?.();
    expect(onComplete).toHaveBeenCalledTimes(2);
  });

  it('completes a missing buffer immediately so playback cannot stall', () => {
    const mocks = createAudioMocks();
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);
    const onComplete = vi.fn();
    player.addEventListener('playback:complete', onComplete);

    expect(player.enqueue('missing')).toBe(true);

    expect(onComplete).toHaveBeenCalledOnce();
    expect(mocks.audioContext.createBufferSource).not.toHaveBeenCalled();
    expect((player as unknown as { queue: string[] }).queue).toEqual([]);
  });

  // Feature: dead-air-web-mvp, Property 9: TransmissionQueue rejects when full
  it('rejects every additional transmission when its two slots are occupied', () => {
    const mocks = createAudioMocks(new Map([['first', {} as AudioBuffer]]));
    const player = new AudioSystem(mocks.audioContext, mocks.audioOutput, mocks.buffers);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(player.enqueue('first')).toBe(true);
    expect(player.enqueue('second')).toBe(true);
    expect(player.enqueue('third')).toBe(false);

    expect((player as unknown as { queue: string[] }).queue).toEqual(['first', 'second']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('third'));
    warn.mockRestore();
  });
});

describe('preloadTransmissions', () => {
  it('decodes every fetched clip and keys the result by transmission id', async () => {
    const encodedAudio = new ArrayBuffer(8)
    const decodedAudio = {} as AudioBuffer
    const decodeAudioData = vi.fn().mockResolvedValue(decodedAudio)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(encodedAudio, { status: 200 })))

    const buffers = await preloadTransmissions({ opening: { file: 'opening.mp3', durationMs: 1000 } }, {
      decodeAudioData,
    } as unknown as AudioContext)

    expect(fetch).toHaveBeenCalledWith('/audio/opening.mp3')
    expect(decodeAudioData).toHaveBeenCalledWith(encodedAudio)
    expect(buffers).toEqual(new Map([['opening', decodedAudio]]))
  })

  it('logs and omits only clips whose fetch or decode fails', async () => {
    const manifest: TransmissionManifest = {
      fetchFailure: { file: 'fetch-failure.mp3', durationMs: 1 },
      decodeFailure: { file: 'decode-failure.mp3', durationMs: 1 },
      valid: { file: '/audio/valid.mp3', durationMs: 1 },
    }
    const validBuffer = {} as AudioBuffer
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce(new Response(new ArrayBuffer(1), { status: 200 }))
      .mockResolvedValueOnce(new Response(new ArrayBuffer(1), { status: 200 }))
    const decodeAudioData = vi.fn()
      .mockRejectedValueOnce(new Error('invalid audio'))
      .mockResolvedValueOnce(validBuffer)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.stubGlobal('fetch', fetchMock)

    const buffers = await preloadTransmissions(manifest, { decodeAudioData } as unknown as AudioContext)

    expect(buffers).toEqual(new Map([['valid', validBuffer]]))
    expect(error).toHaveBeenCalledTimes(2)
    expect(error).toHaveBeenCalledWith(expect.stringContaining('fetchFailure'), expect.any(Error))
    expect(error).toHaveBeenCalledWith(expect.stringContaining('decodeFailure'), expect.any(Error))
  })
})
