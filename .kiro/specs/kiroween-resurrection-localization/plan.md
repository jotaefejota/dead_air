# Kiroween Resurrection: bilingual EN/ES localization and externally produced voice assets

**Status:** implemented locally, pending manual browser/audio QA. **Scope:** Frecuencia 92 (F92) narration, interactive language, and asset integration. The implementation adds no runtime TTS, does not rewrite the Spanish source, and does not generate, replace, or move audio.

## Baseline and inventory

The approved authored source is `narrative/01 Frecuencia92/`. Its source notes say Clara speaks every transmission, environmental sounds are separate cues, runtime AI is false, and the case contents/owner remain unknown. The TypeScript and Node adapters preserve that split (`src/content/chapter-01.ts:24-51`, `scripts/frecuencia92-source.mjs:6-34`).

| Inventory | Count | Notes |
|---|---:|---|
| Spoken F92 transmissions | 22 | `f92-01` through `f92-22`; all speaker **Clara** |
| Choice prompts | 4 | `f92-01`, `f92-05`, `f92-09`, `f92-15` |
| Explicit branch routes | 8 | Two routes at each choice |
| Default/clarification outcomes | 4 | Identity's authored `f92-08` clarification is suppressed by the adapter so it plays once as destination dialogue |
| Ending transmissions | 2 | `f92-18` (inside) and `f92-21` (garden) |
| Assigned SFX cue instances | 14 | Across 12 transmissions; `f92-01` and `f92-15` each have two |
| Distinct SFX cues | 12 | Remain separate, non-regenerated assets/effects |

### Source integrity verification

SHA-256 recorded before planning and rechecked after writing this plan:

```text
frecuencia-92-capitulo.json  ff9fe51f08672e8f98cad8435550da7a4205dae95ba373612164cb8444b1de70
frecuencia-92-dialogos.json  9d1d5848c8211f21f0e5e11233b713c2c73362361848a96d883bf2d8e793f663
frecuencia-92-efectos.json   7a5fa01e62e09357cb098d0ec9dac3c4e7a7ff6ab7876e5f73359d15be70b5eb
frecuencia-92-notas.json     abf41aa99b249917e363bc2a18280b6f23501eb9db50545b14eb97b24cbabc86
```

## Voice-production brief

- Record one consistent Clara voice per language. She is close-miked through a handheld radio, but intelligibility and story clues take priority over radio coloration.
- Deliver dry, clean dialogue only. Keep breaths natural and pauses implied by punctuation. Apply radio/static treatment and all SFX in post, not inside dialogue generation.
- Treat the **Direction** column as a production note, not spoken text. Do not paste it or any bracketed labels into the generated script unless the current ElevenLabs workflow explicitly supports and has been tested for that voice/model.
- This plan intentionally does **not** prescribe ElevenLabs tag syntax. Tag behavior is model- and product-dependent; production must verify any syntax in the official ElevenLabs documentation and audition it before batch rendering.
- Preserve named facts and player-facing choice anchors: Hugo, 1992/2026, Barcelona Olympics, library, diary/photos/letter, garden, supermarket, hedgehogs, lemon tree, cases, and the two endings.

## Bilingual spoken-script ledger

Each `EN` line is an adaptation, not a literal translation. It preserves the authored clue, route, default behavior, and ending outcome. The ES text below is a read-only transcription of the approved source.

| ID | Placement / branch result | ES script | EN adaptation | Direction (apply to ES and EN) |
|---|---|---|---|---|
| f92-01 | `choice-route` prompt; player chooses stairs or hallway | ¿Hugo? ¿Me recibes? Estoy dentro de la casa. Tengo una escalera y un pasillo oscuro. Tú viste el plano. ¿Por dónde era la biblioteca? ¿Escalera o pasillo? Cambio. | Hugo? Can you hear me? I'm inside the house. There's a staircase and a dark hallway. You saw the plan. Which way was the library? Stairs or hallway? Over. | Authored: quiet, urgent. Close, hushed radio voice; clear contrast on “stairs or hallway.” |
| f92-02 | Default from `choice-route` → hallway | No te he entendido bien. Voy a probar el pasillo. | I didn't catch that clearly. I'll try the hallway. | Authored: decisive. Brief recovery, then commit to hallway. |
| f92-03 | `path-stairs` → converge room | Subo... Espera. ¡Desde aquí veo la puerta de la biblioteca, abajo! Buena idea, Hugo. | I'm going up... Wait. I can see the library door from here, down below! Good call, Hugo. | Authored: grateful. Start moving, then brighten on discovery. |
| f92-04 | `path-hallway` → converge room | Voy por el pasillo... ¡Aquí está! La puerta de los libros. Gracias, Hugo, estaba hecha un lío. | I'm taking the hallway... Here it is! The door to the books. Thanks, Hugo. I was completely turned around. | Authored: relieved. Let relief follow a tense search. |
| f92-05 | `choice-identity` prompt; player says future or offers help | Ya estoy dentro. ¡Qué de libros! Oye... espera. Tú no eres Hugo. ¿Quién eres? | I'm in. So many books! Hey... wait. You're not Hugo. Who are you? | Authored: surprise. Wonder at books shifts abruptly to suspicion. |
| f92-06 | `identity-future`, when player identifies 2026/future | ¿De 2026? ¡Venga ya! Estamos en 1992. Mi padre no para de hablar de las Olimpiadas de Barcelona... ¿Lo dices en serio? | From 2026? Oh, come on. It's 1992. My dad can't stop talking about the Barcelona Olympics... Are you serious? | Authored: disbelief. Keep 1992 and Barcelona Olympics unmistakable. |
| f92-07 | `identity-future` → mission convergence | Vale... no sé quién eres, pero has acertado. Y necesito un guía. | Okay... I don't know who you are, but you were right. And I need a guide. | Authored: frank. Cautious acceptance, then practical resolve. |
| f92-08 | `identity-help`, and authored default outcome; plays once only | Qué raro. No sé cómo has entrado en nuestro canal. Pero me has ayudado, y me fío de ti. | This is strange. I don't know how you got onto our channel. But you helped me, and I trust you. | Authored: grateful. Warm but still wary. Do not duplicate after an unclear identity response. |
| f92-09 | `choice-search` prompt; player chooses books or desk | Hugo y yo buscamos unos papeles para salvar el jardín. Van a talarlo para hacer un supermercado. Aquí viven hasta erizos. Hay libros por todas partes y un escritorio. ¿Dónde miro primero? | Hugo and I are looking for papers to save the garden. They're going to cut it down to build a supermarket. Even hedgehogs live here. There are books everywhere, and a desk. Where should I look first? | Authored: fast, clear. Urgency without losing every clue; stress books/desk. |
| f92-10 | `search-books` → find convergence | Voy a mirar los libros... ¡Un diario! Pone que dejó unas fotos y una carta en el escritorio. | I'll look through the books... A diary! It says they left some photos and a letter in the desk. | Authored: enthusiastic. Discovery; retain the desk clue. |
| f92-11 | `search-desk` → find convergence | Abro el cajón... ¡Fotos y una carta! Dice que el diario está entre los libros de jardinería. | I'm opening the drawer... Photos and a letter! It says the diary is among the gardening books. | Authored: enthusiastic. Discovery; retain the gardening-books clue. |
| f92-12 | Default from `choice-search` → books | No te he oído bien. Empiezo por los libros. | I didn't hear you clearly. I'll start with the books. | Authored: brief. Neutral recovery and decisive default. |
| f92-13 | `converge-find` → escape choice | ¡Lo tenemos todo! El diario, las fotos y la carta. El dueño quería que este jardín siguiera siendo para los niños y los animales. ¡Podemos enseñárselo a los vecinos! | We've got everything! The diary, the photos, and the letter. The owner wanted this garden to remain for children and animals. We can show it to the neighbors! | Authored: joy. Triumphant, but do not identify the owner. |
| f92-14 | `converge-find` → escape choice | Espera... Hay un maletín larguísimo detrás de la mesa. Vacío. Como de guitarra. | Wait... There's a very long case behind the desk. Empty. Like a guitar case. | Authored: curiosity. Lower pace; plant the unexplained case clue. |
| f92-15 | `choice-escape` prompt; player chooses hide inside or take to garden | ¡Calla! Ha llegado un coche. Hay un hombre que no conozco... y lleva otro maletín igual. Está entrando. ¿Escondo los papeles aquí o me los llevo al jardín? | Shh! A car's pulled up. There's a man I don't know... and he's carrying another case just like it. He's coming in. Do I hide the papers here, or take them to the garden? | Authored: whisper and urgency. Near-silent start, escalating panic; protect both choice anchors. |
| f92-16 | `escape-inside` → inside ending | Vale. Los escondo detrás de los libros y salgo por la puerta de atrás. | Okay. I'll hide them behind the books and go out the back door. | Authored: resolute. Fast, controlled action. |
| f92-17 | `escape-inside` → inside ending | ¡Ya estoy fuera! Hugo está conmigo. El hombre ha entrado en la biblioteca... Oigo cómo abre el maletín. ¿Qué será? | I'm outside! Hugo is with me. The man's gone into the library... I can hear him opening the case. What could it be? | Authored: whisper. Relief turns to tense curiosity; no answer to the case mystery. |
| f92-18 | `ending-inside` | Nos vamos. Mañana volveremos con ayuda. ¡Gracias, cambio y corto! | We're leaving. We'll come back tomorrow with help. Thank you, over and out! | Authored: relieved. Safe departure; firm radio sign-off. |
| f92-19 | `escape-garden` → garden ending | ¡Sí! Los llevo al escondite del jardín. Hugo me espera junto al limonero. | Yes! I'll take them to the hiding place in the garden. Hugo is waiting for me by the lemon tree. | Authored: resolute. Mobile but controlled; preserve lemon-tree anchor. |
| f92-20 | `escape-garden` → garden ending | ¡Los hemos guardado! El hombre está en la ventana... Nos ha visto. Espera... ¡Nos está saludando! | We hid them! The man's at the window... He saw us. Wait... He's waving at us! | Authored: surprise. Accelerate from alarm into bafflement. |
| f92-21 | `ending-garden` | Qué raro. Bueno, mañana enseñamos esto a los vecinos. ¡Gracias, cambio y corto! | That's strange. Anyway, tomorrow we'll show this to the neighbors. Thank you, over and out! | Authored: relieved. Safe but puzzled; firm radio sign-off. |
| f92-22 | Default from `choice-escape` → garden | No sé si es mejor esconderlos dentro o salir. Voy al jardín con los papeles; está más cerca de Hugo. | I don't know whether it's better to hide them inside or get out. I'm taking the papers to the garden. It's closer to Hugo. | Authored: brief. Uneasy decision, then pragmatic default to garden. |

## Separate SFX ledger: do not regenerate as speech

These are environmental/post-production cues from `frecuencia-92-efectos.json`, not dialogue text and not ElevenLabs narration. Preserve the existing cue IDs and place them during mix according to the scene. The current adapters expose them separately.

| Transmission | Cue ID | Authored description | Mix note |
|---|---|---|---|
| f92-01 | `power_click` | clic al encender walkie | Radio power-on before/under opening transmission. |
| f92-01 | `radio_static_short` | ráfaga leve de estática | Short radio burst; do not obscure first question. |
| f92-03 | `wood_stairs` | escalones de madera | Under movement on the stairs. |
| f92-04 | `wood_steps` | pasos en suelo de madera | Under hallway movement. |
| f92-05 | `door_creak` | bisagras de una puerta | Library-entry beat. |
| f92-10 | `books_rustle` | libros moviéndose | Search/discovery beat. |
| f92-11 | `drawer_open` | cajón de madera | Desk-search beat. |
| f92-15 | `car_arrives` | motor de coche deteniéndose | Establish arrival before/under alarm. |
| f92-15 | `gravel_steps` | pasos sobre grava | Approaching stranger; retain intelligibility. |
| f92-16 | `papers_rustle` | papeles moviéndose | Hiding papers. |
| f92-17 | `latches_two` | dos cierres de maletín | Heard remotely after the man enters. |
| f92-18 | `radio_static_short` | ráfaga leve de estática | Sign-off tail. |
| f92-19 | `running_leaves` | pisadas rápidas sobre hojas | Garden escape. |
| f92-21 | `radio_static_short` | ráfaga leve de estática | Sign-off tail. |

## Asset naming, handoff, and mapping

Recommended externally delivered filenames are flat and deterministic:

```text
public/audio/f92-01.es-ES.mp3
public/audio/f92-01.en-US.mp3
...
public/audio/f92-22.es-ES.mp3
public/audio/f92-22.en-US.mp3
```

`f92-01` remains the language-neutral narrative and playback key. The suffix selects the locale; it does not create a second graph. Each delivery should include a manifest candidate keyed by ID and locale, with `file`, measured `durationMs`, producer/model/voice/version, source-script revision, and checksum. Do not put prose dialogue in the manifest. Keep master WAVs and generation/export metadata outside web-served `public/audio/` or in the external production archive.

Before acceptance: verify every file decodes, IDs are complete, language is correct, loudness/peaks and radio treatment meet mix targets, metadata matches the approved script revision, all clues are intelligible, and final timing permits the UI state transitions. Existing `src/audio/transmissions.json` is one flat `ID → { file, durationMs }` map and the loader resolves relative names under `/audio/` (`src/audio/AudioSystem.ts:215`); locale selection therefore needs a future manifest design decision.

## Language-dependent audit and minimal future architecture

| Area | Current finding | Minimal bilingual plan |
|---|---|---|
| Source narrative and graph | Spanish source chapter declares `locale: es-ES`; authored branch keywords are Spanish. Graph IDs and intent labels are language-neutral enough to retain. | Keep one canonical graph keyed by F92 IDs and stable intent labels. Provide localized dialogue, choice keywords, UI strings, and metadata by `locale`, rather than copied EN/ES graphs. |
| Source adapters | `src/content/chapter-01.ts:18-51` and `scripts/frecuencia92-source.mjs:11-34` project Spanish source dialogue into runtime maps and preserve metadata/cues. | Add a localized content pack boundary later: `{ locale, dialogueById, intentKeywordsByNode, uiStrings, title metadata }`. Keep cues and graph IDs shared. ES source remains canonical/read-only pending editorial approval. |
| Speech recognition | `src/speech/SpeechRecognizer.ts:50` hard-codes `es-ES`. | Inject selected content locale into the recognizer. Default EN behavior should use the approved English locale (provisionally `en-US`, pending decision); ES uses `es-ES`. |
| Intent classifier | `src/engine/classifiers.ts:3-11` is named and normalized specifically for Spanish; graph keywords in `frecuencia-92-capitulo.json` are Spanish. | Generalize normalization to a locale-aware Unicode normalizer and pass localized keyword sets into the existing classifier contract. Maintain one classifier/engine path; test EN and ES phrase inventories against identical target IDs. |
| Prompts, transcripts, and diagnostics | Prompt text comes from the Spanish dialogue map. Captured speech transcripts feed the classifier. Debug labels in `src/App.tsx:31-33` are Spanish. | Select prompt/transcript display content by locale. Preserve raw transcript for diagnostics; localize visible diagnostic labels or make diagnostics explicitly developer-only. |
| UI text and accessibility | Spanish labels/statuses live in `TextInputFallback.tsx:37-50`, `WalkieTalkie.tsx:10-29`, `PTTButton.tsx:10-29`, `MicPermissionPrompt.tsx:18-21`, and `RecordingIndicator.tsx:6`; brand is mixed (`Frecuencia 92` / `Dead Air`). `index.html:2` is already `lang="en"`. | Centralize visible and ARIA strings in the selected localized pack. Update document language with locale. English is the product default. Decide whether the Spanish experience retains `Frecuencia 92`, whether English says `Frequency 92`, and whether `Dead Air` is the shared title. |
| Audio playback and manifest | `useGameSession.ts:6, 86-87` imports one manifest; preview is pinned to `f92-01` at line 72. Existing generator writes `<id>.mp3` and uses macOS `say` (`scripts/generate-transmissions.mjs:14-16, 149-161`). | Resolve a locale-specific manifest before preloading; playback still receives only `f92-*` IDs. Make the dev preview resolve the selected locale too. Replace or extend the asset ingestion/validation process only after the external asset contract is approved; never invoke runtime TTS. |
| Generator, legacy content, and assets | `scripts/generate-transmissions.mjs` currently generates local speech assets; legacy Station Nine content/maps remain in `src/content/transmissions.json` and the same audio manifest. | F92 external assets should arrive with their manifest rather than be generated in-browser or at runtime. Scope whether legacy `tx-*` content participates in bilingual release separately; avoid accidental manifest collisions. |
| Tests and QA | Tests assert `es-ES`, Spanish normalization, Spanish copy, source adapter behavior, one playback manifest, and exact F92 strings. | Add locale-contract tests: same graph and endings, each locale resolves all 22 files/texts, EN/ES keyword routes reach the same targets, default branches remain equal, no duplicate `f92-08`, and UI/ARIA language selection works. |

### Target shape (conceptual, not a proposed code edit)

```text
engine graph (one): f92 IDs, nodes, branches, endings, cue references
              │
selected localized pack, default en-US
  ├─ dialogueById[f92-*]             → on-screen transcript
  ├─ intentKeywordsByNode             → existing classifier
  ├─ uiStrings / document language    → UI and accessibility
  └─ audioManifestById[f92-*]         → locale-suffixed external MP3
              │
existing playback sequence receives f92 IDs unchanged
```

This preserves branch behavior and endings while avoiding EN/ES graph duplication. It also makes English default without deleting or rewriting the existing Spanish authoring.

## Open decisions and risks

1. **English locale and Clara voice:** Confirm `en-US` versus another English locale, the licensed ElevenLabs voice, model, consent/voice rights, pronunciation of Hugo and Spanish proper nouns, and whether one bilingual voice or two matched voices is desired.
2. **Brand/title policy:** Decide `Frecuencia 92` versus `Frequency 92`, the shared status of `Dead Air`, and the final page title/document language. These affect UI copy, accessibility, and marketing assets.
3. **Asset layout:** Confirm flat locale-suffixed files versus locale directories, CDN/cache paths, master-file storage, and whether SFX remain separate at runtime or are baked into final dialogue renders. This plan recommends separate SFX and dry dialogue.
4. **Manifest selection:** Decide compile-time English-default packaging versus a user locale selector, persistence/fallback behavior, preload/cache budget, and manifest schema/versioning. Do not overwrite the current flat manifest until this contract is agreed.
5. **Content and cultural QA:** English editorial review must confirm that 1992, the Barcelona Olympics, local context, hedgehogs, garden threat, and unresolved case/owner clues retain intent. Native-speaker review is needed for both scripts, spoken audition, subtitle/transcript parity, and accessibility.
6. **Speech-recognition reliability:** Browser recognition availability/accuracy varies. Test both locales on target browsers/devices, retain typed input, and ensure recognized EN/ES variants map to the intended branch without broad phrases causing false positives.
7. **Production acceptance:** Voice deliveries can vary by model/version. Lock approved scripts and a voice/model revision before batch generation; audit each of 44 language assets plus 14 non-speech cue placements before release.
8. **Scope boundary:** The repository contains legacy `tx-*` Station Nine maps and assets alongside F92. Product must decide whether bilingual work covers those 21 items; this F92 plan does not silently localize them.

## Proposed acceptance checklist for a later implementation

- Editorial signs off the 22 ES read-only scripts and 22 EN adaptations.
- Production signs off voice/model and verifies any current ElevenLabs direction/tag workflow from official documentation before using it.
- External delivery has 44 locale-specific F92 MP3s, a locale-aware manifest, checksums, durations, and production metadata.
- No narration file contains SFX, and all 14 authored cue placements survive the mix.
- EN default and ES selection use one graph and yield the same route targets/defaults/endings.
- Both locales pass transcript, intent, audio-load, playback-lock, accessibility, and end-to-end QA.
- There is no runtime TTS, and this planning work introduces no code, application asset, pipeline, or Spanish-source change.

## ElevenLabs bilingual production run record (2026-12-03)

- Requested batch: 44 CSV-backed locale assets, comprising 22 `es-ES` and 22 `en-US` files. The approved `public/audio/f92-01.en-US.mp3` was present beforehand and remained preserved without force.
- The approved generator was prepared to use the configured `ELEVENLABS_VOICE_ID`, `eleven_v4`, stability `0.47`, similarity `0.75`, automatic language detection (no `language_code`), the exact live-catalog `Low Quality Phone` filter, Near distance `0`, and `mp3_44100_128`.
- Actual generation result: **0 generated, 0 skipped by the generator, 1 pre-existing approved file preserved, 43 files missing** (21 `en-US`, 22 `es-ES`). The execution environment blocked the outbound, credit-consuming ElevenLabs API call before the generator process began. No existing or legacy asset was overwritten.
- Errors: one environment-level blocked external-service action; no generator/API response was received. API usage and response headers were therefore unavailable. No credentials were logged.
- Estimated pending credit usage: **4,215 characters** (character-count estimate only; ElevenLabs billing remains authoritative).
- Integrity audit: the one present locale asset is an MP3 and decodes with `ffprobe` (duration `10.260 s`). The other 43 expected locale filenames do not exist, so their MP3/decode checks remain pending.
- `npm run audio:check` completed with exit status 0 (`Generated: 0`, `Preserved: 0`, `Missing: 0`), but it is intentionally the legacy/F92 default-only check and does not validate locale-suffixed files.
- Generator node tests passed: 6/6, including exact catalog-filter selection and non-forced preservation behavior.

## ElevenLabs bilingual production acceptance checklist (validated 2026-12-03)
- [x] Batch outcome: **43 new assets, 1 approved asset skipped/preserved, 44 valid locale assets**.
- [x] Inventory matches the CSV exactly: 44 expected `f92-01`–`f92-22` `es-ES`/`en-US` filenames exist under `public/audio/`; there are no missing IDs/locales and no extra locale-suffixed F92 files.
- [x] All 44 files are nonempty MP3s. `ffprobe` identified each as MP3 and `ffmpeg` fully decoded every file without errors.
- [x] Total decoded duration: `es-ES` 152.081 s (2:32.081) across 22 files; `en-US` 147.860 s (2:27.860) across 22 files.
- [x] `npm run audio:check` passed (legacy/default audio inventory). The dedicated ElevenLabs generator has no `--check` option; its safe `--locale batch --dry-run` inventory reported all 44 files as existing and 0 pending. Its node tests passed 6/6.
- [x] The approved `f92-01.en-US.mp3` exists and was not regenerated by the non-forced generator: the earlier run record says it was pre-existing/preserved, and its 12:11:16 mtime precedes the 12:15–12:16 batch-output window. This is corroborating evidence only because no independent generator log is available.
- [x] The CSV character estimate for the 43 newly generated files is **4,215 credits** (4,369 total CSV characters less 154 for the skipped approved asset). This is an estimate only; ElevenLabs billing and usage records are authoritative.


## Runtime integration verification (2026-12-03)

- [x] English is the default selected locale; Spanish is selectable only while the radio is OFF.
- [x] One canonical F92 graph is adapted with localized dialogue, intent vocabulary, UI copy, recognition locale, and locale-suffixed manifests.
- [x] `en-US` and `es-ES` each resolve 22 F92 MP3s. All 44 supplied files are nonempty and reported as MP3 by `ffprobe`.
- [x] English coverage includes positive and negative route terms and identity phrases `I'm not Hugo`, `I'm someone else`, `I can help you`, and `I'm here to help`; regression coverage confirms `f92-05` occurs for every first-choice route.
- [x] Automated checks passed: `npm test`, `npm run lint`, `npm run build`, `npm run audio:check`, and `npm run e2e`.
- [x] The approved Spanish source checksums remain equal to the values recorded above; `git diff -- narrative/01 Frecuencia92` is empty.
- [ ] Manual browser QA remains: native browser speech recognition in both locales, microphone permission/fallback behavior, locale switch interaction, and audible playback of each locale.
