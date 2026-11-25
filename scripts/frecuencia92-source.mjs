import sourceChapter from '../narrative/01 Frecuencia92/frecuencia-92-capitulo.json' with { type: 'json' };
import sourceDialogues from '../narrative/01 Frecuencia92/frecuencia-92-dialogos.json' with { type: 'json' };
import sourceEffects from '../narrative/01 Frecuencia92/frecuencia-92-efectos.json' with { type: 'json' };
import sourceNotes from '../narrative/01 Frecuencia92/frecuencia-92-notas.json' with { type: 'json' };

/**
 * Read-only Node adapter for the approved Frecuencia 92 source. It mirrors the
 * content-boundary adapter: narration comes from dialogue.text only, while
 * speaker, delivery, effects, and notes remain available as direction metadata.
 */
export const frecuencia92Chapter = Object.freeze({
  ...sourceChapter,
  nodes: Object.freeze({
    ...sourceChapter.nodes,
    'choice-identity': Object.freeze({
      ...sourceChapter.nodes['choice-identity'],
      defaultBranch: Object.freeze({ targetNodeId: 'identity-help' }),
    }),
  }),
});

export const frecuencia92Narration = Object.freeze(
  Object.fromEntries(Object.entries(sourceDialogues).map(([id, dialogue]) => [id, dialogue.text])),
);

export const frecuencia92DialogueMetadata = Object.freeze(
  Object.fromEntries(Object.entries(sourceDialogues).map(([id, dialogue]) => [id, Object.freeze({
    speaker: dialogue.speaker,
    delivery: dialogue.delivery,
  })])),
);

export const frecuencia92CuesByTransmission = Object.freeze(sourceEffects.cuesByTransmission);
export const frecuencia92Effects = Object.freeze(sourceEffects.effects);
export const frecuencia92Notes = Object.freeze(sourceNotes);
