import { useMemo } from 'react'
import { frecuencia92Chapter, frecuencia92Transmissions } from './content/chapter-01'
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
  const game = useGameSession(frecuencia92Chapter, frecuencia92Transmissions, diagnosticsEnabled)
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
    const conclusion = game.currentNode.kind === 'ending' ? frecuencia92Transmissions[game.currentNode.transmissionId] : ''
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
    {diagnosticsEnabled && <aside aria-label="Diagnóstico de voz" data-testid="voice-diagnostics">
      <h2>Diagnóstico de voz</h2>
      <dl>
        <dt>ID del nodo actual</dt><dd>{game.sessionState.currentNodeId}</dd>
        <dt>Estado PTT</dt><dd>{ptt.pttPhase}</dd>
        <dt>Estado del reconocimiento de voz</dt><dd>{ptt.speechStatus}</dd>
        <dt>Error del reconocimiento de voz</dt><dd>{ptt.speechError ?? 'null'}</dd>
        <dt>Última transcripción</dt><dd>{ptt.lastTranscript ?? 'null'}</dd>
        <dt>Intento de envío</dt><dd>{String(ptt.submissionAttempted)}</dd>
        <dt>Bloqueo de interacción</dt><dd>{String(game.interactionLocked)}</dd>
        <dt>Estado de reproducción</dt><dd>{game.playbackState}</dd>
        <dt>Resultado del clasificador</dt><dd>{game.lastDecision?.classifierResult ?? 'null'}</dd>
        <dt>Rama seleccionada</dt><dd>{game.lastDecision?.selectedBranch ?? 'null'}</dd>
        <dt>ID del nodo de destino</dt><dd>{game.lastDecision?.destinationNodeId ?? 'null'}</dd>
      </dl>
    </aside>}
  </WalkieTalkie>
}
export default App
