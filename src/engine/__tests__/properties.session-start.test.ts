import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { createSession } from '../narrativeEngine'
import type { Chapter_Definition } from '../types'

// Feature: dead-air-web-mvp, Property 1: Session always starts at the chapter's beginning node
// **Validates: Requirements 2.3, 9.2**

const validChapterArbitrary: fc.Arbitrary<Chapter_Definition> = fc.record({
  id: fc.string({ minLength: 1 }),
  openingTransmissionId: fc.string({ minLength: 1 }),
  endingTransmissionId: fc.string({ minLength: 1 }),
}).map(({ id, openingTransmissionId, endingTransmissionId }) => ({
  id,
  startNodeId: 'opening',
  nodes: {
    opening: {
      id: 'opening',
      kind: 'dialogue' as const,
      transmissions: [openingTransmissionId],
      nextNodeId: 'ending',
    },
    ending: {
      id: 'ending',
      kind: 'ending' as const,
      transmissionId: endingTransmissionId,
    },
  },
}))

describe('Property 1: Session starts at the chapter beginning node', () => {
  it('initializes every valid chapter at its start node', () => {
    fc.assert(
      fc.property(validChapterArbitrary, (chapter) => {
        const session = createSession(chapter)

        expect(session.currentNodeId).toBe(chapter.startNodeId)
        expect(session.branchHistory).toEqual([])
        expect(session.complete).toBe(false)
      }),
      { numRuns: 100 },
    )
  })
})
