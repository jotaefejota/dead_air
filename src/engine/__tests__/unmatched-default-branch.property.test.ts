import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { classifyAndAdvance } from '../narrativeEngine'
import type { Chapter_Definition, ChoiceNode, SessionState } from '../types'

// Feature: dead-air-web-mvp, Property 3: Unmatched intent takes DefaultBranch
// Validates: Requirements 3.3, 3.4

describe('Property 3: unmatched intent takes DefaultBranch', () => {
  it('uses the default branch for every valid generated chapter and response', () => {
    const chapterArbitrary = fc
      .record({
        chapterId: fc.string(),
        promptTransmissionId: fc.string(),
        intentLabel: fc.string(),
        keyword: fc.string({ minLength: 1 }),
        clarificationTransmissionId: fc.option(fc.string(), { nil: undefined }),
        defaultTransmissionId: fc.string(),
        matchedTransmissionId: fc.string(),
      })
      .map<Chapter_Definition>((values) => ({
        id: values.chapterId,
        startNodeId: 'choice',
        nodes: {
          choice: {
            id: 'choice',
            kind: 'choice',
            promptTransmissionId: values.promptTransmissionId,
            branches: [
              {
                intents: [{ label: values.intentLabel, keywords: [values.keyword] }],
                targetNodeId: 'matched-ending',
              },
            ],
            defaultBranch: {
              targetNodeId: 'default-ending',
              clarificationTransmissionId: values.clarificationTransmissionId,
            },
          },
          'matched-ending': {
            id: 'matched-ending',
            kind: 'ending',
            transmissionId: values.matchedTransmissionId,
          },
          'default-ending': {
            id: 'default-ending',
            kind: 'ending',
            transmissionId: values.defaultTransmissionId,
          },
        },
      }))

    fc.assert(
      fc.property(chapterArbitrary, fc.string(), (chapter, response) => {
        const session: SessionState = {
          currentNodeId: 'choice',
          branchHistory: [],
          seed: 0,
          complete: false,
        }

        const result = classifyAndAdvance(response, session, chapter, () => null)

        expect(result.nextNode.id).toBe(
          (chapter.nodes.choice as ChoiceNode).defaultBranch.targetNodeId,
        )
      }),
      { numRuns: 100 },
    )
  })
})
