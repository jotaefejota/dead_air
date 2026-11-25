import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RadioTuningPanel } from './RadioTuningPanel'

let root: Root | undefined; let container: HTMLDivElement | undefined
function render() { container = document.createElement('div'); document.body.append(container); root = createRoot(container); }
afterEach(() => { act(() => root?.unmount()); container?.remove() })
describe('RadioTuningPanel', () => {
  it('shows bounded numeric values and reports only the changed tuning value', () => {
    const onChange = vi.fn(); render(); act(() => root?.render(<RadioTuningPanel values={{ muffle: 0, distortion: 0, shortEcho: 0, radioStatic: 0 }} onChange={onChange} onReset={vi.fn()} onSample={vi.fn()} disabled={false} />))
    const echo = container?.querySelector('[aria-label="Short Echo"]') as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    act(() => { setter?.call(echo, '30'); echo.dispatchEvent(new Event('input', { bubbles: true })) })
    expect(container?.textContent).toContain('Short Echo 0')
    expect(onChange).toHaveBeenCalledWith({ muffle: 0, distortion: 0, shortEcho: 30, radioStatic: 0 })
  })
})
