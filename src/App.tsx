import { useEffect, useMemo, useState } from 'react'
import { localePacks, localizedChapter, type Locale } from './content/locales'
import { BrowserHAL } from './hal/BrowserHAL'
import { SpeechRecognizer } from './speech/SpeechRecognizer'
import { PTTButton } from './ui/components/PTTButton'
import { RecordingIndicator } from './ui/components/RecordingIndicator'
import { TextInputFallback } from './ui/components/TextInputFallback'
import { RadioTuningPanel } from './ui/components/RadioTuningPanel'
import { VoiceDiagnosticsPanel } from './ui/components/VoiceDiagnosticsPanel'
import { setVoiceDiagnosticsEnabled } from './speech/voiceDiagnostics'
import { WalkieTalkie } from './ui/components/WalkieTalkie'
import { useGameSession } from './ui/hooks/useGameSession'
import { usePTT } from './ui/hooks/usePTT'
import './App.css'

const HINT_DELAY_MS = 5000
function initialLocale(): Locale { return new URLSearchParams(window.location.search).get('locale') === 'es-ES' ? 'es-ES' : 'en-US' }
function App() {
  const diagnosticsEnabled = new URLSearchParams(window.location.search).get('debugVoice') === '1'; const tuningEnabled = new URLSearchParams(window.location.search).get('dev') === '1'
  setVoiceDiagnosticsEnabled(diagnosticsEnabled)
  const [locale, setLocale] = useState<Locale>(initialLocale); const pack = localePacks[locale]; const chapter = useMemo(() => localizedChapter(locale), [locale])
  const game = useGameSession(chapter, pack.dialogueById, pack.manifest, diagnosticsEnabled); const hal = useMemo(() => new BrowserHAL(null), []); const recognizer = useMemo(() => new SpeechRecognizer(locale), [locale]); const powered = game.deviceState === 'playing'
  const ptt = usePTT({ source: hal, recognizer, enabled: powered, isPlaying: game.isPlaying, onTranscript: game.submitResponse, recoveryNoResponse: pack.ui.noResponse, captureDiagnostics: diagnosticsEnabled })
  const [showHint, setShowHint] = useState(false); const [textOpen, setTextOpen] = useState(false); const [captionsVisible, setCaptionsVisible] = useState(false)
  const [heardFirst, setHeardFirst] = useState(false); const [typeReadyNode, setTypeReadyNode] = useState<string | null>(null); const [guideReadyNode, setGuideReadyNode] = useState<string | null>(null)
  if (heardFirst && !powered) setHeardFirst(false)
  else if (!heardFirst && powered && game.transmissionText !== '' && !game.isPlaying) setHeardFirst(true)
  if (!powered && typeReadyNode !== null) setTypeReadyNode(null)
  if (!powered && guideReadyNode !== null) setGuideReadyNode(null)
  if (game.deviceState !== 'off' && showHint) setShowHint(false)
  const awaitingResponse = heardFirst && !game.isPlaying; const currentNodeId = game.sessionState.currentNodeId
  const firstChoice = awaitingResponse && currentNodeId === 'choice-route'
  const guideReady = firstChoice && guideReadyNode === currentNodeId
  const typeLinkReady = awaitingResponse && typeReadyNode === currentNodeId
  const typeTimerRunning = awaitingResponse && (!firstChoice || guideReady)
  const textAvailable = heardFirst && (textOpen || ptt.inputMode === 'text' || Boolean(ptt.recoveryMessage))
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  useEffect(() => { if (game.deviceState !== 'off') return; const timer = window.setTimeout(() => setShowHint(true), HINT_DELAY_MS); return () => window.clearTimeout(timer) }, [game.deviceState, locale])
  useEffect(() => { if (!firstChoice) return; const timer = window.setTimeout(() => setGuideReadyNode(currentNodeId), HINT_DELAY_MS); return () => window.clearTimeout(timer) }, [firstChoice, currentNodeId])
  useEffect(() => { if (!typeTimerRunning) return; const timer = window.setTimeout(() => setTypeReadyNode(currentNodeId), HINT_DELAY_MS); return () => window.clearTimeout(timer) }, [typeTimerRunning, currentNodeId])
  const power = () => { setTextOpen(false); if (game.deviceState === 'off') game.powerOn(); else if (game.deviceState === 'ending') game.replay(); else game.powerOff() }
  return <>
    {game.deviceState === 'off' && <label className="locale-switch" htmlFor="locale">{pack.ui.language}<select id="locale" value={locale} onChange={(event) => setLocale(event.target.value as Locale)}><option value="en-US">{pack.ui.english}</option><option value="es-ES">{pack.ui.spanish}</option></select></label>}
    <WalkieTalkie sessionState={game.sessionState} pttPhase={ptt.pttPhase} isPlaying={game.isPlaying} inputMode={ptt.inputMode} recoveryMessage={ptt.recoveryMessage} transmissionText={game.transmissionText} deviceState={game.deviceState} onPower={power} volume={game.volume} onVolume={game.setVolume} ui={pack.ui} captionsVisible={captionsVisible} firstChoice={firstChoice} lower={<>
      {game.deviceState === 'off' && showHint && <p className="turn-on-hint">{pack.ui.turnOnHint}</p>}
      {firstChoice && (guideReady || ptt.pttPhase !== 'idle') && <p className="ptt-guidance">{ptt.pttPhase === 'recording' ? pack.ui.releaseToSend : pack.ui.pttGuidance}</p>}
      {typeLinkReady && !textAvailable && <button type="button" className="type-instead" onClick={() => setTextOpen(true)}>{pack.ui.typeInstead}</button>}
      {textAvailable && <TextInputFallback isPlaying={game.isPlaying} sessionComplete={game.sessionState.complete} disabled={!powered} submitResponse={game.submitResponse} onActivate={() => { setTextOpen(true); ptt.clearRecoveryMessage() }} label={pack.ui.response} submitLabel={pack.ui.transmit} />}
      <button className="caption-toggle" type="button" aria-pressed={captionsVisible} onClick={() => setCaptionsVisible(value => !value)}>{pack.ui.captions}</button>
    </>}>
      <RecordingIndicator pttPhase={ptt.pttPhase} />
      <PTTButton pttPhase={ptt.pttPhase} inputMode={ptt.inputMode} isPlaying={!powered || game.isPlaying} bindPTTElement={(element) => hal.bindPTTElement(element)} labels={{ hold: pack.ui.holdToTalk, release: pack.ui.releaseToSend, processing: pack.ui.processing }} />
    </WalkieTalkie>
    {game.deviceState === 'ending' && <section className="ending" aria-live="polite"><h1>Dead Air</h1><h2>{pack.ui.frequency}</h2><button type="button" onClick={game.replay}>{pack.ui.replay}</button><small>{pack.ui.credits}</small></section>}
    {tuningEnabled && <RadioTuningPanel values={game.radioTuning} onChange={game.setRadioTuning} onReset={game.resetRadioTuning} onSample={game.playRadioSample} disabled={!powered} />}
    {diagnosticsEnabled && <VoiceDiagnosticsPanel summary={{ currentNodeId: game.sessionState.currentNodeId, pttPhase: ptt.pttPhase, inputMode: ptt.inputMode, speechStatus: ptt.speechStatus, speechError: ptt.speechError, lastTranscript: ptt.lastTranscript, submissionAttempted: ptt.submissionAttempted, classifierResult: game.lastDecision?.classifierResult ?? null, selectedBranch: game.lastDecision?.selectedBranch ?? null, destinationNodeId: game.lastDecision?.destinationNodeId ?? null, interactionLocked: game.interactionLocked, playbackState: game.playbackState }} />}
  </>
}
export default App
