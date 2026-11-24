import type { PTTPhase } from '../hooks/usePTT'

export interface PTTButtonProps {
  pttPhase: PTTPhase
  inputMode: 'ptt' | 'text'
  isPlaying: boolean
  bindPTTElement: (element: HTMLButtonElement | null) => void
}

const labels: Record<PTTPhase, string> = {
  idle: 'Hold to talk',
  recording: 'Recording — release to send',
  processing: 'Processing response…',
}

/** Physical-style control whose pointer events are routed through the browser HAL. */
export function PTTButton({ pttPhase, inputMode, isPlaying, bindPTTElement }: PTTButtonProps) {
  const disabled = inputMode === 'text' || isPlaying || pttPhase === 'processing'

  return (
    <button
      ref={bindPTTElement}
      type="button"
      className={`ptt-button ptt-button--${pttPhase}`}
      disabled={disabled}
      aria-label={labels[pttPhase]}
      aria-pressed={pttPhase === 'recording'}
    >
      <span className="ptt-button__label">{labels[pttPhase]}</span>
    </button>
  )
}
