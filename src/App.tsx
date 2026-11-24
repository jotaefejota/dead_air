import { stationNineChapter, stationNineTransmissions } from './content/chapter-01'
import { EndScreen } from './ui/components/EndScreen'
import { StartScreen } from './ui/components/StartScreen'
import { TextInputFallback } from './ui/components/TextInputFallback'
import { useGameSession } from './ui/hooks/useGameSession'
import './App.css'
function App() {
  const game = useGameSession(stationNineChapter, stationNineTransmissions)
  if (game.phase === 'start') {
    return <StartScreen startSession={game.startSession} />
  }
  if (game.phase === 'end' || game.sessionState.complete) {
    const conclusion = game.currentNode.kind === 'ending'
      ? stationNineTransmissions[game.currentNode.transmissionId]
      : ''
    return <EndScreen conclusion={conclusion} onReplay={game.startSession} />
  }
  return (
    <main className="game-session" aria-labelledby="game-title">
      <header>
        <p className="eyebrow">Station nine · text transmission</p>
        <h1 id="game-title">Dead Air</h1>
      </header>
      <section className="transmission" aria-live="polite" aria-label="Current transmission">
        <h2>Incoming transmission</h2>
        {game.transmissionText ? (
          game.transmissionText.split('\n').map((line) => <p key={line}>{line}</p>)
        ) : (
          <p>Waiting for a signal…</p>
        )}
      </section>
      <p className="session-status" role="status">
        {game.isPlaying ? 'Receiving transmission…' : 'Channel open. Type your response.'}
      </p>
      <TextInputFallback
        isPlaying={game.isPlaying}
        sessionComplete={game.sessionState.complete}
        submitResponse={game.submitResponse}
      />
    </main>
  )
}
export default App
