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

    act(() => (container?.querySelector('button') as HTMLButtonElement).click())
    expect(container?.textContent).toContain('A wind chime sounds. “Will you answer?”')

    submitResponse('answer')
    submitResponse('send')
    submitResponse('keep the radio on')

    expect(container?.textContent).toContain('Transmission ended')
    expect(container?.textContent).toContain('At sunrise, the static fades, but one small light stays on at Station Nine.')

    act(() => (container?.querySelector('button') as HTMLButtonElement).click())
    expect(container?.textContent).toContain('A wind chime sounds. “Will you answer?”')
  })

  it('activates browser audio from Begin without delaying readable transmissions', () => {
    const resume = vi.fn().mockResolvedValue(undefined)
    class TestAudioContext {
      destination = {} as AudioDestinationNode
      state: AudioContextState = 'suspended'
      resume = resume
    }
    vi.stubGlobal('AudioContext', TestAudioContext)

    renderApp()
    act(() => (container?.querySelector('button') as HTMLButtonElement).click())

    expect(resume).toHaveBeenCalledOnce()
    expect(container?.textContent).toContain('A wind chime sounds. “Will you answer?”')
  })

  it('reaches the quiet-road ending through the alternate choices', () => {
    renderApp()
    act(() => (container?.querySelector('button') as HTMLButtonElement).click())

    submitResponse('listen')
    submitResponse('no')
    submitResponse('goodbye')

    expect(container?.textContent).toContain('Transmission ended')
    expect(container?.textContent).toContain('You switch off the radio and hear one last click from the old road.')
  })
})
