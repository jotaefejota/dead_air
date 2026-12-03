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
  onstart: Handler = null; onresult: Handler = null; onerror: Handler = null; onend: Handler = null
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
