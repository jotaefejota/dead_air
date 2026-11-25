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
  act(() => (Array.from(container?.querySelectorAll('button') ?? []).find((button) => button.textContent === 'Continuar en modo texto') as HTMLButtonElement).click())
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

describe('Frecuencia 92 application flow', () => {
  it('traverses the inside ending and replays with source dialogue', () => {
    renderApp()
    expect(container?.textContent).toContain('Dead Air')
    expect(container?.querySelector('button')?.textContent).toBe('Empezar')
    startInTextMode()
    expect(container?.textContent).toContain('¿Hugo? ¿Me recibes?')
    submitResponse('escalera')
    submitResponse('futuro')
    submitResponse('escritorio')
    submitResponse('dentro')
    expect(container?.textContent).toContain('Transmisión terminada')
    expect(container?.textContent).toContain('Nos vamos. Mañana volveremos con ayuda.')
    startInTextMode()
    expect(container?.textContent).toContain('¿Hugo? ¿Me recibes?')
  })

  it('activates existing browser audio preload without delaying source dialogue', () => {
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
    expect(container?.textContent).toContain('¿Hugo? ¿Me recibes?')
  })

  it('traverses the garden ending through source-authored defaults', () => {
    renderApp()
    startInTextMode()
    submitResponse('sin respuesta')
    submitResponse('sin respuesta')
    submitResponse('sin respuesta')
    submitResponse('sin respuesta')
    expect(container?.textContent).toContain('Transmisión terminada')
    expect(container?.textContent).toContain('Qué raro. Bueno, mañana enseñamos esto a los vecinos.')
  })

  it('renders voice diagnostics for source default selection', () => {
    window.history.replaceState({}, '', '/?debugVoice=1')
    renderApp()
    startInTextMode()
    expect(container?.querySelector('[data-testid="voice-diagnostics"]')?.textContent).toContain('ID del nodo actualchoice-route')
    submitResponse('unmatched words')
    const diagnostics = container?.querySelector('[data-testid="voice-diagnostics"]')?.textContent
    expect(diagnostics).toContain('Resultado del clasificadornull')
    expect(diagnostics).toContain('Rama seleccionadaDefaultBranch')
    expect(diagnostics).toContain('ID del nodo de destinopath-hallway')
    window.history.replaceState({}, '', '/')
  })

  it('keeps diagnostics absent without the debugVoice query parameter', () => {
    window.history.replaceState({}, '', '/')
    renderApp()
    startInTextMode()
    expect(container?.querySelector('[data-testid="voice-diagnostics"]')).toBeNull()
  })
})

describe('real-audio preload gate', () => {
  it('keeps typed submission locked until existing English asset preload settles', async () => {
    let releaseFetch: (() => void) | undefined
    const fetchPromise = new Promise<void>((resolve) => { releaseFetch = resolve })
    class DeferredAudioContext {
      destination = {} as AudioDestinationNode
      state: AudioContextState = 'running'
      createBufferSource = vi.fn(() => {
        const source: { connect: ReturnType<typeof vi.fn>; start: () => void; onended: (() => void) | null } = {
          connect: vi.fn(),
          start: () => source.onended?.(),
          onended: null,
        }
        return source
      })
      createWaveShaper = () => ({ connect: vi.fn(), curve: null })
      createBiquadFilter = () => ({ connect: vi.fn(), frequency: { value: 0 }, Q: { value: 0 }, type: 'lowpass' })
      decodeAudioData = vi.fn().mockResolvedValue({} as AudioBuffer)
    }
    vi.stubGlobal('AudioContext', DeferredAudioContext)
    vi.stubGlobal('fetch', vi.fn(async () => {
      await fetchPromise
      return new Response(new ArrayBuffer(1), { status: 200 })
    }))
    renderApp()
    startInTextMode()
    expect((container?.querySelector('input') as HTMLInputElement).disabled).toBe(true)
    await act(async () => { releaseFetch?.() })
    expect((container?.querySelector('input') as HTMLInputElement).disabled).toBe(false)
  })
})
