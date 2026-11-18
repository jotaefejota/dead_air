import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { classifyAndAdvance } from '../narrativeEngine'
import type {
  Chapter_Definition,
  ChoiceNode,
  IntentClassifier,
  SessionState,
} from '../types'

// Feature: dead-air-web-mvp, Property 8: Pluggable IntentClassifier is honoured
// **Validates: Requirements 3.7**

const branchIntentsArbitrary = fc.uniqueArray(
  fc.stringMatching(/^[a-z][a-z0-9-]{0,20}$/),
  { minLength: 1, maxLength: 5 },
)

function createChapter(branchIntents: string[]): Chapter_Definition {
  const endingNodes = Object.fromEntries(
    branchIntents.map((intent, index) => [
      `ending-${index}`,
      {
        id: `ending-${index}`,
        kind: 'ending' as const,
        transmissionId: `tx-${intent}`,
      },
    ]),
  )

  return {
    id: 'property-8-chapter',
    startNodeId: 'choice',
    nodes: {
      choice: {
        id: 'choice',
        kind: 'choice',
        promptTransmissionId: 'tx-prompt',
        branches: branchIntents.map((intent, index) => ({
          intents: [{ label: intent, keywords: [`keyword-${index}`] }],
          targetNodeId: `ending-${index}`,
        })),
        defaultBranch: { targetNodeId: 'default-ending' },
      },
      ...endingNodes,
      'default-ending': {
        id: 'default-ending',
        kind: 'ending',
        transmissionId: 'tx-default',
      },
    },
  }
}

const sessionAtChoice: SessionState = {
  currentNodeId: 'choice',
  branchHistory: [],
  seed: 0,
  complete: false,
}

describe('Property 8: Pluggable IntentClassifier is honoured', () => {
  it('selects the branch intended by an injected deterministic classifier', () => {
    fc.assert(
      fc.property(
        branchIntentsArbitrary,
        fc.string(),
        fc.nat(),
        (branchIntents, response, index) => {
          const chapter = createChapter(branchIntents)
          const choice = chapter.nodes.choice as ChoiceNode
          const intendedBranch = choice.branches[index % branchIntents.length]
          const classifier: IntentClassifier = () => intendedBranch.intents[0].label

          const result = classifyAndAdvance(
            response,
            sessionAtChoice,
            chapter,
            classifier,
          )

          expect(result.nextNode.id).toBe(intendedBranch.targetNodeId)
        },
      ),
      { numRuns: 100 },
    )
  })
})
