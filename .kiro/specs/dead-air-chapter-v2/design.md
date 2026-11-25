# Design Document

## Overview

Chapter V2 makes **Frecuencia 92** the permanent Chapter 01 experience in Dead Air. It replaces Station Nine / Estación Nueve everywhere a player can see or hear a chapter. The integration remains Spanish for Spain (`es-ES`) only and retains the existing Vite, React, TypeScript, engine, PTT, audio, and test boundaries.

The implementation is an adapter integration, not a rewrite of story content. The four approved JSON files in `narrative/01 Frecuencia92/` are immutable and provide all narrative truth. Application code reads and validates them, then presents their content through existing contracts. No code, task, or test may amend the story by copying or creating dialogue, branches, endings, or SFX assignments.

## Source Authority and Adapter Boundary

### Immutable source set

| Source file | Authority | Consumer output |
|---|---|---|
| `frecuencia-92-capitulo.json` | Chapter identity, graph, branch order, defaults, endings | `Chapter_Definition` adapter |
| `frecuencia-92-dialogos.json` | Speaker, spoken text, delivery metadata | narration/transcript adapter |
| `frecuencia-92-efectos.json` | Effect catalog and cue assignments | read-only SFX cue adapter |
| `frecuencia-92-notas.json` | approved primary choices and production constraints | validation and implementation constraints |

The files stay in `narrative/01 Frecuencia92/` unchanged. New application adapter modules import or load this source set directly and expose derived read-only values. They must not write to the source directory or introduce a competing authored `chapter-01.json` / `transmissions.json` source for Frecuencia 92.

The adapter validates at load/test time that:

- graph transmission references exist in the dialogue source;
- every `cuesByTransmission` key exists in dialogue, and every cue ID exists in the effect catalog;
- `primaryChoices` names exactly `choice-route`, `choice-search`, and `choice-escape`;
- exactly four ChoiceNodes exist, including `choice-identity`;
- the only terminal nodes are `ending-inside` and `ending-garden`, and all branches/defaults reach one;
- source dialogue text and metadata are passed through without alteration.

A technical override is required for the approved identity-default clarification decision: the adapter preserves `f92-08` as the dialogue at `identity-help`, but maps `choice-identity.defaultBranch` to `identity-help` with no `clarificationTransmissionId`. This removes only redundant playback of the same dialogue as a default clarification. It does not edit the source graph or suppress `identity-help` dialogue.

## Narrative and Graph Design

### Choice map

The graph starts at `choice-route` and preserves source node IDs, intent arrays, branch ordering, targets, and default targets.

```mermaid
flowchart TD
  ROUTE{choice-route} --> STAIRS[path-stairs]
  ROUTE --> HALLWAY[path-hallway]
  STAIRS --> ROOM[converge-room]
  HALLWAY --> ROOM
  ROOM --> IDENTITY{choice-identity, short exchange}
  IDENTITY --> FUTURE[identity-future]
  IDENTITY --> HELP[identity-help]
  FUTURE --> MISSION[converge-mission]
  HELP --> MISSION
  MISSION --> SEARCH{choice-search}
  SEARCH --> BOOKS[search-books]
  SEARCH --> DESK[search-desk]
  BOOKS --> FIND[converge-find]
  DESK --> FIND
  FIND --> ESCAPE{choice-escape}
  ESCAPE --> INSIDE[escape-inside]
  ESCAPE --> GARDEN[escape-garden]
  INSIDE --> ENDINSIDE[ending-inside]
  GARDEN --> ENDGARDEN[ending-garden]
```

`choice-route`, `choice-search`, and `choice-escape` are the three consequential decisions. `choice-identity` is a short contextual exchange and must remain distinct in reporting and tests. The source default paths preserve guaranteed progression. Route, search, and escape may retain their authored clarification transmissions. The identity default goes directly to `identity-help`, allowing `f92-08` to play once as that node’s dialogue.

## Content Presentation and Playback

Expose a read-only presentation shape derived from the four source files:

```ts
type Frecuencia92Transmission = Readonly<{
  speaker: string
  narration: string
  delivery: string
  cues: readonly Frecuencia92Cue[]
}>

type Frecuencia92Cue = Readonly<{
  id: string
  description: string
}>
```

`narration` is exactly the source dialogue `text`. The transcript resolver and generator both use this field. `speaker` and `delivery` remain metadata, not words sent to TTS. `cues` are constructed from `cuesByTransmission` and the effect catalog. Cue descriptions are never inserted into narration or transcript strings.

The existing playback path remains authoritative:

1. The engine returns source-derived transmission IDs.
2. The UI resolves each ID with the presentation adapter for transcript display.
3. PlaybackController sends the ID to AudioSystem and waits for the existing completion lifecycle.
4. Optional SFX playback uses separate metadata, never blocks the narration queue, and is a no-op when no asset exists.

No new queue, blocking timer, or artificial pacing delay is introduced.

## Duration and Pace

Target a complete player experience of two to four minutes from the first transmission until an ending completes. The measurement includes normal spoken delivery, natural audio/transition behaviour, and reasonable player decision time. It does not justify filler, extra lines, an artificial wait, or slowing the selected voice.

Audio review determines whether the provisional Mónica voice and current practical rate maintain intelligibility and the duration target. If the review indicates that Clara is not appropriate, that is a content-production decision requiring listening review, not automatic script or timing expansion.

## Spanish Recognition and Classification

SpeechRecognizer creates each browser recognition object with:

```ts
recognition.lang = 'es-ES'
recognition.continuous = false
recognition.interimResults = false
```

The classifier remains content-agnostic and deterministic. Add a shared Spanish normalizer that:

1. trims and applies `toLocaleLowerCase('es-ES')`;
2. applies `normalize('NFD')` and removes combining marks;
3. turns punctuation into spaces and collapses whitespace;
4. compares phrase tokens with Unicode-aware boundaries; and
5. ranks longer, multi-token phrases first while retaining source candidate order for ties.

The candidate vocabulary comes only from source graph intent keywords. The classifier returns the matching authored label or `null`; `null` uses the source default branch. It neither infers a meaning nor translates input.

## UI and Compatibility

Keep the component tree, styling, PTT lifecycle, typed fallback, no-transcript recovery, and engine/audio/HAL boundaries. Replace player-facing literals with reviewed `es-ES` Frecuencia 92 copy. The Dead Air brand remains unchanged. Any temporary TypeScript export aliases necessary for current imports are acceptable, but user-visible Station Nine names are removed.

The `chapter-01` consumer boundary continues to expose a `Chapter_Definition` and presentation/transcript lookup. The engine does not import source JSON or locale helpers. The source adapter owns the mapping; the UI, generator, and tests consume its read-only output.

## Generator and Asset Validation

`scripts/generate-transmissions.mjs` becomes the canonical consumer of adapter narration. It preserves `audio:generate`, `audio:check`, the MP3 output location, and manifest format. Its default voice is provisionally `Monica` (Mónica), accepts `--voice`, and documents that the Clara suitability decision awaits listening review.

`--check` must read and validate the source-derived chapter IDs, narration, manifest entries, and file existence without invoking `say`, `ffmpeg`, or producing MP3 files. Generation remains a later production action. This milestone changes the workflow and tests only; it does not generate or replace audio assets.

## Validation Strategy

Automated coverage will prove:

| Area | Verification |
|---|---|
| Source preservation | Four source files remain unchanged; adapter output is exact source data apart from the documented identity-default clarification omission. |
| Graph | `validateChapter` succeeds; four ChoiceNodes, three source-listed primary choices, and two reachable endings; all defaults progress. |
| Identity path | `identity-help` retains `f92-08`; an unmatched identity response reaches it without a redundant clarification transmission. |
| Spanish classifier | case/diacritic/punctuation variants, Unicode boundaries, phrase precedence, source-order tie-breaks, and unmatched input. |
| Speech | `es-ES`, `continuous: false`, `interimResults: false`, and the existing PTT/fallback behaviours. |
| Presentation | narration contains dialogue text only; delivery/SFX metadata is separate; player-facing UI copy is Spanish and uses Frecuencia 92. |
| Generator | source adapter is used; Mónica default/override works; `--check` reports missing text, manifest entries, assets, and source cross-references without generation. |
| Regression | unit/property/component tests, build, audio check, and E2E text/PTT-mocked traversal preserve existing contracts and audio integrity. |

Manual listening review is required before declaring Mónica/Clara final: listen to representative route, identity, search, escape, and both endings; assess Spanish pronunciation, character fit, clarity, pacing, and the two-to-four-minute complete-play duration. This review does not authorize content changes without a source update.

## Out of Scope

Do not modify source narrative JSON, application/audio assets in this planning work, generate MP3 files, commit, push, or deploy. Do not add i18n, English fallback, runtime generation, a backend, paid services, a UI redesign, or changes to PTT/audio engine contracts.
