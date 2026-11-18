import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { classifyAndAdvance } from '../narrativeEngine'
import type {
  Chapter_Definition,
  ChoiceNode,
  IntentClassifier,
  SessionState,
} from '../types'

// Feature: dead-air-web-mvp, Property 2: Intent match selects the correct branch

const branchLabelsArbitrary = fc.uniqueArray(
  fc.string({ minLength: 1, maxLength: 24 }),
  { minLength: 1, maxLength: 5 },
)

function makeChapter(branchLabels: string[]): Chapter_Definition {
  const branchNodes = Object.fromEntries(
    branchLabels.map((_label, index) => [
      `ending-${index}`,
      {
        id: `ending-${index}`,
        kind: 'ending' as const,
        transmissionId: `tx-ending-${index}`,
      },
    ]),
  )

  return {
    id: 'property-2-chapter',
    startNodeId: 'choice',
    nodes: {
      choice: {
        id: 'choice',
        kind: 'choice',
        promptTransmissionId: 'tx-prompt',
        branches: branchLabels.map((label, index) => ({
          intents: [{ label, keywords: [`keyword-${index}`] }],
          targetNodeId: `ending-${index}`,
        })),
        defaultBranch: { targetNodeId: 'default-ending' },
      },
      ...branchNodes,
      'default-ending': {
        id: 'default-ending',
        kind: 'ending',
        transmissionId: 'tx-default-ending',
      },
    },
  }
}

function sessionAtChoice(): SessionState {
  return {
    currentNodeId: 'choice',
    branchHistory: [],
    seed: 0,
    complete: false,
  }
}

describe('Property 2: Intent match selects the correct branch', () => {
  /** Validates: Requirements 3.1, 3.2 */
  it('advances to the target of every classifier-matched branch', () => {
    fc.assert(
      fc.property(
        branchLabelsArbitrary,
        fc.string(),
        fc.nat(),
        (branchLabels, response, arbitraryIndex) => {
          const chapter = makeChapter(branchLabels)
          const branchIndex = arbitraryIndex % branchLabels.length
          const choice = chapter.nodes.choice as ChoiceNode
          const selectedBranch = choice.branches[branchIndex]
          const classifier: IntentClassifier = () => selectedBranch.intents[0].label

          const result = classifyAndAdvance(
            response,
            sessionAtChoice(),
            chapter,
            classifier,
          )

          expect(result.nextNode.id).toBe(selectedBranch.targetNodeId)
        },
      ),
      { numRuns: 100 },
    )
  })
})
