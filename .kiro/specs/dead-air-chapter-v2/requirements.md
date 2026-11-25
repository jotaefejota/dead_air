# Requirements Document

## Introduction

Dead Air Chapter V2 permanently replaces Chapter 01, **Station Nine / Estación Nueve**, with **Frecuencia 92**, a complete Spanish-for-Spain (`es-ES`) interactive radio story. **Dead Air** remains the product brand and is never translated. Frecuencia 92 is the only Chapter 01 narrative presented to players after this milestone; Station Nine is not a selectable, visible, fallback, or retained player-facing chapter.

The immutable source of truth is the approved four-file narrative set in `narrative/01 Frecuencia92/`:

- `frecuencia-92-capitulo.json` — graph, choices, branches, and endings.
- `frecuencia-92-dialogos.json` — spoken dialogue and delivery metadata.
- `frecuencia-92-efectos.json` — non-spoken SFX definitions and cue placement by transmission.
- `frecuencia-92-notas.json` — approved narrative constraints and production guidance.

Implementation consumes these files through adapters without editing, copying, paraphrasing, or supplementing their story content. The existing browser application, pure narrative engine, push-to-talk (PTT), typed fallback, Web Audio playback, audio workflow, and test approach remain in place.

## Glossary

- **Frecuencia 92**: The permanent Chapter 01 title, setting, and player-facing story name.
- **Immutable narrative source**: The four approved JSON files listed above. Their contents are authoritative and must not be modified by this milestone.
- **Consequential decision**: One of the three choices identified by `primaryChoices` in the notes source: route, search, and escape. Each changes the immediate route or outcome.
- **Identity ChoiceNode**: `choice-identity`, a brief contextual exchange that is not a consequential decision and does not add a fourth outcome-changing decision.
- **Transmission ID**: A stable `f92-*` key in the approved source set, adapters, audio manifest, generated asset, preload path, and tests.
- **Narration**: Spoken Spanish dialogue from `frecuencia-92-dialogos.json`. It is transcript text and the only text passed to TTS.
- **SFX cue**: A non-verbal effect referenced by `frecuencia-92-efectos.json`; it is never spoken, displayed as dialogue, or passed to TTS.
- **Default branch**: The authored guaranteed-progress branch used when deterministic intent classification finds no match.

---

## Requirements

### Requirement 1: Frecuencia 92 Replacement and Spanish Scope

**User Story:** As a player in Spain, I want Chapter 01 to be Frecuencia 92 in natural Spanish, so that I can experience one coherent story without legacy Station Nine content.

#### Acceptance Criteria

1. THE application SHALL present Frecuencia 92 as the Chapter 01 title and story in all player-facing chapter, transcript, status, permission, recovery, input, replay, and ending copy.
2. Frecuencia 92 SHALL permanently supersede Station Nine / Estación Nueve. THE application SHALL not expose Station Nine as player-facing content, a chapter option, a fallback, or a translation source.
3. THE product brand SHALL remain **Dead Air** and SHALL NOT appear as “Aire Muerto.”
4. All player-facing content for this milestone SHALL be `es-ES` only. THE application SHALL not expose English content, a language selector, localization fallback, or mixed-language player-facing copy.
5. THE story SHALL preserve the approved Frecuencia 92 premise, Spanish wording, names, and age-appropriate suspense for players aged 10 and over.
6. The chapter SHALL be complete and understandable from its opening transmission through either approved ending without runtime-generated content or an external service.

### Requirement 2: Immutable Source-Preserving Narrative Integration

**User Story:** As the story owner, I want the approved JSON narrative to remain the single source of truth, so that implementation cannot alter the story.

#### Acceptance Criteria

1. THE four JSON files in `narrative/01 Frecuencia92/` SHALL remain immutable in this milestone.
2. THE implementation SHALL derive the Chapter_Definition, spoken transmission map, SFX cue map, and implementation-facing narrative constraints from those source files through source-preserving adapters.
3. THE implementation SHALL not duplicate authored dialogue, branches, defaults, endings, or cue assignments in editable application content files.
4. THE adapters SHALL preserve every source transmission ID, dialogue text, speaker, delivery value, node ID, branch ordering, target, default branch, ending, effect ID, and cue assignment without paraphrase or invented content.
5. Any source validation failure, missing cross-reference, ambiguity, or requested story change SHALL stop implementation and be returned for narrative review. It SHALL not be resolved by altering application content or inventing text.
6. THE graph adapter SHALL prove that the source graph is valid, all referenced dialogue and cues resolve, and all paths reach one approved ending.

### Requirement 3: Approved Choice Structure and Guaranteed Progression

**User Story:** As a player, I want my three consequential answers to shape Clara’s journey while the short identity exchange remains natural and every response progresses.

#### Acceptance Criteria

1. THE Chapter_Definition SHALL contain exactly four ChoiceNodes: three consequential decisions (`choice-route`, `choice-search`, and `choice-escape`) and the short non-consequential `choice-identity` exchange.
2. THE three consequential decisions SHALL remain those identified by `primaryChoices` in `frecuencia-92-notas.json`; no additional consequential choice SHALL be introduced.
3. `choice-identity` SHALL remain a short contextual ChoiceNode. It SHALL not count as a consequential decision and SHALL converge to the approved mission path.
4. EACH ChoiceNode SHALL retain its source-authored branches, branch order, target nodes, and explicit DefaultBranch.
5. The default route, search, and escape branches SHALL retain their source-authored clarification transmissions where present.
6. THE default branch for `choice-identity` SHALL target `identity-help` **without** `clarificationTransmissionId`. The `identity-help` dialogue `f92-08` SHALL remain on its explicit help branch and as the target-node dialogue for the default path; no redundant default clarification shall be played.
7. THE graph SHALL reach exactly the two source-authored ending nodes, `ending-inside` and `ending-garden`. Every authored and default branch SHALL reach one of them without a repeated choice, loop, or trap.
8. THE engine SHALL remain responsible for traversal, deterministic branch selection, session completion, variation selection, and guaranteed progression. The integration SHALL not move story logic into React components, PTT, audio, or HAL code.

### Requirement 4: Duration, Narration, and SFX Separation

**User Story:** As a player, I want a concise, atmospheric radio experience that respects the approved script and does not speak sound descriptions.

#### Acceptance Criteria

1. The complete chapter experience SHALL take approximately two to four minutes, measured from first narration to ending and including natural narration pauses, player decision time, transitions, and audio playback behaviour.
2. THE implementation SHALL not add filler dialogue, artificial delay, or a slower speech rate solely to reach the duration target.
3. EACH spoken transmission SHALL use only its `text` value from `frecuencia-92-dialogos.json` for transcript display and voice generation.
4. SFX definitions and `cuesByTransmission` assignments from `frecuencia-92-efectos.json` SHALL remain structured non-spoken metadata separate from narration.
5. THE TTS input and player-facing transcript SHALL not include effect descriptions, cue IDs, delivery values, bracketed directions, or other SFX labels.
6. SFX playback, if implemented, SHALL be additive and non-blocking. Missing optional assets SHALL not block narration completion, graph progression, or input availability.
7. THE existing AudioSystem queue, radio processing, manifest preload behaviour, StubAudioSystem, and PlaybackController sequencing contracts SHALL be preserved.

### Requirement 5: Spanish Recognition and Deterministic Classification

**User Story:** As a player, I want to answer Frecuencia 92 naturally in Spanish, so that speech and typed input select the approved paths reliably.

#### Acceptance Criteria

1. THE browser Web Speech recognition instance SHALL be configured with `lang = 'es-ES'`, `continuous = false`, and `interimResults = false` before recognition starts.
2. THE existing PTT interaction, microphone permission flow, unavailable or denied fallback, three-second no-transcript recovery, and typed-input fallback SHALL remain operational.
3. THE default IntentClassifier SHALL remain deterministic, stateless, injectable, and limited to the source-authored candidate intents. It SHALL not use a network request, AI model, translation, or runtime content generation.
4. Matching SHALL be Unicode-safe, case-insensitive, and accent-insensitive for Spanish. It SHALL normalize with the Spanish locale, safely remove combining marks for comparison, normalize punctuation and whitespace, and preserve word boundaries for Unicode letters.
5. THE classifier SHALL evaluate complete and longer phrases before shorter keywords, then use source-authored branch order as the deterministic tie-breaker.
6. THE classifier SHALL retain only the source-authored Spanish keywords unless an approved source update supplies additional vocabulary. Empty, unrecognised, or non-Spanish input SHALL take the source-authored DefaultBranch.

### Requirement 6: Voice Generation and Audio Integrity

**User Story:** As a maintainer, I want reproducible Spanish narration assets while preserving existing asset contracts.

#### Acceptance Criteria

1. THE canonical generator SHALL adapt to consume narration from the immutable-source adapter, not a separately maintained copy of dialogue.
2. THE generator SHALL reuse the local macOS `say` plus `ffmpeg` workflow in `scripts/generate-transmissions.mjs`, preserve `audio:generate` and `audio:check`, and preserve the manifest `{ file, durationMs }` contract and `public/audio/` location.
3. The default generation voice SHALL provisionally be **Mónica** (`Monica` macOS voice identifier where required), pending listening review of whether **Clara** is the appropriate voice. THE implementation SHALL retain a `--voice` override and document this review gate.
4. THE generator SHALL validate that every referenced `f92-*` transmission has non-empty spoken text, a manifest entry, and an MP3 asset. It SHALL validate source cross-references without generating MP3 files when run in check mode.
5. Browser narration SHALL remain pre-generated MP3 playback. THE browser SHALL not use real-time TTS or a paid/cloud service.
6. This specification milestone SHALL not generate, replace, or modify MP3 assets.

### Requirement 7: Compatibility and Quality Assurance

**User Story:** As a developer, I want Frecuencia 92 to fit safely into the existing application, so that a content replacement does not break playability.

#### Acceptance Criteria

1. THE existing `chapter-01` module boundary and Chapter_Definition graph format SHALL remain supported. The engine SHALL not become coupled to Frecuencia 92 or Spanish content.
2. Compatibility aliases may be retained only where needed to avoid broad mechanical breakage; no legacy Station Nine name may remain player-facing.
3. THE current Narrative Engine, AudioSystem, StubAudioSystem, SpeechRecognizer, PTT/hook, component, generator, and end-to-end tests SHALL continue to pass.
4. New tests SHALL prove source immutability, adapter fidelity, graph validity, four-choice structure, two-ending reachability, identity-default behaviour without redundant `f92-08`, Spanish Unicode-safe classification, `es-ES` recognition configuration, narration/SFX separation, Spanish UI copy, generator validation, and audio manifest integrity.
5. THE implementation SHALL preserve browser-only static hosting. It SHALL not add a backend, account, telemetry dependency, paid API, or paid media service.

### Requirement 8: Explicitly Deferred Scope

The following are out of scope and SHALL NOT be introduced:

1. Changes to the four approved narrative JSON source files or narrative content creation.
2. MP3 generation or replacement, deployment, commits, and pushes.
3. Multilingual support, English fallback, a language selector, or an i18n framework.
4. A visual UI redesign, new interaction model, PTT/HAL redesign, or replacement of the audio queue/radio pipeline.
5. Runtime AI, AI intent classification, dynamic story generation, browser TTS, paid TTS, paid sound libraries, or paid services.
