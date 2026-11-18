import { useCallback, useRef, useState } from 'react'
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

/**
 * Converts placeholder transmission ids into text that can be rendered before
 * authored captions and audio assets are introduced.
 */
export function toReadableTransmissionText(transmissionId: string): string {
  return transmissionId
    .replace(/^tx-\d+-/, '')
    .replace(/^tx-placeholder-?/, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

/**
 * Coordinates the text-only narrative session. Audio, speech recognition, and
 * push-to-talk are intentionally absent from this milestone.
 */
export function useGameSession(chapter: Chapter_Definition): GameSession {
  const playbackController = useRef(new PlaybackController())
  const [phase, setPhase] = useState<GamePhase>('start')
  const [sessionState, setSessionState] = useState<SessionState>(() => createSession(chapter))
  const [isPlaying, setIsPlaying] = useState(false)
  const [transmissions, setTransmissions] = useState<TransmissionDisplay[]>([])

  const showTransmissions = useCallback((ids: string[]) => {
    setTransmissions(ids.map((id) => ({ id, text: toReadableTransmissionText(id) })))
  }, [])

  const play = useCallback((ids: string[], onComplete: () => void) => {
    showTransmissions(ids)
    setIsPlaying(true)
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

  const startSession = useCallback(() => {
    const newSession = createSession(chapter)
    setPhase('mic-prompt')
    setSessionState(newSession)
    setTransmissions([])
    setPhase('playing')
    progressAutomaticNodes(newSession)
  }, [chapter, progressAutomaticNodes])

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
