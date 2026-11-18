import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { StartScreen } from './StartScreen'

describe('StartScreen', () => {
  it('renders Begin and starts the session when clicked', () => {
    const startSession = vi.fn()
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)

    act(() => {
      root.render(<StartScreen startSession={startSession} />)
    })

    const beginButton = container.querySelector('button')
    expect(beginButton?.textContent).toBe('Begin')

    act(() => {
      beginButton?.click()
    })

    expect(startSession).toHaveBeenCalledOnce()

    act(() => {
      root.unmount()
    })
    container.remove()
  })
})
