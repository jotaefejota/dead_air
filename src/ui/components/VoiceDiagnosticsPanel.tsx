import { useState, useSyncExternalStore } from 'react'
import { clearVoiceLog, formatVoiceLog, getVoiceLog, subscribeVoiceLog } from '../../speech/voiceDiagnostics'

export interface VoiceDiagnosticsSummary {
  currentNodeId: string
  pttPhase: string
  inputMode: string
  speechStatus: string
  speechError: string | null
  lastTranscript: string | null
  submissionAttempted: boolean
  classifierResult: string | null
  selectedBranch: string | null
  destinationNodeId: string | null
  interactionLocked: boolean
  playbackState: string
}

/** Debug-only (?debugVoice=1). Readable on a phone: pinned to the top, scrollable, copyable. */
export function VoiceDiagnosticsPanel({ summary }: { summary: VoiceDiagnosticsSummary }) {
  const log = useSyncExternalStore(subscribeVoiceLog, getVoiceLog, getVoiceLog)
  const [open, setOpen] = useState(true)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const text = formatVoiceLog(log)
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopyState('copied') } catch { setCopyState('failed') }
  }
  const rows: ReadonlyArray<readonly [string, string]> = [
    ['Current node', summary.currentNodeId],
    ['PTT state', summary.pttPhase],
    ['Input mode', summary.inputMode],
    ['Speech status', summary.speechError ? `${summary.speechStatus} (${summary.speechError})` : summary.speechStatus],
    ['Last transcript', summary.lastTranscript === null ? '—' : JSON.stringify(summary.lastTranscript)],
    ['Submission attempted', summary.submissionAttempted ? 'yes' : 'no'],
    ['Classified intent', summary.selectedBranch === null ? '— (not attempted)' : (summary.classifierResult ?? 'null (unmatched)')],
    ['Selected branch', summary.selectedBranch ?? '—'],
    ['Destination node', summary.destinationNodeId ?? '—'],
    ['Interaction lock', summary.interactionLocked ? 'locked' : 'unlocked'],
    ['Playback', summary.playbackState],
  ]
  return <aside className={`voice-diagnostics${open ? '' : ' voice-diagnostics--closed'}`} aria-label="Voice diagnostics" data-testid="voice-diagnostics">
    <div className="vd-bar"><strong>Voice diagnostics</strong>
      <span><button type="button" onClick={() => setOpen(value => !value)} aria-expanded={open}>{open ? 'Hide' : 'Show'}</button>
        {open && <><button type="button" onClick={() => { void copy() }}>{copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy log'}</button><button type="button" onClick={() => { clearVoiceLog(); setCopyState('idle') }}>Clear</button></>}</span>
    </div>
    {open && <>
      <dl className="vd-rows">{rows.map(([label, value]) => <div key={label} className="vd-row"><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <pre className="vd-log" tabIndex={0} aria-label="Timestamped voice event log">{text || 'No events yet. Power on, then press and release the orange button.'}</pre>
    </>}
  </aside>
}
