# Implementation Plan: Dead Air Chapter V2 — Frecuencia 92

## Scope and Guardrails

This plan integrates the approved immutable Frecuencia 92 source set into the existing application. The only narrative authority is:

- `narrative/01 Frecuencia92/frecuencia-92-capitulo.json`
- `narrative/01 Frecuencia92/frecuencia-92-dialogos.json`
- `narrative/01 Frecuencia92/frecuencia-92-efectos.json`
- `narrative/01 Frecuencia92/frecuencia-92-notas.json`

Do not edit those files. Do not create a duplicate editable narrative source. Do not generate or replace MP3 files during this work. Preserve the engine, PTT, AudioSystem, manifest, playback, and test contracts. Do not commit, push, or deploy.

## Tasks

- [x] 1. Establish source-adapter contracts and immutable-source checks
  - [x] 1.1 Add a read-only Frecuencia 92 source loader/adapter at the content boundary.
    - Import the four approved JSON files directly from `narrative/01 Frecuencia92/`.
    - Export a `Chapter_Definition` adapter, a read-only transmission presentation map, a read-only cue map, and source notes needed for validation.
    - Preserve source node IDs, `f92-*` transmission IDs, branch order, intent labels/keywords, targets, dialogue text, speaker, delivery, effect IDs, and cue assignments exactly.
    - Do not alter or copy source-authored dialogue, graph, effect, or note content into `src/content/`.
    - _Requirements: 2.1–2.4, 7.1_

  - [x] 1.2 Apply the documented identity-default adapter rule.
    - Map `choice-identity.defaultBranch` to `identity-help` without `clarificationTransmissionId`.
    - Retain `f92-08` as the dialogue transmission for `identity-help` and retain it for the explicit help branch.
    - Limit this transformation to removal of the redundant default clarification field; do not modify any source JSON or other graph data.
    - _Requirements: 3.4–3.6_

  - [x] 1.3 Add source and adapter fidelity tests.
    - Assert the source files are loaded from their approved paths and are not written by test/setup code.
    - Assert every dialogue, graph reference, cue assignment, and note-derived primary choice resolves.
    - Assert adapter fields equal their source counterparts, except for the single documented identity-default clarification omission.
    - _Requirements: 2.1–2.5, 7.4_

  - [x] 1.4 Checkpoint — immutable content boundary.
    - Run the focused content-adapter tests and `git diff -- narrative/01\ Frecuencia92`.
    - Confirm no narrative source files are modified and no second authored dialogue/graph source was introduced.

- [x] 2. Integrate and validate the source-derived chapter graph
  - [x] 2.1 Replace Chapter 01’s legacy content consumption with the Frecuencia 92 graph adapter while preserving the existing module boundary.
    - Keep engine input as `Chapter_Definition`; do not import Frecuencia 92 files from `src/engine/`.
    - Retain minimal implementation-only export aliases only when existing imports need them.
    - Ensure no player-facing Station Nine / Estación Nueve content remains.
    - _Requirements: 1.1–1.6, 7.1–7.2_

  - [x] 2.2 Add graph-structure and reachability tests.
    - Assert `validateChapter` returns no errors for the adapted graph.
    - Assert exactly four ChoiceNodes exist.
    - Assert the three consequential node IDs equal the notes source `primaryChoices`: `choice-route`, `choice-search`, `choice-escape`.
    - Assert `choice-identity` is present as the short contextual ChoiceNode and both identity targets converge to `converge-mission`.
    - Assert exactly `ending-inside` and `ending-garden` are reachable terminal endings, and every branch/default reaches one of them.
    - _Requirements: 3.1–3.8, 7.4_

  - [x] 2.3 Add an identity-default regression test.
    - Submit unmatched input at `choice-identity` through the real engine path.
    - Assert the next node is `identity-help`, `f92-08` is not emitted as a clarification transmission, and it plays once when the resulting dialogue node advances.
    - _Requirements: 3.6–3.8_

  - [x] 2.4 Checkpoint — graph integration.
    - Run content and narrative-engine unit/property tests.
    - Verify source default progression and ending reachability without modifying engine semantics.

- [x] 3. Add Unicode-safe Spanish intent classification and `es-ES` recognition
  - [x] 3.1 Implement a shared, content-agnostic Spanish normalization helper in the classifier layer.
    - Use `toLocaleLowerCase('es-ES')`, NFD normalization, combining-mark removal, punctuation-to-space conversion, and whitespace collapse.
    - Implement Unicode-aware phrase/token boundaries; do not use ASCII-only word boundaries for Spanish matching.
    - Match longer complete phrases before shorter ones, then preserve candidate/branch source order for ties.
    - Keep the classifier deterministic, stateless, injectable, and free of network/AI/translation logic.
    - _Requirements: 5.3–5.6_

  - [x] 3.2 Add Spanish classifier table and regression tests using source-authored intent keywords.
    - Cover each source choice’s authored phrases.
    - Cover case variants, accents/unaccented forms, punctuation, phrase-before-word precedence, Unicode-letter non-matches, source-order tie-breaking, and unmatched/non-Spanish input.
    - Assert unmatched input selects the source default through `classifyAndAdvance`.
    - Do not add new vocabulary unless the immutable narrative source is separately approved and updated.
    - _Requirements: 5.3–5.6, 7.4_

  - [x] 3.3 Set and test browser recognition locale.
    - Set recognition `lang` to `es-ES` before `start()` while retaining `continuous: false`, `interimResults: false`, a no-argument start path, and a new recognition instance per interaction.
    - Extend the local recognition test double/type only as needed for `lang`.
    - Preserve denied/unavailable behavior, PTT flow, three-second recovery, and typed fallback.
    - _Requirements: 5.1–5.2, 7.3–7.4_

  - [x] 3.4 Checkpoint — Spanish input path.
    - Run classifier, SpeechRecognizer, PTT-hook, and engine tests.
    - Confirm the existing PTT/audio/HAL interfaces did not change.

- [x] 4. Adapt presentation, SFX metadata, and Spanish UI copy
  - [x] 4.1 Route transcript/presentation lookup through the Frecuencia 92 adapter.
    - Display only the source dialogue `text` as narration/transcript.
    - Preserve speaker and delivery as metadata; do not render delivery or effect descriptions as spoken transcript text.
    - Ensure each UI transmission ID resolves through the adapter and missing IDs fail validation/test coverage rather than silently inventing text.
    - _Requirements: 2.2–2.4, 4.3–4.5_

  - [x] 4.2 Expose source-derived SFX metadata separately from narration.
    - Resolve each transmission’s cue IDs through `cuesByTransmission` and the effect catalog.
    - Keep cue playback optional, additive, and non-blocking. Do not add a cue to the narration queue or wait on it for progression.
    - Do not add SFX assets or use SFX descriptions as TTS input.
    - _Requirements: 4.4–4.7_

  - [x] 4.3 Replace player-facing literals with reviewed `es-ES` Frecuencia 92 copy.
    - Cover start, permission, fallback/recovery, transmission status, text input, PTT state, ending, and replay copy.
    - Keep **Dead Air** unchanged and use **Frecuencia 92** for the story title.
    - Remove player-facing Station Nine / Estación Nueve and English literals without redesigning components or styles.
    - _Requirements: 1.1–1.4, 7.2_

  - [x] 4.4 Add presentation and component tests.
    - Assert transcripts/TTS resolver input contain source dialogue only, not delivery, cue IDs, or effect descriptions.
    - Assert cue metadata remains separate and absent cues do not block PlaybackController completion/input availability.
    - Assert Spanish rendered labels, permission/recovery copy, input labels, and replay/ending copy; assert Dead Air remains untranslated and Frecuencia 92 is shown.
    - _Requirements: 1.1–1.4, 4.3–4.7, 7.4_

  - [x] 4.5 Checkpoint — presentation and UI integration.
    - Run component, playback, AudioSystem, and StubAudioSystem tests.
    - Confirm existing queue sequencing and radio-effect contracts remain unchanged.

- [x] 5. Adapt generator validation without producing audio assets
  - [x] 5.1 Change `scripts/generate-transmissions.mjs` to consume adapter narration.
    - Obtain all `f92-*` spoken text from the immutable-source adapter, not legacy duplicated transmission JSON.
    - Preserve CLI compatibility, manifest shape `{ file, durationMs }`, output directory `public/audio/`, and current validation semantics.
    - Set provisional default voice to macOS `Monica` while retaining `--voice` override and clear documentation that Clara suitability awaits listening review.
    - _Requirements: 6.1–6.3_

  - [x] 5.2 Strengthen no-generation validation.
    - Ensure `--check` validates source cross-references, non-empty narration, graph references, manifest entries, and MP3 file existence without calling `say`, `ffmpeg`, or writing an MP3/manifest.
    - Keep generation available as a later explicit production action, but do not invoke it for this milestone.
    - _Requirements: 6.4–6.6_

  - [x] 5.3 Update generator tests.
    - Assert source-derived Spanish narration is the only `say` input.
    - Assert Mónica default and `--voice` forwarding.
    - Assert check mode catches missing dialogue, source references, manifest entries, and assets without generation.
    - _Requirements: 4.3–4.5, 6.1–6.6, 7.4_

  - [x] 5.4 Checkpoint — generator contract.
    - Run generator tests and `npm run audio:check` only.
    - Confirm no MP3 files or source narrative JSON files changed.

- [ ] 6. Complete regression, E2E, integrity, and listening-review gates
  - [ ] 6.1 Add source-aware E2E coverage.
    - In text mode, traverse both terminal paths and assert Frecuencia 92 Spanish UI/transcript state and expected ending nodes.
    - Add one PTT-mocked Spanish path that verifies recognized Spanish input reaches its source-authored branch.
    - Preserve existing E2E audio stubbing and do not require generated audio for traversal.
    - _Requirements: 1.1–1.6, 3.1–3.8, 5.1–5.6, 7.3–7.4_

  - [ ] 6.2 Run full automated regression and integrity checks.
    - Run `npm test`, `npm run lint`, `npm run build`, `npm run audio:check`, and `npm run e2e`.
    - Verify AudioSystem, StubAudioSystem, PlaybackController, engine property tests, speech/PTT fallback tests, component tests, generator tests, and E2E tests pass.
    - Verify `git diff --check`, `git diff -- narrative/01\ Frecuencia92`, and `git status --short`; confirm no source narrative JSON or MP3/audio asset was changed by this work.
    - _Requirements: 6.4–6.6, 7.3–7.5_

  - [ ] 6.3 Perform the required manual listening review before finalizing voice selection.
    - Listen to representative route, identity, search, escape, and both-ending narration using provisional Mónica.
    - Record whether Clara is suitable for the role, Spanish pronunciation is clear, and a complete normal playthrough falls within two to four minutes including natural player/audio transitions.
    - Do not add filler, slow the voice artificially, or alter source dialogue to meet duration. Escalate any script change for approved-source review.
    - _Requirements: 4.1–4.2, 6.3_

  - [ ] 6.4 Final checkpoint — Frecuencia 92 release candidate.
    - Confirm all automated checks pass and manual listening review outcome is recorded.
    - Confirm Frecuencia 92 permanently supersedes Station Nine in player-facing paths, source JSON remains immutable, no MP3 generation occurred, and no commit/push/deploy action was taken.
