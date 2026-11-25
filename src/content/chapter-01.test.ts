import { describe, expect, it } from 'vitest'
import sourceChapter from '../../narrative/01 Frecuencia92/frecuencia-92-capitulo.json'
import sourceDialogues from '../../narrative/01 Frecuencia92/frecuencia-92-dialogos.json'
import sourceEffects from '../../narrative/01 Frecuencia92/frecuencia-92-efectos.json'
import sourceNotes from '../../narrative/01 Frecuencia92/frecuencia-92-notas.json'
import { advanceAuto, classifyAndAdvance, createSession, validateChapter } from '../engine/narrativeEngine'
import {
  frecuencia92Chapter,
  frecuencia92DialogueMetadata,
  frecuencia92CuesByTransmission,
  frecuencia92Effects,
  frecuencia92Notes,
  frecuencia92Transmissions,
} from './chapter-01'

function reachableEndings(): Set<string> {
  const endings = new Set<string>()
  const pending = [frecuencia92Chapter.startNodeId]
  const visited = new Set<string>()
  while (pending.length > 0) {
    const id = pending.pop()
    if (id === undefined || visited.has(id)) continue
    visited.add(id)
    const node = frecuencia92Chapter.nodes[id]
    if (node.kind === 'ending') {
      endings.add(id)
    } else if (node.kind === 'choice') {
      pending.push(...node.branches.map((branch) => branch.targetNodeId), node.defaultBranch.targetNodeId)
    } else {
      pending.push(node.nextNodeId)
    }
  }
  return endings
}

describe('Frecuencia 92 source adapter', () => {
  it('preserves the approved source fields and presentation maps', () => {
    expect(frecuencia92Chapter.id).toBe(sourceChapter.id)
    expect(frecuencia92Chapter.startNodeId).toBe(sourceChapter.startNodeId)
    expect(frecuencia92Transmissions).toEqual(Object.fromEntries(
      Object.entries(sourceDialogues).map(([id, dialogue]) => [id, dialogue.text]),
    ))
    expect(frecuencia92DialogueMetadata).toEqual(Object.fromEntries(
      Object.entries(sourceDialogues).map(([id, dialogue]) => [id, {
        speaker: dialogue.speaker,
        delivery: dialogue.delivery,
      }]),
    ))
    expect(frecuencia92CuesByTransmission).toEqual(sourceEffects.cuesByTransmission)
    expect(frecuencia92Effects).toEqual(sourceEffects.effects)
    expect(frecuencia92Notes).toEqual(sourceNotes)
    for (const [id, sourceNode] of Object.entries(sourceChapter.nodes)) {
      const adaptedNode = frecuencia92Chapter.nodes[id]
      if (id === 'choice-identity') continue
      expect(adaptedNode).toEqual(sourceNode)
    }
  })

  it('applies only the approved identity default adaptation', () => {
    const sourceIdentity = sourceChapter.nodes['choice-identity']
    const adaptedIdentity = frecuencia92Chapter.nodes['choice-identity']
    expect(adaptedIdentity).toEqual({
      ...sourceIdentity,
      defaultBranch: { targetNodeId: 'identity-help' },
    })
    expect(sourceIdentity.defaultBranch.clarificationTransmissionId).toBe('f92-08')
    expect(frecuencia92Chapter.nodes['identity-help']).toMatchObject({ transmissions: ['f92-08'] })
  })

  it('resolves every graph transmission and cue reference from the source maps', () => {
    const transmissionIds = new Set<string>()
    for (const node of Object.values(frecuencia92Chapter.nodes)) {
      if (node.kind === 'dialogue' || node.kind === 'convergence') {
        node.transmissions.forEach((id) => transmissionIds.add(id))
      } else if (node.kind === 'choice') {
        transmissionIds.add(node.promptTransmissionId)
        node.branches.forEach((branch) => branch.confirmationTransmissionId && transmissionIds.add(branch.confirmationTransmissionId))
        if (node.defaultBranch.clarificationTransmissionId) transmissionIds.add(node.defaultBranch.clarificationTransmissionId)
      } else transmissionIds.add(node.transmissionId)
    }
    expect([...transmissionIds].sort()).toEqual(Object.keys(frecuencia92Transmissions).sort())
    for (const cues of Object.values(frecuencia92CuesByTransmission)) {
      for (const cueId of cues) expect(frecuencia92Effects[cueId]).toBeDefined()
    }
  })

  it('has the complete valid graph and both reachable endings', () => {
    expect(validateChapter(frecuencia92Chapter)).toEqual([])
    const choices = Object.values(frecuencia92Chapter.nodes).filter((node) => node.kind === 'choice')
    expect(choices).toHaveLength(4)
    expect(sourceNotes.primaryChoices).toEqual(['choice-route', 'choice-search', 'choice-escape'])
    expect(choices.filter((node) => sourceNotes.primaryChoices.includes(node.id)).map((node) => node.id))
      .toEqual(sourceNotes.primaryChoices)
    expect(frecuencia92Chapter.nodes['choice-identity']).toMatchObject({ kind: 'choice' })
    expect(frecuencia92Chapter.nodes['identity-future']).toMatchObject({ nextNodeId: 'converge-mission' })
    expect(frecuencia92Chapter.nodes['identity-help']).toMatchObject({ nextNodeId: 'converge-mission' })
    expect([...reachableEndings()].sort()).toEqual(['ending-garden', 'ending-inside'])
  })

  it('takes identity defaults without duplicate f92-08 clarification playback', () => {
    const choice = { ...createSession(frecuencia92Chapter, 1), currentNodeId: 'choice-identity' }
    const selected = classifyAndAdvance('unmatched response', choice, frecuencia92Chapter)
    expect(selected).toMatchObject({
      destinationNodeId: 'identity-help',
      selectedBranch: 'DefaultBranch',
      transmissionsToPlay: [],
    })
    const progressed = advanceAuto(selected.sessionState, frecuencia92Chapter)
    expect(progressed.transmissionsToPlay).toEqual(['f92-08'])
    expect([...selected.transmissionsToPlay, ...progressed.transmissionsToPlay]).toEqual(['f92-08'])
  })
})
