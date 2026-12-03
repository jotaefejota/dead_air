import type { ReactNode } from 'react'
import type { SessionState } from '../../engine/types'
import type { InputMode, PTTPhase } from '../hooks/usePTT'
import type { DeviceState } from '../hooks/useGameSession'

const fallbackUi: Readonly<Record<string, string>> = { powerOn: 'Turn radio on', powerOff: 'Turn radio off', off: 'Radio off.', booting: 'Tuning frequency…', disconnecting: 'Disconnecting channel…', receiving: 'Receiving transmission…', recording: 'Recording — hold the button.', processing: 'Processing response…', textReady: 'Text channel ready.', ready: 'Channel ready.', frequency: 'Frequency 92', transmission: 'Current transmission', incoming: 'Incoming transmission', noPower: 'No power.', waiting: 'Waiting for a signal…' }
export interface WalkieTalkieProps { sessionState: SessionState; pttPhase: PTTPhase; isPlaying: boolean; inputMode: InputMode; recoveryMessage: string | null; transmissionText: string; deviceState: DeviceState; onPower: () => void; volume: number; onVolume: (value: number) => void; ui?: Readonly<Record<string, string>>; children: ReactNode; captionsVisible?: boolean; firstChoice?: boolean; lower?: ReactNode }
function statusLabel(deviceState: DeviceState, pttPhase: PTTPhase, isPlaying: boolean, inputMode: InputMode, recoveryMessage: string | null, ui: Readonly<Record<string, string>>) { if (deviceState === 'off') return ui.off; if (deviceState === 'booting') return ui.booting; if (deviceState === 'disconnecting') return ui.disconnecting; if (recoveryMessage) return recoveryMessage; if (isPlaying) return ui.receiving; if (pttPhase === 'recording') return ui.recording; if (pttPhase === 'processing') return ui.processing; return inputMode === 'text' ? ui.textReady : ui.ready }
export function WalkieTalkie({ sessionState, pttPhase, isPlaying, inputMode, recoveryMessage, transmissionText, deviceState, onPower, volume, onVolume, ui = fallbackUi, children, captionsVisible = false, firstChoice = false, lower = null }: WalkieTalkieProps) {
  const isOff = deviceState === 'off'; const active = deviceState === 'playing'
  const safeVolume = Number.isFinite(volume) ? volume : 1
  return <main className={`walkie-talkie walkie-talkie--${deviceState}${active && isPlaying ? ' walkie-talkie--receiving' : ''}${active && pttPhase === 'recording' ? ' walkie-talkie--recording' : ''}${active && pttPhase === 'processing' ? ' walkie-talkie--processing' : ''}`} aria-label="Dead Air" data-current-node={sessionState.currentNodeId} data-device-state={deviceState}>
    <section className="radio-stage" aria-label="Interactive walkie-talkie"><div className="radio-art"><img src="/images/final-resurrection-walkie-talkie.png" width="1024" height="1535" alt="Vintage YICKS walkie-talkie" />
      <button type="button" className="power-control" aria-label={isOff ? ui.powerOn : ui.powerOff} aria-pressed={!isOff} onClick={onPower}><span className="sr-only">{isOff ? ui.powerOn : ui.powerOff}</span></button>
      <label className="volume-control"><span className="sr-only">Volume</span><input aria-label="Volume" type="range" min="0" max="100" value={Math.round(safeVolume * 100)} disabled={!active} onChange={(event) => onVolume(Number(event.target.value) / 100)} /></label>
      <div className={`ptt-hotspot ${firstChoice ? 'ptt-hotspot--guided' : ''}`}>{children}</div>
    </div>
    {active && <p className={`radio-status radio-status--${pttPhase}`} role="status">{statusLabel(deviceState, pttPhase, isPlaying, inputMode, recoveryMessage, ui)}</p>}
    </section>
    {deviceState !== 'ending' && <div className="lower-zone">
      {captionsVisible && active && <section className="captions" aria-live="polite" aria-label={ui.transmission}>{transmissionText && transmissionText.split('\n').map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}</section>}
      {lower}
    </div>}
  </main>
}
