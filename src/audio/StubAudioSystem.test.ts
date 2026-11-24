import { afterEach, describe, expect, it, vi } from 'vitest';
import { StubAudioSystem } from './StubAudioSystem';

afterEach(() => {
  vi.useRealTimers();
});

describe('StubAudioSystem', () => {
  it('accepts every transmission without imposing a queue limit', () => {
    const player = new StubAudioSystem();

    expect(player.enqueue('first')).toBe(true);
    expect(player.enqueue('second')).toBe(true);
    expect(player.enqueue('third')).toBe(true);
  });

  it('dispatches one completion event per accepted transmission after a zero-delay timer tick', () => {
    vi.useFakeTimers();
    const player = new StubAudioSystem();
    const onComplete = vi.fn();
    player.addEventListener('playback:complete', onComplete);

    player.enqueue('first');
    player.enqueue('second');

    expect(onComplete).not.toHaveBeenCalled();

    vi.runAllTimers();

    expect(onComplete).toHaveBeenCalledTimes(2);
  });
});
