import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TextInputFallback } from './TextInputFallback'


let container: HTMLDivElement | undefined
let root: Root | undefined

function renderFallback(props: Partial<ComponentProps<typeof TextInputFallback>> = {}) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)

  const submitResponse = vi.fn()
  act(() => {
    root?.render(
      <TextInputFallback
        isPlaying={false}
        sessionComplete={false}
        submitResponse={submitResponse}
        {...props}
      />,
    )
  })

  return { submitResponse }
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
})

describe('TextInputFallback', () => {
  it('submits the controlled text value and clears the field', () => {
    const { submitResponse } = renderFallback()
    const input = container?.querySelector('input') as HTMLInputElement
    const form = container?.querySelector('form') as HTMLFormElement

    act(() => {
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set
      valueSetter?.call(input, 'check the signal')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))

    expect(submitResponse).toHaveBeenCalledWith('check the signal')
    expect(input.value).toBe('')
  })

  it('clears a recovery message when the text field receives focus', () => {
    const onActivate = vi.fn()
    renderFallback({ onActivate })
    act(() => (container?.querySelector('input') as HTMLInputElement).dispatchEvent(new Event('focusin', { bubbles: true })))
    expect(onActivate).toHaveBeenCalledOnce()
  })
  it.each([
    ['transmission playback is active', true, false],
    ['the session is complete', false, true],
  ])('disables typed input when %s', (_reason, isPlaying, sessionComplete) => {
    renderFallback({ isPlaying, sessionComplete })

    expect((container?.querySelector('input') as HTMLInputElement).disabled).toBe(true)
    expect((container?.querySelector('button') as HTMLButtonElement).disabled).toBe(true)
  })
})
