import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { classifyAndAdvance } from '../narrativeEngine'
import type { Chapter_Definition, SessionState } from '../types'

// Feature: dead-air-web-mvp, Property 5: Ending node locks the session for any input
// **Validates: Requirements 2.4, 9.3**

const chapter: Chapter_Definition = {
  id: 'ending-lock-chapter',
  startNodeId: 'ending',
  nodes: {
    ending: {
      id: 'ending',
      kind: 'ending',
      transmissionId: 'tx-ending',
    },
  },
}

function endingSession(): SessionState {
  return {
    currentNodeId: 'ending',
    branchHistory: [],
    seed: 0,
    complete: false,
  }
}

describe('Property 5: ending node locks the session', () => {
  it('marks the session complete for every player response', () => {
    fc.assert(
      fc.property(fc.string(), (response) => {
        const result = classifyAndAdvance(response, endingSession(), chapter)

        expect(result.sessionState.complete).toBe(true)
      }),
      { numRuns: 100 },
    )
  })
})
