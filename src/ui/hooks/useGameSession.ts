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
  recoveryMessage: string | null
  currentNode: NarrativeNode
  transmissions: TransmissionDisplay[]
  transmissionIds: string[]
  transmissionText: string
  startSession: () => void
  submitResponse: (text: string) => void
}

export function resolveTransmissionText(
  transmissionId: string,
  transmissionTextById: Readonly<Record<string, string>>,
): string {
  return transmissionTextById[transmissionId] ?? transmissionId
}
/**
 * Coordinates the narrative session and starts browser audio from Begin's
 * user gesture. Text transmissions remain available while clips preload.
 */
export function useGameSession(
  chapter: Chapter_Definition,
  transmissionTextById: Readonly<Record<string, string>>,
): GameSession {
  const playbackController = useRef(new PlaybackController())
  const audioContext = useRef<AudioContext | null>(null)
  const audioPlayer = useRef<ITransmissionPlayer | null>(null)
  const [phase, setPhase] = useState<GamePhase>('start')
  const [sessionState, setSessionState] = useState<SessionState>(() => createSession(chapter))
  const [isPlaying, setIsPlaying] = useState(false)
  const [transmissions, setTransmissions] = useState<TransmissionDisplay[]>([])

  const showTransmissions = useCallback((ids: string[]) => {
    setTransmissions(ids.map((id) => ({ id, text: resolveTransmissionText(id, transmissionTextById) })))
  }, [transmissionTextById])

  const play = useCallback((ids: string[], onComplete: () => void) => {
    showTransmissions(ids)
    setIsPlaying(ids.length > 0)
    playbackController.current.drain(ids, () => {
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

  const initialiseAudio = useCallback(() => {
    if (audioPlayer.current !== null) {
      return
    }

    if (new URL(window.location.href).searchParams.get('e2e') === '1') {
      audioPlayer.current = new StubAudioSystem()
      playbackController.current.setPlayer(audioPlayer.current)
      return
    }

    if (typeof window.AudioContext !== 'function') {
      return
    }

    // startSession is invoked by Begin, preserving the user gesture browsers
    // require to create and resume an AudioContext.
    const context = new window.AudioContext()
    const buffers = new Map<string, AudioBuffer>()
    audioContext.current = context
    audioPlayer.current = new AudioSystem(context, new BrowserHAL(context), buffers)
    playbackController.current.setPlayer(audioPlayer.current)
    if (context.state === 'suspended') {
      void context.resume().catch((error: unknown) => {
        console.error('Could not resume audio context.', error)
      })
    }

    void preloadTransmissions(transmissionManifest as TransmissionManifest, context).then((loadedBuffers) => {
      loadedBuffers.forEach((buffer, id) => buffers.set(id, buffer))
    })
  }, [])

  const startSession = useCallback(() => {
    initialiseAudio()
    const newSession = createSession(chapter)
    setPhase('mic-prompt')
    setSessionState(newSession)
    setTransmissions([])
    setPhase('playing')
    progressAutomaticNodes(newSession)
  }, [chapter, initialiseAudio, progressAutomaticNodes])

  const submitResponse = useCallback((text: string) => {
    if (phase !== 'playing' || isPlaying || sessionState.complete) {
      return
    }

    const result = classifyAndAdvance(text, sessionState, chapter)
    setSessionState(result.sessionState)
    play(result.transmissionsToPlay, () => progressAutomaticNodes(result.sessionState))
  }, [chapter, isPlaying, phase, play, progressAutomaticNodes, sessionState])

  const currentNode = chapter.nodes[sessionState.currentNodeId]
  const transmissionIds = transmissions.map(({ id }) => id)

  return {
    phase,
    sessionState,
    inputMode: 'text',
    pttPhase: 'idle',
    isPlaying,
    recoveryMessage: null,
    currentNode,
    transmissions,
    transmissionIds,
    transmissionText: transmissions.map(({ text }) => text).join('\n'),
    startSession,
    submitResponse,
  }
}
