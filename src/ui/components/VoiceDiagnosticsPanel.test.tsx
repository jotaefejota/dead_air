import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { logVoice, resetVoiceDiagnostics, setVoiceDiagnosticsEnabled } from '../../speech/voiceDiagnostics'
import { VoiceDiagnosticsPanel, type VoiceDiagnosticsSummary } from './VoiceDiagnosticsPanel'

const base: VoiceDiagnosticsSummary = { currentNodeId: 'choice-route', pttPhase: 'idle', inputMode: 'ptt', speechStatus: 'unknown', speechError: null, lastTranscript: null, submissionAttempted: false, classifierResult: null, selectedBranch: null, destinationNodeId: null, interactionLocked: false, playbackState: 'idle' }
let container: HTMLDivElement | undefined; let root: Root | undefined
function show(summary: VoiceDiagnosticsSummary) { container = document.createElement('div'); document.body.append(container); root = createRoot(container); act(() => root?.render(<VoiceDiagnosticsPanel summary={summary} />)) }
afterEach(() => { act(() => root?.unmount()); container?.remove(); root = undefined; container = undefined; resetVoiceDiagnostics() })

describe('VoiceDiagnosticsPanel', () => {
  it('distinguishes "classification not attempted" from "classifier returned null"', () => {
    show(base); expect(container?.textContent).toContain('Classified intent— (not attempted)'); expect(container?.textContent).toContain('Submission attemptedno')
    act(() => root?.render(<VoiceDiagnosticsPanel summary={{ ...base, submissionAttempted: true, lastTranscript: 'banana spaceship', selectedBranch: 'DefaultBranch', destinationNodeId: 'x' }} />))
    expect(container?.textContent).toContain('Classified intentnull (unmatched)'); expect(container?.textContent).toContain('"banana spaceship"')
  })
  it('shows the live event log and the lock and playback state', () => {
    setVoiceDiagnosticsEnabled(true); show({ ...base, interactionLocked: true, playbackState: 'playing' })
    expect(container?.textContent).toContain('Interaction locklocked'); expect(container?.textContent).toContain('Playbackplaying')
    act(() => logVoice('onaudiostart', '#1')); expect(container?.querySelector('.vd-log')?.textContent).toContain('onaudiostart — #1')
  })
  it('can be collapsed so it never blocks the radio', () => {
    show(base); const toggle = container?.querySelector('.vd-bar button') as HTMLButtonElement; act(() => toggle.click())
    expect(container?.querySelector('.vd-log')).toBeNull(); expect(container?.querySelector('aside')?.className).toContain('voice-diagnostics--closed')
  })
})
