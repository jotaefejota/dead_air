import { useMemo, useRef } from 'react'
import { stationNineChapter, stationNineTransmissions } from './content/chapter-01'
import { BrowserHAL } from './hal/BrowserHAL'
import { SpeechRecognizer } from './speech/SpeechRecognizer'
import { EndScreen } from './ui/components/EndScreen'
import { MicPermissionPrompt } from './ui/components/MicPermissionPrompt'
import { StartScreen } from './ui/components/StartScreen'
import { TextInputFallback } from './ui/components/TextInputFallback'
import { useGameSession } from './ui/hooks/useGameSession'
import { usePTT } from './ui/hooks/usePTT'
import './App.css'

function App() {
  const game = useGameSession(stationNineChapter, stationNineTransmissions)
  const hal = useMemo(() => new BrowserHAL(null), [])
  const recognizer = useMemo(() => new SpeechRecognizer(), [])
  const pttButton = useRef<HTMLButtonElement>(null)
  const ptt = usePTT({
    source: hal,
    recognizer,
    enabled: game.phase === 'playing',
    isPlaying: game.isPlaying,
    onTranscript: game.submitResponse,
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

  return <main className="game-session" aria-labelledby="game-title">
    <header><p className="eyebrow">Station nine · transmission</p><h1 id="game-title">Dead Air</h1></header>
    <section className="transmission" aria-live="polite" aria-label="Current transmission">
      <h2>Incoming transmission</h2>
      {game.transmissionText ? game.transmissionText.split('\n').map((line) => <p key={line}>{line}</p>) : <p>Waiting for a signal…</p>}
    </section>
    <p className="session-status" role="status">{game.isPlaying ? 'Receiving transmission…' : ptt.pttPhase === 'recording' ? 'Recording…' : ptt.pttPhase === 'processing' ? 'Processing response…' : 'Channel open.'}</p>
    {ptt.inputMode === 'ptt' && <button ref={(element) => { pttButton.current = element; hal.bindPTTElement(element) }} type="button" disabled={game.isPlaying || ptt.pttPhase === 'processing'}>Hold to talk</button>}
    {ptt.inputMode === 'text' && <p role="status">Continuing in text mode.</p>}
    {ptt.recoveryMessage && <p role="alert">{ptt.recoveryMessage}</p>}
    <TextInputFallback isPlaying={game.isPlaying} sessionComplete={game.sessionState.complete} submitResponse={(text) => { ptt.clearRecoveryMessage(); game.submitResponse(text) }} />
  </main>
}
export default App
