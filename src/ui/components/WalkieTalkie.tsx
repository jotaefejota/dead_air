import type { ReactNode } from 'react'
import type { SessionState } from '../../engine/types'
import type { InputMode, PTTPhase } from '../hooks/usePTT'

export interface WalkieTalkieProps {
  sessionState: SessionState
  pttPhase: PTTPhase
  isPlaying: boolean
  inputMode: InputMode
  recoveryMessage: string | null
  transmissionText: string
  children: ReactNode
}

function statusLabel(pttPhase: PTTPhase, isPlaying: boolean, inputMode: InputMode, recoveryMessage: string | null) {
  if (recoveryMessage) return recoveryMessage
  if (isPlaying) return 'Recibiendo transmisión…'
  if (pttPhase === 'recording') return 'Grabando — mantén el botón pulsado.'
  if (pttPhase === 'processing') return 'Procesando respuesta…'
  return inputMode === 'text' ? 'Canal de texto preparado.' : 'Canal preparado.'
}

/** Decorative radio housing. Narrative, audio, and input behavior remain in its callers. */
export function WalkieTalkie({ sessionState, pttPhase, isPlaying, inputMode, recoveryMessage, transmissionText, children }: WalkieTalkieProps) {
  return (
    <main className="walkie-talkie" aria-labelledby="game-title" data-current-node={sessionState.currentNodeId}>
      <div className="walkie-talkie__antenna" aria-hidden="true" />
      <header className="walkie-talkie__brand">
        <p className="eyebrow">Frecuencia 92</p>
        <h1 id="game-title">Dead Air</h1>
      </header>
      <section className="walkie-talkie__speaker" aria-label="Rejilla del altavoz">
        {Array.from({ length: 14 }, (_, index) => <span key={index} aria-hidden="true" />)}
      </section>
      <section className="walkie-talkie__screen transmission" aria-live="polite" aria-label="Transmisión actual">
        <h2>Transmisión entrante</h2>
        {transmissionText ? transmissionText.split('\n').map((line, index) => <p key={`${index}-${line}`}>{line}</p>) : <p>Esperando una señal…</p>}
      </section>
      <p className={`walkie-talkie__status walkie-talkie__status--${pttPhase}`} role="status">{statusLabel(pttPhase, isPlaying, inputMode, recoveryMessage)}</p>
      <div className="walkie-talkie__controls">{children}</div>
    </main>
  )
}
