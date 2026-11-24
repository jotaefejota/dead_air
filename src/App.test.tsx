import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

let container: HTMLDivElement | undefined
let root: Root | undefined

function renderApp() {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  act(() => root?.render(<App />))
}

function startInTextMode() {
  act(() => (container?.querySelector('button') as HTMLButtonElement).click())
  act(() => (Array.from(container?.querySelectorAll('button') ?? []).find((button) => button.textContent === 'Continue in text mode') as HTMLButtonElement).click())
}

function submitResponse(response: string) {
  const input = container?.querySelector('input') as HTMLInputElement
  const form = container?.querySelector('form') as HTMLFormElement
  const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set

  act(() => {
    valueSetter?.call(input, response)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
  vi.unstubAllGlobals()
})

describe('App milestone-three flow', () => {
  it('starts a session, progresses through all choices, and replays after the open-channel ending', () => {
    renderApp()
    expect(container?.textContent).toContain('Dead Air')
    expect(container?.querySelector('button')?.textContent).toBe('Begin')

    startInTextMode()
    expect(container?.textContent).toContain('A wind chime sounds. “Will you answer?”')

    submitResponse('answer')
    submitResponse('send')
    submitResponse('keep the radio on')

    expect(container?.textContent).toContain('Transmission ended')
    expect(container?.textContent).toContain('At sunrise, the static fades, but one small light stays on at Station Nine.')

    startInTextMode()
    expect(container?.textContent).toContain('A wind chime sounds. “Will you answer?”')
  })

  it('activates browser audio from Begin without delaying readable transmissions', () => {
    const resume = vi.fn().mockResolvedValue(undefined)
    class TestAudioContext {
      destination = {} as AudioDestinationNode
      state: AudioContextState = 'suspended'
      resume = resume
      decodeAudioData = vi.fn().mockResolvedValue({} as AudioBuffer)
      createBufferSource = () => ({ connect: vi.fn(), start: vi.fn(), onended: null })
      createWaveShaper = () => ({ connect: vi.fn(), curve: null })
      createBiquadFilter = () => ({ connect: vi.fn(), frequency: { value: 0 }, Q: { value: 0 }, type: 'lowpass' })
    }
    vi.stubGlobal('AudioContext', TestAudioContext)
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(new ArrayBuffer(1), { status: 200 }))))

    renderApp()
    startInTextMode()

    expect(resume).toHaveBeenCalledOnce()
    expect(container?.textContent).toContain('A wind chime sounds. “Will you answer?”')
  })

  it('reaches the quiet-road ending through the alternate choices', () => {
    renderApp()
    startInTextMode()

    submitResponse('listen')
    submitResponse('no')
    submitResponse('goodbye')

    expect(container?.textContent).toContain('Transmission ended')
    expect(container?.textContent).toContain('You switch off the radio and hear one last click from the old road.')
  })
  it('renders voice diagnostics only for debugVoice=1 and shows the engine decision', () => {
    window.history.replaceState({}, '', '/?debugVoice=1')
    renderApp()
    startInTextMode()
    expect(container?.querySelector('[data-testid="voice-diagnostics"]')?.textContent).toContain('Current node IDchoice-answer-the-call')
    submitResponse('unmatched words')
    const diagnostics = container?.querySelector('[data-testid="voice-diagnostics"]')?.textContent
    expect(diagnostics).toContain('Classifier resultnull')
    expect(diagnostics).toContain('Selected branchDefaultBranch')
    expect(diagnostics).toContain('Destination node IDlistening-path')
    window.history.replaceState({}, '', '/')
  })
  it('keeps diagnostics absent without the debugVoice query parameter', () => {
    window.history.replaceState({}, '', '/')
    renderApp()
    startInTextMode()
    expect(container?.querySelector('[data-testid="voice-diagnostics"]')).toBeNull()
    window.history.replaceState({}, '', '/')
  })
})

describe('real-audio preload gate', () => {
  it('keeps opening playback and typed submission locked until preload settles', async () => {
    let releaseFetch: ((response: Response) => void) | undefined
    const fetchPromise = new Promise<Response>((resolve) => { releaseFetch = resolve })
    const createBufferSource = vi.fn(() => ({ connect: vi.fn(), start: vi.fn(), onended: null }))
    class DeferredAudioContext {
      destination = {} as AudioDestinationNode
      state: AudioContextState = 'running'
      createBufferSource = createBufferSource
      createWaveShaper = () => ({ connect: vi.fn(), curve: null })
      createBiquadFilter = () => ({ connect: vi.fn(), frequency: { value: 0 }, Q: { value: 0 }, type: 'lowpass' })
      decodeAudioData = vi.fn().mockResolvedValue({} as AudioBuffer)
    }
    vi.stubGlobal('AudioContext', DeferredAudioContext)
    vi.stubGlobal('fetch', vi.fn(() => fetchPromise))
    renderApp()
    startInTextMode()
    expect((container?.querySelector('input') as HTMLInputElement).disabled).toBe(true)
    expect(createBufferSource).not.toHaveBeenCalled()
    await act(async () => { releaseFetch?.(new Response(new ArrayBuffer(1), { status: 200 })) })
    expect(createBufferSource).toHaveBeenCalledOnce()
  })
})
