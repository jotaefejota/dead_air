import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IPTTSource } from '../../hal/types'
import type { ISpeechRecognizer, SpeechRecognizerEvent } from '../../speech/SpeechRecognizer'
import { usePTT } from './usePTT'

class TestPTTSource extends EventTarget implements IPTTSource {
  press() { this.dispatchEvent(new Event('ptt:pressed')) }
  release() { this.dispatchEvent(new Event('ptt:released')) }
}

class TestRecognizer implements ISpeechRecognizer {
  readonly start = vi.fn()
  readonly stop = vi.fn()
  private handler: ((event: SpeechRecognizerEvent) => void) | null = null
  onEvent(handler: (event: SpeechRecognizerEvent) => void) { this.handler = handler }
  emit(event: SpeechRecognizerEvent) { this.handler?.(event) }
}

let container: HTMLDivElement | undefined
let root: Root | undefined

function renderPTT(source: TestPTTSource, recognizer: TestRecognizer, onTranscript = vi.fn()) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  function Harness() {
    const ptt = usePTT({ source, recognizer, enabled: true, isPlaying: false, onTranscript })
    return <output>{ptt.pttPhase}|{ptt.recoveryMessage ?? ''}</output>
  }
  act(() => root?.render(<Harness />))
  return onTranscript
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
  vi.useRealTimers()
})

describe('usePTT', () => {
  it('returns to idle with a recovery message after three seconds without a transcript', () => {
    vi.useFakeTimers()
    const source = new TestPTTSource()
    const recognizer = new TestRecognizer()
    const onTranscript = renderPTT(source, recognizer)

    act(() => source.press())
    expect(recognizer.start).toHaveBeenCalledOnce()
    expect(container?.textContent).toBe('recording|')

    act(() => source.release())
    expect(recognizer.stop).toHaveBeenCalledOnce()
    expect(container?.textContent).toBe('processing|')

    act(() => vi.advanceTimersByTime(3000))
    expect(onTranscript).not.toHaveBeenCalled()
    expect(container?.textContent).toBe('idle|No response detected — try again or switch to text')
  })
})
