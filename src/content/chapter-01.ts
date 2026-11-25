import sourceChapter from '../../narrative/01 Frecuencia92/frecuencia-92-capitulo.json'
import sourceDialogues from '../../narrative/01 Frecuencia92/frecuencia-92-dialogos.json'
import sourceEffects from '../../narrative/01 Frecuencia92/frecuencia-92-efectos.json'
import sourceNotes from '../../narrative/01 Frecuencia92/frecuencia-92-notas.json'
import type { Chapter_Definition, ChoiceNode } from '../engine/types'

type Dialogue = {
  speaker: string
  text: string
  delivery: string
}
type EffectCatalog = Record<string, { description: string }>

function freeze<T>(value: T): Readonly<T> {
  return Object.freeze(value)
}

const identitySource = sourceChapter.nodes['choice-identity'] as ChoiceNode
const identityAdapter: ChoiceNode = freeze({
  ...identitySource,
  defaultBranch: freeze({ targetNodeId: identitySource.defaultBranch.targetNodeId }),
})

/**
 * Read-only adapter over the approved Frecuencia 92 source files. The sole
 * adaptation omits the identity default clarification because f92-08 is the
 * dialogue at the default destination and must therefore play only once.
 */
export const frecuencia92Chapter: Chapter_Definition = freeze({
  id: sourceChapter.id,
  startNodeId: sourceChapter.startNodeId,
  nodes: freeze({
    ...sourceChapter.nodes,
    'choice-identity': identityAdapter,
  }) as Chapter_Definition['nodes'],
})

export const frecuencia92Transmissions: Readonly<Record<string, string>> = freeze(
  Object.fromEntries(Object.entries(sourceDialogues as Record<string, Dialogue>)
    .map(([id, dialogue]) => [id, dialogue.text])),
)
/** Source dialogue metadata remains available to presentation without entering narration. */
export const frecuencia92DialogueMetadata: Readonly<Record<string, Readonly<Pick<Dialogue, 'speaker' | 'delivery'>>>> = freeze(
  Object.fromEntries(Object.entries(sourceDialogues as Record<string, Dialogue>)
    .map(([id, dialogue]) => [id, freeze({ speaker: dialogue.speaker, delivery: dialogue.delivery })])),
)
export const frecuencia92CuesByTransmission: Readonly<Record<string, readonly string[]>> = freeze(
  sourceEffects.cuesByTransmission,
)
export const frecuencia92Effects: Readonly<EffectCatalog> = freeze(sourceEffects.effects)
export const frecuencia92Notes = freeze(sourceNotes)

// Keep the established module exports stable while Chapter 01 consumes V2.
export const stationNineChapter = frecuencia92Chapter
export const stationNineTransmissions = frecuencia92Transmissions
