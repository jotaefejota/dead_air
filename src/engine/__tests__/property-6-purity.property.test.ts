import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { classifyAndAdvance } from '../narrativeEngine'
import type { Chapter_Definition, SessionState } from '../types'

// Feature: dead-air-web-mvp, Property 6: Response evaluation is a pure function

const chapterArbitrary = fc
  .record({
    chapterId: fc.string({ minLength: 1, maxLength: 30 }),
    promptTransmissionId: fc.string({ minLength: 1, maxLength: 30 }),
    intentLabel: fc.string({ minLength: 1, maxLength: 30 }),
    keyword: fc.string({ minLength: 1, maxLength: 30 }),
    confirmationTransmissionId: fc.option(fc.string({ minLength: 1, maxLength: 30 }), {
      nil: undefined,
    }),
    clarificationTransmissionId: fc.option(fc.string({ minLength: 1, maxLength: 30 }), {
      nil: undefined,
    }),
    matchedTransmissionId: fc.string({ minLength: 1, maxLength: 30 }),
    defaultTransmissionId: fc.string({ minLength: 1, maxLength: 30 }),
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
            confirmationTransmissionId: values.confirmationTransmissionId,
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

const sessionArbitrary = fc
  .record({
    branchHistory: fc.array(fc.string({ minLength: 1, maxLength: 30 }), {
      maxLength: 5,
    }),
    seed: fc.integer(),
    complete: fc.boolean(),
  })
  .map<SessionState>((values) => ({
    currentNodeId: 'choice',
    ...values,
  }))

describe('Property 6: response evaluation is a pure function', () => {
  /** Validates: Requirements 3.6 */
  it('returns structurally equal results for identical inputs', () => {
    fc.assert(
      fc.property(
        chapterArbitrary,
        sessionArbitrary,
        fc.string(),
        (chapter, session, response) => {
          const firstResult = classifyAndAdvance(response, session, chapter)
          const secondResult = classifyAndAdvance(response, session, chapter)

          expect(secondResult).toEqual(firstResult)
        },
      ),
      { numRuns: 100 },
    )
  })
})
