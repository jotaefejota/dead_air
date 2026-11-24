import type { PTTPhase } from '../hooks/usePTT'

export function RecordingIndicator({ pttPhase }: { pttPhase: PTTPhase }) {
  if (pttPhase !== 'recording') return null

  return <span className="recording-indicator" role="status" aria-label="Recording"><span aria-hidden="true" /> Recording</span>
}
