import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

const disconnects = vi.hoisted(() => [] as Array<{ cancel: ReturnType<typeof vi.fn>; complete: () => void }>)
vi.mock('./audio/radioDisconnect', () => ({
  playRadioDisconnect: vi.fn(() => {
    let complete = () => {}
    const completion = new Promise<void>((resolve) => { complete = resolve })
    const playback = { cancel: vi.fn(complete), complete }
    disconnects.push(playback)
    return { completion, cancel: playback.cancel }
  }),
}))

import App from './App'

let container: HTMLDivElement | undefined
let root: Root | undefined
function renderApp() { container = document.createElement('div'); document.body.append(container); root = createRoot(container); act(() => root?.render(<App />)) }
async function powerOn() { await act(async () => { (container?.querySelector('[aria-label="Encender radio"]') as HTMLButtonElement).click(); await vi.advanceTimersByTimeAsync(500); await vi.runOnlyPendingTimersAsync() }) }
function submitResponse(response: string) {
  const input = container?.querySelector('input') as HTMLInputElement; const form = container?.querySelector('form') as HTMLFormElement
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => { setter?.call(input, response); input.dispatchEvent(new Event('input', { bubbles: true })); form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
}
afterEach(() => { act(() => root?.unmount()); container?.remove(); root = undefined; container = undefined; disconnects.splice(0); vi.useRealTimers(); window.history.replaceState({}, '', '/'); vi.unstubAllGlobals() })
async function reachInsideEnding() {
  for (const response of ['escalera', 'futuro', 'escritorio']) {
    submitResponse(response)
    await act(async () => { await vi.runAllTimersAsync() })
    expect(container?.querySelector('main')?.getAttribute('data-device-state')).toBe('playing')
  }
  submitResponse('dentro')
  await act(async () => { await vi.runAllTimersAsync() })
}

describe('physical radio application flow', () => {
  it('starts OFF with disabled controls and powers through the boot delay', async () => {
    vi.useFakeTimers(); window.history.replaceState({}, '', '/?e2e=1&locale=es-ES'); renderApp()
    expect(container?.querySelector('[aria-label="Encender radio"]')).not.toBeNull()
    expect((container?.querySelector('input') as HTMLInputElement).disabled).toBe(true)
    await powerOn()
    expect(container?.querySelector('main')?.getAttribute('data-device-state')).toBe('playing')
    expect(container?.textContent).toContain('¿Hugo? ¿Me recibes?')
  })
  it('manual POWER off invalidates boot callbacks and starts a fresh session', async () => {
    vi.useFakeTimers(); window.history.replaceState({}, '', '/?e2e=1&locale=es-ES'); renderApp()
    act(() => (container?.querySelector('[aria-label="Encender radio"]') as HTMLButtonElement).click())
    act(() => (container?.querySelector('[aria-label="Apagar radio"]') as HTMLButtonElement).click())
    await act(async () => { await vi.advanceTimersByTimeAsync(500) })
    expect(container?.querySelector('main')?.getAttribute('data-device-state')).toBe('off')
    await powerOn()
    expect(container?.querySelector('main')?.getAttribute('data-current-node')).toBe('choice-route')
  })
  it('keeps voice diagnostics during powered play', async () => {
    vi.useFakeTimers(); window.history.replaceState({}, '', '/?e2e=1&locale=es-ES&debugVoice=1'); renderApp(); await powerOn()
    submitResponse('unmatched words'); await act(async () => { await vi.runOnlyPendingTimersAsync() })
    expect(container?.querySelector('[data-testid="voice-diagnostics"]')?.textContent).toContain('Selected branchDefaultBranch')
  })
  it('cancels a disconnect on manual POWER off and ignores its late completion after a new power-on', async () => {
    vi.useFakeTimers(); window.history.replaceState({}, '', '/?e2e=1&locale=es-ES'); renderApp(); await powerOn()
    await reachInsideEnding()
    expect(container?.querySelector('main')?.getAttribute('data-device-state')).toBe('disconnecting')
    const staleDisconnect = disconnects[0]
    act(() => (container?.querySelector('[aria-label="Apagar radio"]') as HTMLButtonElement).click())
    expect(staleDisconnect.cancel).toHaveBeenCalledOnce()
    expect(container?.querySelector('main')?.getAttribute('data-device-state')).toBe('off')

    await powerOn()
    staleDisconnect.complete()
    await act(async () => {})
    expect(container?.querySelector('main')?.getAttribute('data-device-state')).toBe('playing')
  })
  it('auto-powers off only after the terminal disconnect completes', async () => {
    vi.useFakeTimers(); window.history.replaceState({}, '', '/?e2e=1&locale=es-ES'); renderApp(); await powerOn()
    await reachInsideEnding()
    expect(container?.querySelector('main')?.getAttribute('data-device-state')).toBe('disconnecting')

    disconnects[0].complete()
    await act(async () => {})
    expect(container?.querySelector('main')?.getAttribute('data-device-state')).toBe('off')
  })
})
