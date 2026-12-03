import { afterEach, describe, expect, it, vi } from 'vitest'
import { SpeechRecognizer, type SpeechRecognizerEvent } from './SpeechRecognizer'
import { getVoiceLog, resetVoiceDiagnostics, setVoiceDiagnosticsEnabled } from './voiceDiagnostics'

type Handler = ((event?: unknown) => void) | null
class FakeRecognition {
  static instances: FakeRecognition[] = []
  static startError: Error | null = null
  lang = ''; interimResults = true; continuous = true
  onstart: Handler = null; onaudiostart: Handler = null; onspeechstart: Handler = null; onspeechend: Handler = null; onaudioend: Handler = null
  onresult: Handler = null; onerror: Handler = null; onend: Handler = null; onnomatch: Handler = null; onsoundstart: Handler = null; onsoundend: Handler = null
  start = vi.fn(() => { if (FakeRecognition.startError) throw FakeRecognition.startError })
  stop = vi.fn(); abort = vi.fn()
  constructor() { FakeRecognition.instances.push(this) }
}
const speechWindow = window as Window & { SpeechRecognition?: unknown }
function setup() {
  FakeRecognition.instances = []; FakeRecognition.startError = null; speechWindow.SpeechRecognition = FakeRecognition
  const recognizer = new SpeechRecognizer('en-US'); const events: SpeechRecognizerEvent[] = []
  recognizer.onEvent((event) => events.push(event)); return { recognizer, events }
}
const labels = () => getVoiceLog().map(({ label }) => label)
afterEach(() => { delete speechWindow.SpeechRecognition; resetVoiceDiagnostics() })

describe('SpeechRecognizer lifecycle (iOS Safari investigation)', () => {
  it('releases with stop(), never abort(), so the final result can still arrive', () => {
    const { recognizer } = setup(); recognizer.start(); recognizer.stop()
    const instance = FakeRecognition.instances[0]; expect(instance.stop).toHaveBeenCalledOnce(); expect(instance.abort).not.toHaveBeenCalled()
  })
  it('keeps its listeners after stop(): a result arriving before or after onend is still delivered', () => {
    const { recognizer, events } = setup(); recognizer.start(); recognizer.stop(); const instance = FakeRecognition.instances[0]
    instance.onresult?.({ results: [[{ transcript: 'before end' }]] }); instance.onend?.()
    expect(events).toContainEqual({ type: 'transcript', text: 'before end' })
    const second = setup(); second.recognizer.start(); second.recognizer.stop(); const late = FakeRecognition.instances[0]
    late.onend?.(); late.onresult?.({ results: [[{ transcript: 'after end' }]] })
    expect(second.events).toContainEqual({ type: 'transcript', text: 'after end' })
  })
  it('turns a synchronous start() failure into an error event instead of hanging in "recording"', () => {
    const { recognizer, events } = setup(); FakeRecognition.startError = new DOMException('already started', 'InvalidStateError')
    expect(() => recognizer.start()).not.toThrow()
    expect(events).toEqual([{ type: 'error', error: 'InvalidStateError: already started' }])
  })
  it('does not throw if stop() itself throws', () => {
    const { recognizer } = setup(); recognizer.start(); FakeRecognition.instances[0].stop.mockImplementation(() => { throw new Error('not started') })
    expect(() => recognizer.stop()).not.toThrow()
  })
  it('drops events from a superseded recognition session', () => {
    const { recognizer, events } = setup(); recognizer.start(); const first = FakeRecognition.instances[0]; recognizer.start()
    first.onresult?.({ results: [[{ transcript: 'stale' }]] }); expect(events).toHaveLength(0)
  })
  it('logs the full timestamped lifecycle when diagnostics are enabled', () => {
    setVoiceDiagnosticsEnabled(true); const { recognizer } = setup(); recognizer.start(); const instance = FakeRecognition.instances[0]
    instance.onstart?.(); instance.onaudiostart?.(); instance.onspeechstart?.(); recognizer.stop()
    instance.onresult?.({ results: { length: 1, 0: Object.assign([{ transcript: 'yes', confidence: 0.9 }], { isFinal: true }) } })
    instance.onspeechend?.(); instance.onaudioend?.(); instance.onerror?.({ error: 'no-speech' }); instance.onend?.()
    expect(labels()).toEqual(expect.arrayContaining(['recognition.start()', 'onstart', 'onaudiostart', 'onspeechstart', 'recognition.stop()', 'onresult', 'onspeechend', 'onaudioend', 'onerror', 'onend']))
    const result = getVoiceLog().find(({ label }) => label === 'onresult')!; expect(result.detail).toContain('FINAL'); expect(result.detail).toContain('"yes"')
  })
  it('flags an end without any result, and a hung session via the watchdog', () => {
    vi.useFakeTimers(); setVoiceDiagnosticsEnabled(true); const { recognizer } = setup(); recognizer.start(); const instance = FakeRecognition.instances[0]
    instance.onstart?.(); recognizer.stop(); vi.advanceTimersByTime(3100)
    expect(getVoiceLog().some(({ detail }) => detail.includes('no onaudiostart'))).toBe(true)
    expect(getVoiceLog().some(({ detail }) => detail.includes('no onend') && detail.includes('hung'))).toBe(true)
    instance.onend?.(); expect(getVoiceLog().at(-1)?.detail).toContain('ended WITHOUT any result'); vi.useRealTimers()
  })
  it('records nothing in normal play', () => { const { recognizer } = setup(); recognizer.start(); recognizer.stop(); FakeRecognition.instances[0].onresult?.({ results: [[{ transcript: 'x' }]] }); expect(getVoiceLog()).toHaveLength(0) })
})
