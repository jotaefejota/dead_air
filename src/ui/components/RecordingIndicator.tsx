import type { PTTPhase } from '../hooks/usePTT'

export function RecordingIndicator({ pttPhase }: { pttPhase: PTTPhase }) {
  if (pttPhase !== 'recording') return null

  return <span className="recording-indicator" role="status" aria-label="Grabando"><span aria-hidden="true" /> Grabando</span>
}
