import { describe, expect, it } from 'vitest'
import { classifyAndAdvance, validateChapter } from '../engine/narrativeEngine'
import { stationNineChapter, stationNineTransmissions } from './chapter-01'

describe('chapter-01', () => {
  it('is structurally valid for the narrative engine', () => {
    expect(validateChapter(stationNineChapter)).toEqual([])
  })

  it('maps every graph transmission ID to authored Station Nine dialogue', () => {
    const transmissionIds = new Set<string>()
    for (const node of Object.values(stationNineChapter.nodes)) {
      if (node.kind === 'dialogue' || node.kind === 'convergence') {
        node.transmissions.forEach((id) => transmissionIds.add(id))
      } else if (node.kind === 'choice') {
        transmissionIds.add(node.promptTransmissionId)
        node.branches.forEach(({ confirmationTransmissionId }) => {
          if (confirmationTransmissionId) transmissionIds.add(confirmationTransmissionId)
        })
        if (node.defaultBranch.clarificationTransmissionId) {
          transmissionIds.add(node.defaultBranch.clarificationTransmissionId)
        }
      } else {
        transmissionIds.add(node.transmissionId)
      }
    }

    expect(Object.keys(stationNineTransmissions).sort()).toEqual([...transmissionIds].sort())
    for (const id of transmissionIds) {
      expect(stationNineTransmissions[id]).toMatch(/[.?!”]$/)
      expect(stationNineTransmissions[id]).not.toContain(id)
    }
  })

  it('preserves the distinct conclusions for both endings', () => {
    expect(stationNineTransmissions['tx-20-at-sunrise-the-static-fades-but-one-small-light-stays-on'])
      .toBe('At sunrise, the static fades, but one small light stays on at Station Nine.')
    expect(stationNineTransmissions['tx-21-you-switch-off-the-radio-and-hear-one-last-click-from-the-road'])
      .toBe('You switch off the radio and hear one last click from the old road.')
  })

  it('takes an authored negative phrase rather than matching its positive word', () => {
    const state = { currentNodeId: 'choice-answer-the-call', branchHistory: [], seed: 1, complete: false }
    const result = classifyAndAdvance("no I won't answer", state, stationNineChapter)
    expect(result.classifierResult).toBe('decline-answer')
    expect(result.destinationNodeId).toBe('listening-path')
  })
})
