import { useMemo } from 'react'
import { stationNineChapter, stationNineTransmissions } from './content/chapter-01'
import { BrowserHAL } from './hal/BrowserHAL'
import { SpeechRecognizer } from './speech/SpeechRecognizer'
import { EndScreen } from './ui/components/EndScreen'
import { MicPermissionPrompt } from './ui/components/MicPermissionPrompt'
import { PTTButton } from './ui/components/PTTButton'
import { RecordingIndicator } from './ui/components/RecordingIndicator'
import { StartScreen } from './ui/components/StartScreen'
import { TextInputFallback } from './ui/components/TextInputFallback'
import { WalkieTalkie } from './ui/components/WalkieTalkie'
import { useGameSession } from './ui/hooks/useGameSession'
import { usePTT } from './ui/hooks/usePTT'
import './App.css'
function App() {
  const diagnosticsEnabled = new URLSearchParams(window.location.search).get('debugVoice') === '1'
  const game = useGameSession(stationNineChapter, stationNineTransmissions, diagnosticsEnabled)
  const hal = useMemo(() => new BrowserHAL(null), [])
  const recognizer = useMemo(() => new SpeechRecognizer(), [])
  const ptt = usePTT({
    source: hal,
    recognizer,
    enabled: game.phase === 'playing',
    isPlaying: game.isPlaying,
    onTranscript: game.submitResponse,
    captureDiagnostics: diagnosticsEnabled,
  })
  if (game.phase === 'start') return <StartScreen startSession={game.startSession} />
  if (game.phase === 'mic-prompt') {
    return <MicPermissionPrompt microphone={hal} onComplete={(mode) => {
      ptt.setInputMode(mode)
      game.beginPlaying()
    }} />
  }
  if (game.phase === 'end' || game.sessionState.complete) {
    const conclusion = game.currentNode.kind === 'ending' ? stationNineTransmissions[game.currentNode.transmissionId] : ''
    return <EndScreen conclusion={conclusion} onReplay={game.startSession} />
  }
  return <WalkieTalkie
    sessionState={game.sessionState}
    pttPhase={ptt.pttPhase}
    isPlaying={game.isPlaying}
    inputMode={ptt.inputMode}
    recoveryMessage={ptt.recoveryMessage}
    transmissionText={game.transmissionText}
  >
    <RecordingIndicator pttPhase={ptt.pttPhase} />
    <PTTButton
      pttPhase={ptt.pttPhase}
      inputMode={ptt.inputMode}
      isPlaying={game.isPlaying}
      bindPTTElement={(element) => hal.bindPTTElement(element)}
    />
    <TextInputFallback
      isPlaying={game.isPlaying}
      sessionComplete={game.sessionState.complete}
      submitResponse={game.submitResponse}
      onActivate={ptt.clearRecoveryMessage}
    />
    {diagnosticsEnabled && <aside aria-label="Voice diagnostics" data-testid="voice-diagnostics">
      <h2>Voice diagnostics</h2>
      <dl>
        <dt>Current node ID</dt><dd>{game.sessionState.currentNodeId}</dd>
        <dt>PTT phase</dt><dd>{ptt.pttPhase}</dd>
        <dt>Speech recognition status</dt><dd>{ptt.speechStatus}</dd>
        <dt>Speech recognition error</dt><dd>{ptt.speechError ?? 'null'}</dd>
        <dt>Last transcript</dt><dd>{ptt.lastTranscript ?? 'null'}</dd>
        <dt>Submission attempted</dt><dd>{String(ptt.submissionAttempted)}</dd>
        <dt>Interaction lock</dt><dd>{String(game.interactionLocked)}</dd>
        <dt>Playback state</dt><dd>{game.playbackState}</dd>
        <dt>Classifier result</dt><dd>{game.lastDecision?.classifierResult ?? 'null'}</dd>
        <dt>Selected branch</dt><dd>{game.lastDecision?.selectedBranch ?? 'null'}</dd>
        <dt>Destination node ID</dt><dd>{game.lastDecision?.destinationNodeId ?? 'null'}</dd>
      </dl>
    </aside>}
  </WalkieTalkie>
}
export default App
