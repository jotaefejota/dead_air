import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EndScreen } from './EndScreen'


const renderedScreens: Array<{ container: HTMLDivElement; root: ReturnType<typeof createRoot> }> = []

afterEach(() => {
  for (const { container, root } of renderedScreens.splice(0)) {
    act(() => {
      root.unmount()
    })
    container.remove()
  }
})

function renderEndScreen(onReplay = vi.fn()) {
  const container = document.createElement('div')
  document.body.append(container)

  const root = createRoot(container)
  renderedScreens.push({ container, root })
  act(() => {
    root.render(<EndScreen onReplay={onReplay} />)
  })

  return { container, onReplay, root }
}

describe('EndScreen', () => {
  it('shows closing content and a replay action', () => {
    const { container } = renderEndScreen()

    expect(container.textContent).toContain('Transmission ended')
    expect(container.textContent).toContain('The signal has gone quiet')
    expect(container.querySelector('button')?.textContent).toBe('Play again')
  })

  it('calls onReplay when the player chooses to play again', () => {
    const onReplay = vi.fn()
    const { container } = renderEndScreen(onReplay)

    act(() => {
      container.querySelector('button')?.click()
    })

    expect(onReplay).toHaveBeenCalledOnce()
  })
})
