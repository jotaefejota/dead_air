import { useEffect, useMemo, useState } from 'react'
import { localePacks, localizedChapter, type Locale } from './content/locales'
import { BrowserHAL } from './hal/BrowserHAL'
import { SpeechRecognizer } from './speech/SpeechRecognizer'
import { PTTButton } from './ui/components/PTTButton'
import { RecordingIndicator } from './ui/components/RecordingIndicator'
import { TextInputFallback } from './ui/components/TextInputFallback'
import { RadioTuningPanel } from './ui/components/RadioTuningPanel'
import { WalkieTalkie } from './ui/components/WalkieTalkie'
import { useGameSession } from './ui/hooks/useGameSession'
import { usePTT } from './ui/hooks/usePTT'
import './App.css'
function initialLocale(): Locale { return new URLSearchParams(window.location.search).get('locale') === 'es-ES' ? 'es-ES' : 'en-US' }
function App() {
  const diagnosticsEnabled = new URLSearchParams(window.location.search).get('debugVoice') === '1'; const tuningEnabled = new URLSearchParams(window.location.search).get('dev') === '1'
  const [locale, setLocale] = useState<Locale>(initialLocale); const pack = localePacks[locale]; const chapter = useMemo(() => localizedChapter(locale), [locale])
  const game = useGameSession(chapter, pack.dialogueById, pack.manifest, diagnosticsEnabled); const hal = useMemo(() => new BrowserHAL(null), []); const recognizer = useMemo(() => new SpeechRecognizer(locale), [locale]); const powered = game.deviceState === 'playing'
  const ptt = usePTT({ source: hal, recognizer, enabled: powered, isPlaying: game.isPlaying, onTranscript: game.submitResponse, recoveryNoResponse: pack.ui.noResponse, captureDiagnostics: diagnosticsEnabled })
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  return <><label className="locale-switch" htmlFor="locale">{pack.ui.language}<select id="locale" value={locale} disabled={game.deviceState !== 'off'} onChange={(event) => setLocale(event.target.value as Locale)}><option value="en-US">{pack.ui.english}</option><option value="es-ES">{pack.ui.spanish}</option></select></label><WalkieTalkie sessionState={game.sessionState} pttPhase={ptt.pttPhase} isPlaying={game.isPlaying} inputMode={ptt.inputMode} recoveryMessage={ptt.recoveryMessage} transmissionText={game.transmissionText} deviceState={game.deviceState} onPower={game.deviceState === 'off' ? game.powerOn : game.powerOff} ui={pack.ui}><RecordingIndicator pttPhase={ptt.pttPhase} /><PTTButton pttPhase={ptt.pttPhase} inputMode={ptt.inputMode} isPlaying={!powered || game.isPlaying} bindPTTElement={(element) => hal.bindPTTElement(element)} labels={{ hold: pack.ui.holdToTalk, release: pack.ui.releaseToSend, processing: pack.ui.processing }} /><TextInputFallback isPlaying={game.isPlaying} sessionComplete={game.sessionState.complete} disabled={!powered} submitResponse={game.submitResponse} onActivate={ptt.clearRecoveryMessage} label={pack.ui.response} submitLabel={pack.ui.transmit} />{tuningEnabled && <RadioTuningPanel values={game.radioTuning} onChange={game.setRadioTuning} onReset={game.resetRadioTuning} onSample={game.playRadioSample} disabled={!powered} />}{diagnosticsEnabled && <aside aria-label="Voice diagnostics" data-testid="voice-diagnostics"><h2>Voice diagnostics</h2><dl><dt>Current node ID</dt><dd>{game.sessionState.currentNodeId}</dd><dt>PTT state</dt><dd>{ptt.pttPhase}</dd><dt>Recognition state</dt><dd>{ptt.speechStatus}</dd><dt>Recognition error</dt><dd>{ptt.speechError ?? 'null'}</dd><dt>Last transcript</dt><dd>{ptt.lastTranscript ?? 'null'}</dd><dt>Submission attempted</dt><dd>{String(ptt.submissionAttempted)}</dd><dt>Interaction lock</dt><dd>{String(game.interactionLocked)}</dd><dt>Playback state</dt><dd>{game.playbackState}</dd><dt>Classifier result</dt><dd>{game.lastDecision?.classifierResult ?? 'null'}</dd><dt>Selected branch</dt><dd>{game.lastDecision?.selectedBranch ?? 'null'}</dd><dt>Destination node ID</dt><dd>{game.lastDecision?.destinationNodeId ?? 'null'}</dd></dl></aside>}</WalkieTalkie></>
}
export default App
