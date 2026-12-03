import { useCallback, useRef, useState } from 'react'
import { logVoice, setVoiceContextProbe } from '../../speech/voiceDiagnostics'
import { AudioSystem, preloadTransmissions, type ITransmissionPlayer, type TransmissionManifest } from '../../audio/AudioSystem'
import { createRadioVoiceProfile, DEFAULT_RADIO_TUNING, normalizeRadioTuning, type RadioTuningValues } from '../../audio/radioVoiceProfile'
import { playRadioDisconnect } from '../../audio/radioDisconnect'
import { StubAudioSystem } from '../../audio/StubAudioSystem'
import { BrowserHAL } from '../../hal/BrowserHAL'
import { advanceAuto, classifyAndAdvance, createSession } from '../../engine/narrativeEngine'
import type { Chapter_Definition, NarrativeNode, SessionState } from '../../engine/types'
import { PlaybackController } from '../playback/PlaybackController'

export type DeviceState = 'off' | 'booting' | 'playing' | 'disconnecting' | 'ending'
export interface TransmissionDisplay { id: string; text: string }
export interface DecisionDiagnostic { classifierResult: string | null; selectedBranch: string | 'DefaultBranch'; destinationNodeId: string }
interface AutomaticProgress { sessionState: SessionState; transmissionIds: string[]; reachedEnding: boolean }

function collectAutomaticProgress(initialSession: SessionState, chapter: Chapter_Definition): AutomaticProgress {
  let session = initialSession
  const transmissionIds: string[] = []
  while (true) {
    const node = chapter.nodes[session.currentNodeId]
    if (node.kind === 'choice') { transmissionIds.push(node.promptTransmissionId); return { sessionState: session, transmissionIds, reachedEnding: false } }
    if (node.kind === 'ending') { transmissionIds.push(node.transmissionId); return { sessionState: session, transmissionIds, reachedEnding: true } }
    const result = advanceAuto(session, chapter)
    transmissionIds.push(...result.transmissionsToPlay)
    session = result.sessionState
  }
}

export interface GameSession {
  deviceState: DeviceState; sessionState: SessionState; isPlaying: boolean; interactionLocked: boolean
  playbackState: 'idle' | 'playing'; currentNode: NarrativeNode; transmissions: TransmissionDisplay[]
  transmissionIds: string[]; transmissionText: string; lastDecision: DecisionDiagnostic | null
  powerOn: () => void; powerOff: () => void; replay: () => void; submitResponse: (text: string) => void
  radioTuning: RadioTuningValues; setRadioTuning: (values: RadioTuningValues) => void; volume: number; setVolume: (volume: number) => void; playRadioSample: () => void; resetRadioTuning: () => void
}

export function resolveTransmissionText(transmissionId: string, transmissionTextById: Readonly<Record<string, string>>): string {
  const text = transmissionTextById[transmissionId]
  if (text === undefined) throw new Error(`Missing dialogue for transmission "${transmissionId}".`)
  return text
}

/** Controls one physical radio session. Every power cycle invalidates callbacks from the prior session. */
export function useGameSession(chapter: Chapter_Definition, transmissionTextById: Readonly<Record<string, string>>, manifest: TransmissionManifest, captureDiagnostics = false): GameSession {
  const playbackController = useRef(new PlaybackController())
  const audioContext = useRef<AudioContext | null>(null)
  const audioPlayer = useRef<ITransmissionPlayer | null>(null)
  const audioInitialisation = useRef<Promise<void> | null>(null)
  const radioTuningRef = useRef<RadioTuningValues>(DEFAULT_RADIO_TUNING)
  const disconnectPlayback = useRef<ReturnType<typeof playRadioDisconnect> | null>(null)
  const lifecycle = useRef(0)
  const interactionLocked = useRef(false)
  const [deviceState, setDeviceState] = useState<DeviceState>('off')
  const [sessionState, setSessionState] = useState<SessionState>(() => createSession(chapter))
  const [isPlaying, setIsPlaying] = useState(false)
  const [isInteractionLocked, setIsInteractionLocked] = useState(false)
  const [transmissions, setTransmissions] = useState<TransmissionDisplay[]>([])
  const [lastDecision, setLastDecision] = useState<DecisionDiagnostic | null>(null)
  const [radioTuning, setRadioTuningState] = useState<RadioTuningValues>(DEFAULT_RADIO_TUNING)
  const [volume, setVolumeState] = useState(1)
  const setVolume = useCallback((value: number) => {
    const normalized = Math.min(1, Math.max(0, value)); setVolumeState(normalized)
    const player = audioPlayer.current
    if (player instanceof AudioSystem) player.setVolume(normalized)
  }, [])

  const setRadioTuning = useCallback((values: RadioTuningValues) => {
    const normalized = normalizeRadioTuning(values)
    radioTuningRef.current = normalized
    setRadioTuningState(normalized)
    const player = audioPlayer.current
    if (player instanceof AudioSystem) player.setRadioVoiceProfile(createRadioVoiceProfile(normalized))
  }, [])
  const resetRadioTuning = useCallback(() => setRadioTuning(DEFAULT_RADIO_TUNING), [setRadioTuning])
  const playRadioSample = useCallback(() => {
    const player = audioPlayer.current
    if (player instanceof AudioSystem) player.playPreview('f92-01')
  }, [])

  const showTransmissions = useCallback((ids: string[]) => setTransmissions(ids.map((id) => ({ id, text: resolveTransmissionText(id, transmissionTextById) }))), [transmissionTextById])
  const initialiseAudio = useCallback((): Promise<void> => {
    if (audioPlayer.current !== null) return Promise.resolve()
    if (audioInitialisation.current !== null) return audioInitialisation.current
    if (new URL(window.location.href).searchParams.get('e2e') === '1') {
      audioPlayer.current = new StubAudioSystem(); playbackController.current.setPlayer(audioPlayer.current); return Promise.resolve()
    }
    if (typeof window.AudioContext !== 'function') return Promise.resolve()
    const context = new window.AudioContext(); audioContext.current = context
    setVoiceContextProbe(() => context.state); logVoice('AudioContext created', `state=${context.state} sampleRate=${context.sampleRate}`)
    context.addEventListener('statechange', () => logVoice('AudioContext statechange', context.state))
    audioInitialisation.current = (async () => {
      if (context.state === 'suspended') { try { await context.resume(); logVoice('AudioContext resumed', `state=${context.state}`) } catch (error) { console.error('Could not resume audio context.', error) } }
      const buffers = await preloadTransmissions(manifest, context)
      const player = new AudioSystem(context, new BrowserHAL(context), buffers, createRadioVoiceProfile(radioTuningRef.current))
      player.setVolume(volume); audioPlayer.current = player
      playbackController.current.setPlayer(audioPlayer.current)
    })()
    return audioInitialisation.current
  }, [manifest, volume])
  const unlock = useCallback(() => { void initialiseAudio() }, [initialiseAudio])

  const resetPlayback = useCallback(() => {
    playbackController.current.cancel(); audioPlayer.current?.cancel?.()
    interactionLocked.current = false; setIsInteractionLocked(false); setIsPlaying(false)
  }, [])
  const powerOff = useCallback(() => {
    lifecycle.current += 1; disconnectPlayback.current?.cancel(); disconnectPlayback.current = null; resetPlayback(); setDeviceState('off'); setTransmissions([]); setLastDecision(null)
  }, [resetPlayback])
  const finishEnding = useCallback((run: number) => {
    if (run !== lifecycle.current) return
    setDeviceState('disconnecting')
    const playback = playRadioDisconnect(audioContext.current); disconnectPlayback.current = playback
    void playback.completion.then(() => { if (run === lifecycle.current) { disconnectPlayback.current = null; setDeviceState('ending') } })
  }, [])
  const drain = useCallback((ids: string[], run: number, onComplete: () => void) => {
    showTransmissions(ids); interactionLocked.current = ids.length > 0; setIsInteractionLocked(ids.length > 0); setIsPlaying(ids.length > 0)
    playbackController.current.drain(ids, () => {
      if (run !== lifecycle.current) return
      interactionLocked.current = false; setIsInteractionLocked(false); setIsPlaying(false); onComplete()
    })
  }, [showTransmissions])
  const progressAutomaticNodes = useCallback((initial: SessionState, run: number) => {
    const progress = collectAutomaticProgress(initial, chapter); setSessionState(progress.sessionState)
    drain(progress.transmissionIds, run, () => { if (progress.reachedEnding) finishEnding(run) })
  }, [chapter, drain, finishEnding])
  const powerOn = useCallback(() => {
    if (deviceState !== 'off' && deviceState !== 'ending') return
    const run = ++lifecycle.current
    resetPlayback(); setLastDecision(null); setTransmissions([]); setSessionState(createSession(chapter)); setDeviceState('booting')
    unlock()
    void (async () => {
      await new Promise<void>((resolve) => setTimeout(resolve, 500))
      await initialiseAudio()
      if (run !== lifecycle.current) return
      const fresh = createSession(chapter); const progress = collectAutomaticProgress(fresh, chapter)
      setSessionState(progress.sessionState); setDeviceState('playing')
      drain(progress.transmissionIds, run, () => { if (progress.reachedEnding) finishEnding(run) })
    })()
  }, [chapter, deviceState, drain, finishEnding, initialiseAudio, resetPlayback, unlock])
  const replay = useCallback(() => { if (deviceState === 'ending') powerOn() }, [deviceState, powerOn])
  const submitResponse = useCallback((text: string) => {
    if (interactionLocked.current || deviceState !== 'playing' || isPlaying || sessionState.complete) return
    const run = lifecycle.current; const result = classifyAndAdvance(text, sessionState, chapter)
    logVoice('engine decision', `input=${JSON.stringify(text)} intent=${result.classifierResult ?? 'null'} branch=${result.selectedBranch ?? '?'} → ${result.destinationNodeId ?? '?'}`)
    if (captureDiagnostics && result.selectedBranch !== undefined && result.destinationNodeId !== undefined) setLastDecision({ classifierResult: result.classifierResult ?? null, selectedBranch: result.selectedBranch, destinationNodeId: result.destinationNodeId })
    setSessionState(result.sessionState)
    drain(result.transmissionsToPlay, run, () => progressAutomaticNodes(result.sessionState, run))
  }, [captureDiagnostics, chapter, deviceState, drain, isPlaying, progressAutomaticNodes, sessionState])
  const currentNode = chapter.nodes[sessionState.currentNodeId]
  return { deviceState, sessionState, isPlaying, interactionLocked: isInteractionLocked, playbackState: isPlaying ? 'playing' : 'idle', currentNode, transmissions, transmissionIds: transmissions.map(({ id }) => id), transmissionText: transmissions.map(({ text }) => text).join('\n'), lastDecision, powerOn, powerOff, replay, submitResponse, radioTuning, setRadioTuning, volume, setVolume, playRadioSample, resetRadioTuning }
}
