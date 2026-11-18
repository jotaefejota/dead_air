import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { validateChapter } from '../narrativeEngine'
import type { Chapter_Definition } from '../types'

// Feature: dead-air-web-mvp, Property 10: DefaultBranch never targets its own ChoiceNode
// **Validates: Requirements 3.5, 3.11**

describe('Property 10: DefaultBranch never targets its own ChoiceNode', () => {
  it('reports an error for every chapter with a self-looping default branch', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 50 }), (chapterId) => {
        const chapter: Chapter_Definition = {
          id: chapterId,
          startNodeId: 'choice',
          nodes: {
            choice: {
              id: 'choice',
              kind: 'choice',
              promptTransmissionId: 'tx-prompt',
              branches: [],
              defaultBranch: { targetNodeId: 'choice' },
            },
            ending: {
              id: 'ending',
              kind: 'ending',
              transmissionId: 'tx-ending',
            },
          },
        }

        expect(validateChapter(chapter)).not.toHaveLength(0)
      }),
      { numRuns: 100 },
    )
  })
})
