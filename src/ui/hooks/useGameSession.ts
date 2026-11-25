import { useCallback, useRef, useState } from 'react'
import { AudioSystem, preloadTransmissions, type ITransmissionPlayer, type TransmissionManifest } from '../../audio/AudioSystem'
import { StubAudioSystem } from '../../audio/StubAudioSystem'
import transmissionManifest from '../../audio/transmissions.json'
import { BrowserHAL } from '../../hal/BrowserHAL'
import {
  advanceAuto,
  classifyAndAdvance,
  createSession,
} from '../../engine/narrativeEngine'
import type {
  Chapter_Definition,
  NarrativeNode,
  SessionState,
} from '../../engine/types'
import { PlaybackController } from '../playback/PlaybackController'

export type GamePhase = 'start' | 'mic-prompt' | 'playing' | 'end'
export type TextInputMode = 'text'
export type IdlePTTPhase = 'idle'

export interface TransmissionDisplay {
  id: string
  text: string
}
export interface DecisionDiagnostic {
  classifierResult: string | null
  selectedBranch: string | 'DefaultBranch'
  destinationNodeId: string
}

interface AutomaticProgress {
  sessionState: SessionState
  transmissionIds: string[]
  reachedEnding: boolean
}

function collectAutomaticProgress(
  initialSession: SessionState,
  chapter: Chapter_Definition,
): AutomaticProgress {
  let session = initialSession
  const transmissionIds: string[] = []

  while (true) {
    const node = chapter.nodes[session.currentNodeId]
    if (node.kind === 'choice') {
      transmissionIds.push(node.promptTransmissionId)
      return { sessionState: session, transmissionIds, reachedEnding: false }
    }

    if (node.kind === 'ending') {
      transmissionIds.push(node.transmissionId)
      return { sessionState: session, transmissionIds, reachedEnding: true }
    }

    const result = advanceAuto(session, chapter)
    transmissionIds.push(...result.transmissionsToPlay)
    session = result.sessionState
  }
}

export interface GameSession {
  phase: GamePhase
  sessionState: SessionState
  inputMode: TextInputMode
  pttPhase: IdlePTTPhase
  isPlaying: boolean
  interactionLocked: boolean
  playbackState: 'idle' | 'playing'
  recoveryMessage: string | null
  currentNode: NarrativeNode
  transmissions: TransmissionDisplay[]
  transmissionIds: string[]
  transmissionText: string
  lastDecision: DecisionDiagnostic | null
  startSession: () => void
  beginPlaying: () => void
  submitResponse: (text: string) => void
}

export function resolveTransmissionText(
  transmissionId: string,
  transmissionTextById: Readonly<Record<string, string>>,
): string {
  const text = transmissionTextById[transmissionId]
  if (text === undefined) throw new Error(`Missing dialogue for transmission "${transmissionId}".`)
  return text
}
/**
 * Coordinates the narrative session and starts browser audio from Begin's
 * user gesture. Text transmissions remain available while clips preload.
 */
export function useGameSession(
  chapter: Chapter_Definition,
  transmissionTextById: Readonly<Record<string, string>>,
  captureDiagnostics = false,
): GameSession {
  const playbackController = useRef(new PlaybackController())
  const audioContext = useRef<AudioContext | null>(null)
  const audioPlayer = useRef<ITransmissionPlayer | null>(null)
  const audioInitialisation = useRef<Promise<void> | null>(null)
  const interactionLocked = useRef(false)
  const [phase, setPhase] = useState<GamePhase>('start')
  const [sessionState, setSessionState] = useState<SessionState>(() => createSession(chapter))
  const [isPlaying, setIsPlaying] = useState(false)
  const [isInteractionLocked, setIsInteractionLocked] = useState(false)
  const [transmissions, setTransmissions] = useState<TransmissionDisplay[]>([])
  const [lastDecision, setLastDecision] = useState<DecisionDiagnostic | null>(null)

  const showTransmissions = useCallback((ids: string[]) => {
    setTransmissions(ids.map((id) => ({ id, text: resolveTransmissionText(id, transmissionTextById) })))
  }, [transmissionTextById])

  const play = useCallback((ids: string[], onComplete: () => void) => {
    showTransmissions(ids)
    interactionLocked.current = ids.length > 0
    setIsInteractionLocked(ids.length > 0)
    setIsPlaying(ids.length > 0)
    playbackController.current.drain(ids, () => {
      interactionLocked.current = false
      setIsInteractionLocked(false)
      setIsPlaying(false)
      onComplete()
    })
  }, [showTransmissions])

  const progressAutomaticNodes = useCallback((initialSession: SessionState) => {
    const progress = collectAutomaticProgress(initialSession, chapter)
    setSessionState(progress.sessionState)
    play(progress.transmissionIds, () => {
      if (progress.reachedEnding) {
        setPhase('end')
      }
    })
  }, [chapter, play])

  const initialiseAudio = useCallback((): Promise<void> | null => {
    if (audioPlayer.current !== null) return null
    if (audioInitialisation.current !== null) return audioInitialisation.current
    if (new URL(window.location.href).searchParams.get('e2e') === '1') {
      audioPlayer.current = new StubAudioSystem()
      playbackController.current.setPlayer(audioPlayer.current)
      return null
    }
    if (typeof window.AudioContext !== 'function') return null
    // Create and resume within Begin's gesture. Do not install the real player
    // until every preload settles, preventing the opening from seeing an empty cache.
    const context = new window.AudioContext()
    audioContext.current = context
    audioInitialisation.current = (async () => {
      if (context.state === 'suspended') {
        try { await context.resume() } catch (error) { console.error('Could not resume audio context.', error) }
      }
      const buffers = await preloadTransmissions(transmissionManifest as TransmissionManifest, context)
      audioPlayer.current = new AudioSystem(context, new BrowserHAL(context), buffers)
      playbackController.current.setPlayer(audioPlayer.current)
    })()
    return audioInitialisation.current
  }, [])
  const beginPlaying = useCallback(() => {
    const newSession = createSession(chapter)
    const progress = collectAutomaticProgress(newSession, chapter)
    const finishOpening = () => playbackController.current.drain(progress.transmissionIds, () => {
      interactionLocked.current = false
      setIsInteractionLocked(false)
      setIsPlaying(false)
      if (progress.reachedEnding) setPhase('end')
    })
    setPhase('playing')
    setSessionState(progress.sessionState)
    showTransmissions(progress.transmissionIds)
    interactionLocked.current = progress.transmissionIds.length > 0
    setIsInteractionLocked(progress.transmissionIds.length > 0)
    setIsPlaying(progress.transmissionIds.length > 0)
    const ready = initialiseAudio()
    if (ready === null) finishOpening()
    else void ready.then(finishOpening)
  }, [chapter, initialiseAudio, showTransmissions])

  const startSession = useCallback(() => {
    interactionLocked.current = false
    setIsInteractionLocked(false)
    setIsPlaying(false)
    setLastDecision(null)
    setPhase('mic-prompt')
  }, [])
  const submitResponse = useCallback((text: string) => {
    if (interactionLocked.current || phase !== 'playing' || isPlaying || sessionState.complete) {
      return
    }

    const result = classifyAndAdvance(text, sessionState, chapter)
    if (captureDiagnostics && result.selectedBranch !== undefined && result.destinationNodeId !== undefined) {
      setLastDecision({
        classifierResult: result.classifierResult ?? null,
        selectedBranch: result.selectedBranch,
        destinationNodeId: result.destinationNodeId,
      })
    }
    setSessionState(result.sessionState)
    play(result.transmissionsToPlay, () => progressAutomaticNodes(result.sessionState))
  }, [captureDiagnostics, chapter, isPlaying, phase, play, progressAutomaticNodes, sessionState])

  const currentNode = chapter.nodes[sessionState.currentNodeId]
  const transmissionIds = transmissions.map(({ id }) => id)

  return {
    phase,
    sessionState,
    inputMode: 'text',
    pttPhase: 'idle',
    isPlaying,
    interactionLocked: isInteractionLocked,
    playbackState: isPlaying ? 'playing' : 'idle',
    recoveryMessage: null,
    currentNode,
    transmissions,
    transmissionIds,
    transmissionText: transmissions.map(({ text }) => text).join('\n'),
    lastDecision,
    startSession,
    beginPlaying,
    submitResponse,
  }
}
