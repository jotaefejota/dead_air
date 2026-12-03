import { describe, expect, it, vi } from 'vitest'
import { SpeechRecognizer } from './SpeechRecognizer'

describe('SpeechRecognizer', () => {
  it('reports unavailable when the browser API is absent', async () => {
    const recognizer = new SpeechRecognizer()
    const handler = vi.fn()
    recognizer.onEvent(handler)
    expect(handler).toHaveBeenCalledWith({ type: 'unavailable' })
  })

  it('starts a fresh recognition session and forwards results and denied access', () => {
    const start = vi.fn(); const stop = vi.fn()
    type ResultEvent = { results: [[{ transcript: string }]] }; type ErrorEvent = { error: string }
    class FakeRecognition { lang = ''; interimResults = true; continuous = true; onresult: ((event: ResultEvent) => void) | null = null; onstart: (() => void) | null = null; onend: (() => void) | null = null; onerror: ((event: ErrorEvent) => void) | null = null; start = start; stop = stop }
    const speechWindow = window as Window & { SpeechRecognition?: typeof FakeRecognition }; speechWindow.SpeechRecognition = FakeRecognition
    const recognizer = new SpeechRecognizer('es-ES'); const handler = vi.fn(); recognizer.onEvent(handler)
    recognizer.start()
    const instance = start.mock.instances[0] as FakeRecognition
    expect(instance.lang).toBe('es-ES'); expect(instance.interimResults).toBe(false); expect(instance.continuous).toBe(false); expect(start).toHaveBeenCalledOnce()
    instance.onstart?.(); instance.onresult?.({ results: [[{ transcript: 'copy' }]] }); instance.onerror?.({ error: 'network' }); instance.onerror?.({ error: 'no-speech' }); instance.onerror?.({ error: 'not-allowed' }); instance.onend?.(); recognizer.stop()
    expect(handler).toHaveBeenCalledWith({ type: 'status', status: 'started' }); expect(handler).toHaveBeenCalledWith({ type: 'transcript', text: 'copy' }); expect(handler).toHaveBeenCalledWith({ type: 'error', error: 'network' }); expect(handler).toHaveBeenCalledWith({ type: 'error', error: 'no-speech' }); expect(handler).toHaveBeenCalledWith({ type: 'permission-denied' }); expect(handler).toHaveBeenCalledWith({ type: 'status', status: 'ended' }); expect(stop).toHaveBeenCalledOnce()
    delete speechWindow.SpeechRecognition
  })
})
