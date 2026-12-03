import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PTTButton } from './PTTButton'
import { RecordingIndicator } from './RecordingIndicator'
import { WalkieTalkie } from './WalkieTalkie'

let container: HTMLDivElement | undefined
let root: Root | undefined

function render(phase: 'idle' | 'recording' | 'processing' = 'idle') {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  const bindPTTElement = vi.fn()
  act(() => root?.render(
    <WalkieTalkie sessionState={{ currentNodeId: 'choice-one', branchHistory: [], complete: false, seed: 1 }} pttPhase={phase} isPlaying={false} inputMode="ptt" recoveryMessage={null} transmissionText="¿Hugo? ¿Me recibes?" deviceState="playing" onPower={vi.fn()} volume={1} onVolume={vi.fn()} captionsVisible>
      <RecordingIndicator pttPhase={phase} />
      <PTTButton pttPhase={phase} inputMode="ptt" isPlaying={false} bindPTTElement={bindPTTElement} />
    </WalkieTalkie>,
  ))
  return bindPTTElement
}

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = undefined
  container = undefined
})

describe('WalkieTalkie', () => {
  it('renders the radio shell, readable transmission, and ready state', () => {
    render()
    expect(container?.querySelector('.radio-art img')).not.toBeNull()
    expect(container?.querySelector('.power-control')).not.toBeNull()
    expect(container?.textContent).toContain('¿Hugo? ¿Me recibes?')
    expect(container?.textContent).toContain('Channel ready.')
    expect(container?.querySelector('.ptt-button')?.textContent).toContain('Mantén pulsado para hablar')
  })

  it('distinguishes recording and processing controls and shows the indicator only while recording', () => {
    render('recording')
    expect(container?.querySelector('.recording-indicator')).not.toBeNull()
    expect(container?.querySelector('.ptt-button--recording')?.getAttribute('aria-pressed')).toBe('true')
    act(() => root?.unmount())
    root = undefined
    container?.replaceChildren()
    render('processing')
    expect(container?.querySelector('.recording-indicator')).toBeNull()
    expect(container?.querySelector('.ptt-button--processing')).not.toBeNull()
    expect((container?.querySelector('.ptt-button') as HTMLButtonElement).disabled).toBe(true)
  })
})
