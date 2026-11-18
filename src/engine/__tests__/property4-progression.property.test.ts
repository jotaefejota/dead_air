import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { classifyAndAdvance } from '../narrativeEngine'
import type { Chapter_Definition, ChoiceNode, EndingNode } from '../types'

// Feature: dead-air-web-mvp, Property 4: Every player response results in progression

const chapterArbitrary = fc
  .array(
    fc.record({
      label: fc.string({ minLength: 1, maxLength: 20 }),
      keyword: fc.string({ minLength: 1, maxLength: 20 }),
    }),
    { minLength: 1, maxLength: 5 },
  )
  .map((intentDefinitions): Chapter_Definition => {
    const branches = intentDefinitions.map((intent, index) => ({
      intents: [{ label: intent.label, keywords: [intent.keyword] }],
      targetNodeId: `ending-${index}`,
    }))
    const endingNodes = Object.fromEntries(
      intentDefinitions.map((_, index) => [
        `ending-${index}`,
        {
          id: `ending-${index}`,
          kind: 'ending' as const,
          transmissionId: `tx-ending-${index}`,
        } satisfies EndingNode,
      ]),
    )

    return {
      id: 'generated-chapter',
      startNodeId: 'choice',
      nodes: {
        choice: {
          id: 'choice',
          kind: 'choice',
          promptTransmissionId: 'tx-prompt',
          branches,
          defaultBranch: { targetNodeId: 'default-ending' },
        } satisfies ChoiceNode,
        ...endingNodes,
        'default-ending': {
          id: 'default-ending',
          kind: 'ending',
          transmissionId: 'tx-default-ending',
        },
      },
    }
  })

describe('Property 4: every player response results in progression', () => {
  it('returns a node that exists in the chapter for arbitrary chapters and responses', () => {
    fc.assert(
      fc.property(chapterArbitrary, fc.string(), (chapter, response) => {
        const result = classifyAndAdvance(
          response,
          {
            currentNodeId: 'choice',
            branchHistory: [],
            seed: 0,
            complete: false,
          },
          chapter,
        )

        expect(chapter.nodes[result.nextNode.id]).toBeDefined()
      }),
      { numRuns: 100 },
    )
  })
})
