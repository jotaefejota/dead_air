import { describe, expect, it } from 'vitest'
import {
  advanceAuto,
  classifyAndAdvance,
  createSession,
  validateChapter,
} from '../narrativeEngine'
import type { Chapter_Definition, ChoiceNode, SessionState } from '../types'

const chapter: Chapter_Definition = {
  id: 'test-chapter',
  startNodeId: 'opening',
  nodes: {
    opening: {
      id: 'opening',
      kind: 'dialogue',
      transmissions: ['tx-opening-1', 'tx-opening-2'],
      nextNodeId: 'choice',
    },
    choice: {
      id: 'choice',
      kind: 'choice',
      promptTransmissionId: 'tx-choice-prompt',
      branches: [
        {
          intents: [{ label: 'agree', keywords: ['yes'] }],
          targetNodeId: 'convergence',
          confirmationTransmissionId: 'tx-confirm-agree',
        },
      ],
      defaultBranch: {
        targetNodeId: 'default-ending',
        clarificationTransmissionId: 'tx-clarify',
      },
    },
    convergence: {
      id: 'convergence',
      kind: 'convergence',
      transmissions: ['tx-convergence'],
      nextNodeId: 'matched-ending',
    },
    'matched-ending': {
      id: 'matched-ending',
      kind: 'ending',
      transmissionId: 'tx-matched-ending',
    },
    'default-ending': {
      id: 'default-ending',
      kind: 'ending',
      transmissionId: 'tx-default-ending',
    },
  },
}

function sessionAt(currentNodeId: string): SessionState {
  return {
    currentNodeId,
    branchHistory: [],
    seed: 17,
    complete: false,
  }
}

describe('Narrative Engine', () => {
  it('creates the correct initial session state', () => {
    expect(createSession(chapter, 42)).toEqual({
      currentNodeId: 'opening',
      branchHistory: [],
      seed: 42,
      complete: false,
    })
  })

  it('takes the branch associated with a matched intent', () => {
    const result = classifyAndAdvance('yes', sessionAt('choice'), chapter)

    expect(result.nextNode.id).toBe('convergence')
    expect(result.transmissionsToPlay).toEqual(['tx-confirm-agree'])
    expect(result.sessionState.currentNodeId).toBe('convergence')
  })

  it('takes the default branch when the classifier returns null', () => {
    const result = classifyAndAdvance(
      'unrecognized response',
      sessionAt('choice'),
      chapter,
      () => null,
    )

    expect(result.nextNode.id).toBe('default-ending')
    expect(result.sessionState.currentNodeId).toBe('default-ending')
  })

  it('queues the clarification transmission when taking the default branch', () => {
    const result = classifyAndAdvance('anything', sessionAt('choice'), chapter, () => null)

    expect(result.transmissionsToPlay).toEqual(['tx-clarify'])
  })

  it('auto-advances dialogue nodes with all of their transmissions', () => {
    const result = advanceAuto(sessionAt('opening'), chapter)

    expect(result.nextNode.id).toBe('choice')
    expect(result.transmissionsToPlay).toEqual(['tx-opening-1', 'tx-opening-2'])
    expect(result.sessionState.currentNodeId).toBe('choice')
  })

  it('auto-advances convergence nodes', () => {
    const result = advanceAuto(sessionAt('convergence'), chapter)

    expect(result.nextNode.id).toBe('matched-ending')
    expect(result.transmissionsToPlay).toEqual(['tx-convergence'])
  })

  it('marks the session complete when an ending node is reached', () => {
    const result = classifyAndAdvance('anything', sessionAt('choice'), chapter, () => null)

    expect(result.sessionState.complete).toBe(true)
  })

  it('reports an error when a default branch targets its own choice node', () => {
    const choiceNode = chapter.nodes.choice as ChoiceNode
    const selfLoopingChapter: Chapter_Definition = {
      ...chapter,
      nodes: {
        ...chapter.nodes,
        choice: {
          ...choiceNode,
          defaultBranch: { targetNodeId: 'choice' },
        },
      },
    }

    expect(validateChapter(selfLoopingChapter)).not.toEqual([])
  })
})
