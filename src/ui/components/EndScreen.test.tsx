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
function renderEndScreen(
  conclusion = 'At sunrise, the static fades, but one small light stays on at Station Nine.',
  onReplay = vi.fn(),
) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  renderedScreens.push({ container, root })
  act(() => {
    root.render(<EndScreen conclusion={conclusion} onReplay={onReplay} />)
  })
  return { container, onReplay, root }
}
describe('EndScreen', () => {
  it('shows the supplied narrative conclusion and a replay action', () => {
    const conclusion = 'You switch off the radio and hear one last click from the old road.'
    const { container } = renderEndScreen(conclusion)
    expect(container.textContent).toContain('Transmisión terminada')
    expect(container.textContent).toContain(conclusion)
    expect(container.querySelector('button')?.textContent).toBe('Jugar de nuevo')
  })
  it('calls onReplay when the player chooses to play again', () => {
    const onReplay = vi.fn()
    const { container } = renderEndScreen(undefined, onReplay)
    act(() => {
      container.querySelector('button')?.click()
    })
    expect(onReplay).toHaveBeenCalledOnce()
  })
})
