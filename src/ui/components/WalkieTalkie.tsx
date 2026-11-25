import type { ReactNode } from 'react'
import type { SessionState } from '../../engine/types'
import type { InputMode, PTTPhase } from '../hooks/usePTT'
import type { DeviceState } from '../hooks/useGameSession'

export interface WalkieTalkieProps {
  sessionState: SessionState; pttPhase: PTTPhase; isPlaying: boolean; inputMode: InputMode; recoveryMessage: string | null
  transmissionText: string; deviceState: DeviceState; onPower: () => void; children: ReactNode
}
function statusLabel(deviceState: DeviceState, pttPhase: PTTPhase, isPlaying: boolean, inputMode: InputMode, recoveryMessage: string | null) {
  if (deviceState === 'off') return 'Radio apagada.'
  if (deviceState === 'booting') return 'Iniciando frecuencia…'
  if (deviceState === 'disconnecting') return 'Desconectando canal…'
  if (recoveryMessage) return recoveryMessage
  if (isPlaying) return 'Recibiendo transmisión…'
  if (pttPhase === 'recording') return 'Grabando — mantén el botón pulsado.'
  if (pttPhase === 'processing') return 'Procesando respuesta…'
  return inputMode === 'text' ? 'Canal de texto preparado.' : 'Canal preparado.'
}

/** Decorative radio housing with its physical power control. */
export function WalkieTalkie({ sessionState, pttPhase, isPlaying, inputMode, recoveryMessage, transmissionText, deviceState, onPower, children }: WalkieTalkieProps) {
  const isOff = deviceState === 'off'
  return <main className={`walkie-talkie walkie-talkie--${deviceState}`} aria-labelledby="game-title" data-current-node={sessionState.currentNodeId} data-device-state={deviceState}>
    <div className="walkie-talkie__antenna" aria-hidden="true" />
    <button type="button" className="power-control" aria-label={isOff ? 'Encender radio' : 'Apagar radio'} aria-pressed={!isOff} onClick={onPower}>POWER <span className="power-led" aria-hidden="true" /></button>
    <header className="walkie-talkie__brand"><p className="eyebrow">Frecuencia 92</p><h1 id="game-title">Dead Air</h1></header>
    <section className="walkie-talkie__speaker" aria-label="Rejilla del altavoz">{Array.from({ length: 14 }, (_, index) => <span key={index} aria-hidden="true" />)}</section>
    <section className="walkie-talkie__screen transmission" aria-live="polite" aria-label="Transmisión actual"><h2>Transmisión entrante</h2>{transmissionText ? transmissionText.split('\n').map((line, index) => <p key={`${index}-${line}`}>{line}</p>) : <p>{isOff ? 'Sin alimentación.' : 'Esperando una señal…'}</p>}</section>
    <p className={`walkie-talkie__status walkie-talkie__status--${pttPhase}`} role="status">{statusLabel(deviceState, pttPhase, isPlaying, inputMode, recoveryMessage)}</p>
    <div className="walkie-talkie__controls" aria-disabled={isOff}>{children}</div>
  </main>
}
