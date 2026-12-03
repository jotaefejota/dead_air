import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IPTTSource } from '../../hal/types'
import { SpeechRecognizer } from '../../speech/SpeechRecognizer'
import { getVoiceLog, resetVoiceDiagnostics, setVoiceDiagnosticsEnabled } from '../../speech/voiceDiagnostics'
import { usePTT } from './usePTT'

class Source extends EventTarget implements IPTTSource { press() { this.dispatchEvent(new Event('ptt:pressed')) } release() { this.dispatchEvent(new Event('ptt:released')) } }
type Handler = ((event?: unknown) => void) | null
class FakeRecognition {
  static instances: FakeRecognition[] = []; static startError: Error | null = null
  lang = ''; interimResults = true; continuous = true
  onstart: Handler = null; onaudiostart: Handler = null; onresult: Handler = null; onerror: Handler = null; onend: Handler = null
  start = vi.fn(() => { if (FakeRecognition.startError) throw FakeRecognition.startError }); stop = vi.fn(); abort = vi.fn()
  constructor() { FakeRecognition.instances.push(this) }
}
const speechWindow = window as Window & { SpeechRecognition?: unknown }
let container: HTMLDivElement | undefined; let root: Root | undefined
function mount(options: { isPlaying?: boolean } = {}) {
  FakeRecognition.instances = []; speechWindow.SpeechRecognition = FakeRecognition
  const source = new Source(); const recognizer = new SpeechRecognizer('en-US'); const onTranscript = vi.fn()
  container = document.createElement('div'); document.body.append(container); root = createRoot(container)
  function Harness() { const ptt = usePTT({ source, recognizer, enabled: true, isPlaying: options.isPlaying ?? false, onTranscript }); return <output>{ptt.pttPhase}|{ptt.inputMode}|{ptt.recoveryMessage ?? ''}</output> }
  act(() => root?.render(<Harness />)); return { source, onTranscript, instance: () => FakeRecognition.instances.at(-1)! }
}
const state = () => container?.textContent ?? ''
const labels = () => getVoiceLog().map(({ label }) => label)
afterEach(() => { act(() => root?.unmount()); container?.remove(); root = undefined; container = undefined; delete speechWindow.SpeechRecognition; FakeRecognition.startError = null; resetVoiceDiagnostics(); vi.useRealTimers() })

describe('usePTT with the real SpeechRecognizer', () => {
  it('measures the 3 s timeout from RELEASE, so a long hold never times out', () => {
    vi.useFakeTimers(); const { source, onTranscript } = mount(); act(() => source.press()); act(() => vi.advanceTimersByTime(20_000))
    expect(state()).toContain('recording'); act(() => source.release()); expect(state()).toContain('processing'); expect(onTranscript).not.toHaveBeenCalled()
  })
  it('submits exactly once whether the result arrives before onend or after it', () => {
    for (const order of ['result-then-end', 'end-then-result'] as const) {
      vi.useFakeTimers(); const { source, onTranscript, instance } = mount(); act(() => source.press()); act(() => source.release())
      const recognition = instance(); expect(recognition.stop).toHaveBeenCalledOnce(); expect(recognition.abort).not.toHaveBeenCalled()
      act(() => { if (order === 'result-then-end') { recognition.onresult?.({ results: [[{ transcript: 'yes' }]] }); recognition.onend?.() } else { recognition.onend?.(); recognition.onresult?.({ results: [[{ transcript: 'yes' }]] }) } })
      expect(onTranscript).toHaveBeenCalledTimes(1); expect(onTranscript).toHaveBeenCalledWith('yes'); expect(state()).toContain('idle'); act(() => root?.unmount()); container?.remove(); vi.useRealTimers()
    }
  })
  it('ignores a transcript that arrives after the timeout and says so in the log', () => {
    vi.useFakeTimers(); setVoiceDiagnosticsEnabled(true); const { source, onTranscript, instance } = mount()
    act(() => source.press()); act(() => source.release()); act(() => vi.advanceTimersByTime(3000))
    expect(state()).toContain('No se ha detectado respuesta'); expect(labels()).toContain('TIMEOUT')
    act(() => vi.advanceTimersByTime(1500)); act(() => instance().onresult?.({ results: [[{ transcript: 'too late' }]] }))
    expect(onTranscript).not.toHaveBeenCalled()
    const ignored = getVoiceLog().find(({ label }) => label === 'transcript IGNORED'); expect(ignored?.detail).toMatch(/AFTER the 3 s timeout/); expect(ignored?.detail).toContain('"too late"')
  })
  it('falls back to typed input immediately when recognition.start() throws synchronously', () => {
    FakeRecognition.startError = new DOMException('already started', 'InvalidStateError'); const { source, onTranscript } = mount()
    act(() => source.press()); expect(state()).toBe('idle|text|'); expect(onTranscript).not.toHaveBeenCalled()
  })
  it('falls back to typed input when recognition reports an error, with no delay', () => {
    const { source, instance } = mount(); act(() => source.press()); act(() => instance().onerror?.({ error: 'service-not-allowed' })); expect(state()).toBe('idle|text|')
  })
  it('logs the PTT, stop and submission sequence in order', () => {
    vi.useFakeTimers(); setVoiceDiagnosticsEnabled(true); const { source, instance } = mount()
    act(() => source.press()); act(() => source.release()); act(() => instance().onresult?.({ results: [[{ transcript: 'hello' }]] }))
    const sequence = labels().filter((label) => ['PTT pressed', 'recognition.start()', 'PTT released', 'recognition.stop()', 'onresult', 'transcript submitted to narrative engine'].includes(label))
    expect(sequence).toEqual(['PTT pressed', 'recognition.start()', 'PTT released', 'recognition.stop()', 'onresult', 'transcript submitted to narrative engine'])
  })
  it('does not start recognition while narration plays, and logs why', () => {
    setVoiceDiagnosticsEnabled(true); const { source } = mount({ isPlaying: true }); act(() => source.press())
    expect(FakeRecognition.instances).toHaveLength(0); expect(getVoiceLog().find(({ label }) => label === 'PTT pressed (ignored)')?.detail).toContain('playing=true')
  })
})

describe('usePTT retry behaviour (iOS Safari log, build ab0e836)', () => {
  const recovery = 'No se ha detectado respuesta'
  it('replays the logged first press: onend with no result frees PTT in ~0.4 s, not after the 3 s timeout', () => {
    vi.useFakeTimers(); const { source, instance } = mount(); const first = () => instance()
    act(() => source.press()); act(() => source.release())          // permission prompt swallowed the hold: start(), stop()
    act(() => first().onend?.())                                    // onend, no onstart, no result
    expect(state()).toContain('processing'); act(() => vi.advanceTimersByTime(300)); expect(state()).toContain('processing')
    act(() => vi.advanceTimersByTime(150)); expect(state()).toContain('idle|ptt|'); expect(state()).toContain(recovery)
    act(() => source.press()); expect(FakeRecognition.instances).toHaveLength(2)   // previously ignored with alreadyActive=true
  })
  it('replays the logged second press: an "aborted / No speech detected" error keeps voice enabled', () => {
    vi.useFakeTimers(); setVoiceDiagnosticsEnabled(true); const { source, instance } = mount()
    act(() => source.press()); const session = instance(); act(() => { session.onstart?.(); session.onaudiostart?.() })
    act(() => source.release()); act(() => { session.onerror?.({ error: 'aborted', message: 'No speech detected' }); session.onend?.() })
    expect(state()).toBe(`idle|ptt|${recovery}. Inténtalo de nuevo o cambia al modo texto.`)   // typed fallback opens, PTT is not disabled
    expect(getVoiceLog().some(({ label }) => label === 'no response; PTT stays enabled for a retry')).toBe(true)
    act(() => source.press()); expect(FakeRecognition.instances).toHaveLength(2); expect(state()).toContain('recording')
    expect(getVoiceLog().filter(({ label }) => label === 'PTT pressed (ignored)')).toHaveLength(0)
  })
  it.each(['no-speech', 'aborted'])('keeps PTT usable after a "%s" error', (error) => {
    const { source, instance } = mount(); act(() => source.press()); act(() => instance().onerror?.({ error }))
    expect(state()).toContain('idle|ptt|'); for (let attempt = 2; attempt <= 4; attempt += 1) { act(() => { source.press(); source.release(); instance().onerror?.({ error }) }); expect(FakeRecognition.instances).toHaveLength(attempt) }
  })
  it('ends an attempt cleanly if "no speech" fires while the button is still held', () => {
    const { source, instance } = mount(); act(() => source.press()); act(() => instance().onerror?.({ error: 'no-speech' }))
    expect(state()).toContain('idle|ptt|'); act(() => source.release()); expect(state()).toContain('idle|ptt|'); expect(instance().stop).not.toHaveBeenCalled()
  })
  it('still accepts a result delivered just after onend (within the grace period) and only submits once', () => {
    vi.useFakeTimers(); const { source, onTranscript, instance } = mount(); act(() => source.press()); act(() => source.release())
    act(() => instance().onend?.()); act(() => vi.advanceTimersByTime(250)); act(() => instance().onresult?.({ results: [[{ transcript: 'late but fine' }]] }))
    act(() => vi.advanceTimersByTime(5000)); expect(onTranscript).toHaveBeenCalledTimes(1); expect(onTranscript).toHaveBeenCalledWith('late but fine')
  })
  it('keeps the 3 s timeout as a backstop when the browser never fires onend', () => {
    vi.useFakeTimers(); setVoiceDiagnosticsEnabled(true); const { source } = mount(); act(() => source.press()); act(() => source.release())
    act(() => vi.advanceTimersByTime(2900)); expect(state()).toContain('processing'); act(() => vi.advanceTimersByTime(200))
    expect(state()).toContain(recovery); expect(getVoiceLog().some(({ label }) => label === 'TIMEOUT')).toBe(true)
  })
  it('still switches to typed-only mode for hard failures', () => {
    for (const error of ['service-not-allowed', 'audio-capture', 'network']) {
      const { source, instance } = mount(); act(() => source.press()); act(() => instance().onerror?.({ error })); expect(state()).toBe('idle|text|'); act(() => root?.unmount()); container?.remove()
    }
  })
})
