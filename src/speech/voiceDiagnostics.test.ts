import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearVoiceLog, formatVoiceLog, getVoiceLog, logVoice, markVoicePress, resetVoiceDiagnostics, setVoiceContextProbe, setVoiceDiagnosticsEnabled, subscribeVoiceLog } from './voiceDiagnostics'

afterEach(() => resetVoiceDiagnostics())

describe('voice diagnostics log', () => {
  it('records nothing and notifies nobody while disabled (normal play)', () => {
    const listener = vi.fn(); subscribeVoiceLog(listener)
    logVoice('onresult', 'secret'); markVoicePress(); logVoice('recognition.stop()')
    expect(getVoiceLog()).toHaveLength(0); expect(listener).not.toHaveBeenCalled()
  })
  it('records timestamped entries with time since the PTT press and the AudioContext state', () => {
    setVoiceDiagnosticsEnabled(true); setVoiceContextProbe(() => 'interrupted')
    markVoicePress(); logVoice('PTT released', 'x')
    const entry = getVoiceLog().at(-1)!
    expect(entry.label).toBe('PTT released'); expect(entry.context).toBe('interrupted')
    expect(entry.sincePress).toBeGreaterThanOrEqual(0); expect(entry.at).toBeGreaterThan(0)
    expect(formatVoiceLog([entry])).toMatch(/^\d+\.\d{3}s Δ\d+\.\d{3} \[interrupted\] PTT released — x$/)
  })
  it('logs the environment once when enabled and survives a throwing context probe', () => {
    setVoiceDiagnosticsEnabled(true); setVoiceDiagnosticsEnabled(true)
    expect(getVoiceLog().filter(({ label }) => label === 'diagnostics enabled')).toHaveLength(1)
    setVoiceContextProbe(() => { throw new Error('closed') }); expect(() => logVoice('still works')).not.toThrow()
    expect(getVoiceLog().at(-1)?.context).toBeNull()
  })
  it('keeps a bounded log and can be cleared', () => {
    setVoiceDiagnosticsEnabled(true)
    for (let index = 0; index < 500; index += 1) logVoice('event', String(index))
    expect(getVoiceLog().length).toBeLessThanOrEqual(400); expect(getVoiceLog().at(-1)?.detail).toBe('499')
    clearVoiceLog(); expect(getVoiceLog()).toHaveLength(0)
  })
})
