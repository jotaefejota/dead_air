# Implementation Plan: Dead Air Web MVP

## Overview

Seven sequential milestones, each producing a verifiable result, build toward a fully playable browser-based interactive radio narrative. The Narrative Engine is established first as a pure TypeScript module; subsequent milestones layer in audio, speech recognition, and visual polish without touching the engine's internals. All code runs locally with no external paid services.

## Tasks

- [x] 1. Project setup and development tooling
  - [x] 1.1 Scaffold Vite + React + TypeScript project
    - Run `npm create vite@latest` with the `react-ts` template inside `dev/`.
    - Confirm `vite.config.ts`, `tsconfig.json`, and `tsconfig.node.json` are generated.
    - _Requirements: 1.1, 1.2_

  - [x] 1.2 Create the full source directory layout
    - Create all directories specified in the design's Project Directory Layout section: `src/engine/`, `src/content/`, `src/audio/`, `src/speech/`, `src/hal/`, `src/ui/components/`, `src/ui/hooks/`, `src/ui/playback/`, `public/audio/`.
    - Add a `.gitkeep` in each empty directory so they are tracked by git.
    - _Requirements: 1.1_

  - [x] 1.3 Configure ESLint with an import boundary rule for the engine
    - Install `eslint`, `@typescript-eslint/eslint-plugin`, and `eslint-plugin-import`.
    - Add a rule that forbids any file under `src/engine/` from importing `react`, any `react-dom` package, or any path that resolves to a browser-only API (e.g. `window`, `document`).
    - Verify the rule fires on a deliberately bad import in a throwaway test file, then remove the throwaway file.
    - _Requirements: 3.6_

  - [x] 1.4 Install and configure Vitest
    - Install `vitest` and `@vitest/coverage-v8`.
    - Add a `test` script in `package.json` (`vitest --run`) and a `coverage` script.
    - Create `vitest.config.ts` with `environment: 'jsdom'` for the UI tests and an `exclude` pattern for Playwright specs.
    - _Requirements: 1.4_

  - [x] 1.5 Install fast-check for property-based tests
    - Install `fast-check` and `@fast-check/vitest`.
    - Add a smoke property test (`fc.property(fc.integer(), n => n === n)`) in `src/engine/__tests__/smoke.property.test.ts` to confirm the setup compiles and passes.
    - Delete the smoke test after confirming it passes.
    - _Requirements: 1.4_

  - [x] 1.6 Install and configure Playwright
    - Install `@playwright/test` and run `npx playwright install chromium`.
    - Create `playwright.config.ts` pointing at `http://localhost:4173` (Vite preview port) with a single Chromium project.
    - Add an `e2e` script in `package.json` (`playwright test`).
    - _Requirements: 1.4_

  - [x] 1.7 Checkpoint — tooling baseline
    - Confirm `npm run test` exits 0 (zero tests = zero failures), `npm run build` exits 0, and `npx eslint src/` exits 0.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 2. Narrative engine, graph validation, intent classification and tests
  - [x] 2.1 Define all TypeScript interfaces and types for the Narrative Engine
    - Create `src/engine/types.ts` exporting: `DialogueNode`, `ChoiceNode`, `ConvergenceNode`, `EndingNode`, `NarrativeNode`, `NodeId`, `Intent`, `IntentDefinition`, `Branch`, `DefaultBranch`, `IntentClassifier`, `Chapter` (aliased to `Chapter_Definition`), `Chapter_Definition`, `SessionState`, `AdvanceResult`.
    - Match every field exactly to the shapes specified in the design document's Components and Interfaces section.
    - _Requirements: 2.1, 2.2, 2.7, 3.1, 3.7_

  - [x] 2.2 Implement the keyword `IntentClassifier` in `classifiers.ts`
    - Create `src/engine/classifiers.ts` exporting `keywordClassifier: IntentClassifier`.
    - Normalise the input (`.toLowerCase().trim()`), then iterate over the provided `IntentDefinition[]` in order; return the first `IntentDefinition.label` whose `keywords` array contains a word that appears in the normalised response (whole-word substring match is acceptable for MVP). Return `null` if no keyword matches.
    - The function must be stateless and deterministic (Requirements 3.8, 6 — Property 7).
    - _Requirements: 3.7, 3.8, 3.10_

  - [x] 2.3 Implement `createSession`
    - Create `src/engine/narrativeEngine.ts` and implement `createSession(chapter, seed?)`.
    - Returned `SessionState`: `currentNodeId === chapter.startNodeId`, `branchHistory: []`, `complete: false`, `seed` equals the provided value or `Date.now()`.
    - _Requirements: 2.3, 9.2_

  - [x] 2.4 Implement `validateChapter`
    - Add `validateChapter(chapter: Chapter_Definition): string[]` to `narrativeEngine.ts`.
    - Detect and report all four error categories:
      1. `startNodeId` not present in `nodes`.
      2. Any `targetNodeId` (Branch, DefaultBranch, `nextNodeId`) that does not resolve to an existing node.
      3. `defaultBranch.targetNodeId === choiceNode.id` (self-loop).
      4. Nodes unreachable from `startNodeId`, and nodes from which no EndingNode is reachable (dead-end detection via BFS/DFS).
    - Return an empty array for a structurally valid chapter.
    - _Requirements: 2.1, 3.5, 3.11_

  - [x] 2.5 Implement `classifyAndAdvance`
    - Add `classifyAndAdvance(response, session, chapter, classifier?)` to `narrativeEngine.ts`.
    - Default `classifier` to `keywordClassifier`.
    - On match: return `AdvanceResult` with the matched Branch's `targetNodeId` as `nextNode`, include `confirmationTransmissionId` in `transmissionsToPlay` if present, update `branchHistory`, advance `currentNodeId`.
    - On null: take `defaultBranch`; include `clarificationTransmissionId` in `transmissionsToPlay` if present, then advance.
    - If the resolved `nextNode` has `kind === 'ending'`, set `complete: true` in the returned `sessionState`.
    - Must be a pure function (no side effects, no I/O).
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.11_

  - [x] 2.6 Implement `advanceAuto`
    - Add `advanceAuto(session, chapter)` to `narrativeEngine.ts`.
    - Works on `DialogueNode` and `ConvergenceNode`: return `nextNodeId` as `nextNode.id` and all `transmissions` ids in `transmissionsToPlay`.
    - For nodes with a `variations` array, select the variation list at index `session.seed % variations.length` instead of the base `transmissions`.
    - If the resolved `nextNode` has `kind === 'ending'`, set `complete: true`.
    - _Requirements: 2.3, 2.7_

  - [x] 2.7 Write Vitest unit tests for the Narrative Engine
    - Create `src/engine/__tests__/narrativeEngine.test.ts`.
    - Cover all cases listed in the design's Unit Tests section:
      - `createSession` returns correct initial state.
      - `classifyAndAdvance` with matching intent returns Branch's `targetNodeId`.
      - `classifyAndAdvance` with null classifier result returns DefaultBranch `targetNodeId`.
      - `classifyAndAdvance` with null classifier + ClarificationTransmission includes that id in `transmissionsToPlay`.
      - `advanceAuto` on a `DialogueNode` returns `nextNodeId` and all transmission ids.
      - `advanceAuto` on a `ConvergenceNode` returns `nextNodeId`.
      - Ending node reached: `sessionState.complete === true`.
      - `validateChapter` returns non-empty errors when a DefaultBranch targets its own ChoiceNode.
    - _Requirements: 2.3, 2.4, 3.2, 3.3, 3.5_

  - [x]* 2.8 Write property test — Property 1: session starts at beginning node
    - File: `src/engine/__tests__/properties.test.ts`
    - `// Feature: dead-air-web-mvp, Property 1: Session always starts at the chapter's beginning node`
    - Generate arbitrary valid `Chapter_Definition` values; for each, assert `createSession(chapter).currentNodeId === chapter.startNodeId`, `branchHistory` is empty, `complete === false`.
    - Minimum 100 runs.
    - **Validates: Requirements 2.3, 9.2**
    - _Requirements: 2.3, 9.2_

  - [x]* 2.9 Write property test — Property 2: intent match selects correct branch
    - `// Feature: dead-air-web-mvp, Property 2: Intent match selects the correct branch`
    - Generate arbitrary chapter + ChoiceNode + classifier returning a matching Intent; assert `nextNode.id` equals that Branch's `targetNodeId`.
    - **Validates: Requirements 3.1, 3.2**
    - _Requirements: 3.1, 3.2_

  - [x]* 2.10 Write property test — Property 3: unmatched intent takes DefaultBranch
    - `// Feature: dead-air-web-mvp, Property 3: Unmatched intent takes DefaultBranch`
    - Inject a classifier that always returns `null`; assert `nextNode.id` equals `defaultBranch.targetNodeId` for every arbitrary chapter and response string.
    - **Validates: Requirements 3.3, 3.4**
    - _Requirements: 3.3, 3.4_

  - [x]* 2.11 Write property test — Property 4: every player response results in progression
    - `// Feature: dead-air-web-mvp, Property 4: Every player response results in progression`
    - Arbitrary chapter + arbitrary Player_Response string; assert `classifyAndAdvance` always returns a valid `AdvanceResult` with `nextNode.id` present in `chapter.nodes`.
    - **Validates: Requirements 3.4**
    - _Requirements: 3.4_

  - [x]* 2.12 Write property test — Property 5: ending node locks session
    - `// Feature: dead-air-web-mvp, Property 5: Ending node locks the session for any input`
    - Construct a session where `currentNodeId` points to an `EndingNode`; assert `classifyAndAdvance` returns `sessionState.complete === true` for any response.
    - **Validates: Requirements 2.4, 9.3**
    - _Requirements: 2.4, 9.3_

  - [x]* 2.13 Write property test — Property 6: classifyAndAdvance is a pure function
    - `// Feature: dead-air-web-mvp, Property 6: Response evaluation is a pure function`
    - Call `classifyAndAdvance` twice with identical inputs; assert deep equality of both results.
    - **Validates: Requirements 3.6**
    - _Requirements: 3.6_

  - [x]* 2.14 Write property test — Property 7: classification is case-insensitive
    - `// Feature: dead-air-web-mvp, Property 7: Intent classification is case-insensitive (keyword classifier)`
    - For any response `r` that the keyword classifier maps to Intent `i`, assert that `r.toUpperCase()` and `r.toLowerCase()` and an arbitrary mixed-case permutation each produce the same Intent `i`.
    - **Validates: Requirements 3.8**
    - _Requirements: 3.8_

  - [x]* 2.15 Write property test — Property 8: pluggable IntentClassifier is honoured
    - `// Feature: dead-air-web-mvp, Property 8: Pluggable IntentClassifier is honoured`
    - Inject an arbitrary deterministic classifier returning Intent `i`; assert `classifyAndAdvance` selects the Branch associated with `i` without overriding it.
    - **Validates: Requirements 3.7**
    - _Requirements: 3.7_

  - [x]* 2.16 Write property test — Property 10: DefaultBranch never targets own ChoiceNode
    - `// Feature: dead-air-web-mvp, Property 10: DefaultBranch never targets its own ChoiceNode`
    - Construct a `Chapter_Definition` where any `DefaultBranch.targetNodeId === choiceNode.id`; assert `validateChapter` returns a non-empty error array.
    - **Validates: Requirements 3.5, 3.11**
    - _Requirements: 3.5, 3.11_

  - [ ] 2.17 Checkpoint — engine milestone complete
    - Run `npm run test`; all unit and property tests must pass. Run `npx eslint src/engine/` and confirm zero violations of the import boundary rule.
    - Ensure all tests pass, ask the user if questions arise.

- [x] 3. Minimal playable browser experience with text input and placeholder dialogue
  - [x] 3.1 Create `chapter-01.json` with placeholder content
    - Create `src/content/chapter-01.json` matching the `Chapter_Definition` schema from the design.
    - Include at least one `DialogueNode`, three `ChoiceNode`s, one `ConvergenceNode`, and two `EndingNode`s.
    - Use placeholder transmission ids (e.g. `"tx-placeholder-1"`) — no audio files yet.
    - Ensure `validateChapter` returns an empty array for this file.
    - _Requirements: 2.1, 2.2_

  - [x] 3.2 Create a stub `PlaybackController` that skips playback
    - Create `src/ui/playback/PlaybackController.ts`.
    - In this milestone the controller receives `transmissionsToPlay: string[]` and immediately calls its `onComplete` callback — no `AudioSystem` involvement yet.
    - Export a typed class with a `drain(ids: string[], onComplete: () => void): void` method.
    - _Requirements: 4.6_

  - [x] 3.3 Implement `useGameSession` custom hook (text mode only)
    - Create `src/ui/hooks/useGameSession.ts`.
    - Hold state: `phase` (`'start' | 'mic-prompt' | 'playing' | 'end'`), `sessionState`, `inputMode` (`'text'` only for this milestone), `pttPhase` (`'idle'`), `isPlaying`, `recoveryMessage`.
    - Wire `createSession`, `classifyAndAdvance`, `advanceAuto`, and the stub `PlaybackController`.
    - Expose: `startSession()`, `submitResponse(text: string)`, computed `currentNode`.
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

  - [x] 3.4 Implement `StartScreen` component
    - Create `src/ui/components/StartScreen.tsx`.
    - Renders a "Begin" button; on click calls `useGameSession.startSession()` which transitions `phase` to `'mic-prompt'` (and in this milestone immediately transitions to `'playing'` since mic prompt is not yet functional).
    - _Requirements: 9.1_

  - [x] 3.5 Implement `TextInputFallback` component
    - Create `src/ui/components/TextInputFallback.tsx`.
    - Text field + submit button; on submit calls `useGameSession.submitResponse(text)` and clears the field.
    - Disabled while `isPlaying` is true or `sessionState.complete` is true.
    - _Requirements: 7.1, 7.2, 7.3, 7.4_

  - [x] 3.6 Implement `EndScreen` component
    - Create `src/ui/components/EndScreen.tsx`.
    - Displays a closing message and a "Play again" button; on click calls `useGameSession.startSession()` to reset the session.
    - _Requirements: 9.3, 9.4_

  - [x] 3.7 Implement `App.tsx` and wire all milestone-3 components
    - Create `src/ui/components/App.tsx`.
    - Conditionally renders `StartScreen`, `TextInputFallback`, or `EndScreen` based on `phase` and `sessionState.complete`.
    - Import `chapter-01.json` and pass it to `useGameSession`.
    - Mount the app in `src/main.tsx`.
    - _Requirements: 1.1, 9.1, 9.2, 9.3_

  - [x] 3.8 Checkpoint — text-only playable build
    - Run `npm run build` and open the production preview. Confirm: start screen appears, clicking Begin shows the text input, submitting responses advances through dialogue nodes and choice nodes, and reaching any EndingNode shows the end screen. Ensure all tests pass, ask the user if questions arise.

- [x] 4. Audio playback, transmission sequencing and radio effects
  - [x] 4.1 Define HAL interfaces in `src/hal/types.ts`
    - Create `src/hal/types.ts` exporting `IPTTSource`, `IMicrophoneSource`, and `IAudioOutput` with the exact signatures from the design's HAL Interfaces section.
    - Export each as a TypeScript `interface`; no implementation code in this file.
    - _Requirements: 8.1_

  - [x] 4.2 Create `BrowserHAL` — `IAudioOutput` only
    - Create `src/hal/BrowserHAL.ts` implementing `IAudioOutput`.
    - Constructor accepts an `AudioContext`; `getDestination()` returns `audioContext.destination`.
    - IPTTSource and IMicrophoneSource stubs (empty implementations) are added in milestone 5 — leave them as `TODO` comments.
    - _Requirements: 8.2, 8.3_

  - [x] 4.3 Define `ITransmissionPlayer` interface and create `AudioSystem`
    - Add `ITransmissionPlayer` to `src/audio/AudioSystem.ts` (or a shared types file within `src/audio/`).
    - Implement `AudioSystem` with:
      - Bounded FIFO queue `private queue: string[] = []` (max 2 items).
      - `enqueue(id): boolean` — returns `false` and logs `console.warn` when queue already holds 2 items; otherwise pushes and returns `true`.
      - Each play call creates a **new** `AudioBufferSourceNode` (never reuses a node).
      - Audio node chain: `BufferSource → WaveShaperNode (sigmoid, amount ≈ 50) → BiquadFilterNode (bandpass, frequency 1500, Q 1.5) → IAudioOutput.getDestination()`.
      - On `onended`: shift queue; if non-empty, play next; dispatch `playback:complete` after every item.
    - `ITransmissionPlayer` extends `EventTarget`.
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

  - [x] 4.4 Create `StubAudioSystem`
    - Create `src/audio/StubAudioSystem.ts` implementing `ITransmissionPlayer`.
    - `enqueue()` always returns `true` and **synchronously** dispatches `playback:complete` after a `setTimeout(0)` tick (not truly synchronous to allow React state updates, but zero-delay).
    - Used when `?e2e=1` is present in the URL.
    - _Requirements: 1.4_

  - [x] 4.5 Create `TransmissionManifest` and pre-fetch audio clips
    - Create `src/audio/transmissions.json` with an empty manifest object `{}` for now (real clips added in milestone 7).
    - Add a `preloadTransmissions(manifest, audioContext): Promise<Map<string, AudioBuffer>>` function in `src/audio/AudioSystem.ts` that fetches each file via `fetch()`, decodes via `AudioContext.decodeAudioData()`, and returns a Map. On fetch or decode failure, logs the error and omits that id from the Map.
    - Wire `preloadTransmissions` into `useGameSession` so it runs at session start; the `AudioSystem` uses the returned Map during playback. If a clip is missing at playback time, emit `playback:complete` immediately.
    - _Requirements: 4.3, 4.4_

  - [x] 4.6 Upgrade `PlaybackController` to use `AudioSystem`
    - Replace the stub drain logic with the real sequential drain loop: enqueue one id at a time into `AudioSystem`, wait for `playback:complete`, then enqueue the next.
    - Activate `StubAudioSystem` when `new URL(window.location.href).searchParams.get('e2e') === '1'`.
    - _Requirements: 4.6, 1.4_

  - [x]* 4.7 Write property test — Property 9: TransmissionQueue rejects when full
    - `// Feature: dead-air-web-mvp, Property 9: TransmissionQueue rejects when full`
    - Pre-fill the queue with 2 items; call `enqueue()` a third time; assert return value is `false` and queue length stays at 2.
    - Use Vitest + jsdom (no real `AudioContext` needed — mock the audio layer).
    - **Validates: Requirements 4.1, 4.7 (design)**
    - _Requirements: 4.1_

  - [x] 4.8 Checkpoint — audio milestone complete
    - Run `npm run test`. Open the app in Chromium, begin a session, and confirm audio plays (even silence/404-graceful) and the experience advances. Confirm `?e2e=1` skips audio without stalling. Ensure all tests pass, ask the user if questions arise.

- [ ] 5. Push-to-talk and speech recognition with graceful fallback
  - [x] 5.1 Complete `BrowserHAL` — `IPTTSource` and `IMicrophoneSource`
    - In `src/hal/BrowserHAL.ts`, implement `IPTTSource` by listening to `pointerdown`/`pointerup` on the PTT button element (passed as a constructor argument or set via a `bindPTTElement(el)` method) and re-emitting `ptt:pressed` / `ptt:released` events.
    - Implement `IMicrophoneSource`: wrap `navigator.mediaDevices.getUserMedia({ audio: true })`; cache the returned `MediaStream`; a second call reuses the cached stream.
    - `BrowserHAL` must contain no narrative logic, state management, or UI rendering code (Requirement 8.4).
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

  - [x] 5.2 Implement `SpeechRecognizer`
    - Create `src/speech/SpeechRecognizer.ts` implementing `ISpeechRecognizer`.
    - Constructor: check for `window.SpeechRecognition ?? window.webkitSpeechRecognition`; if absent, emit `{ type: 'unavailable' }` immediately.
    - `start()` (no args, MVP default mic path): create a new `SpeechRecognition` instance with `interimResults: false`, `continuous: false`; call `recognition.start()` with no arguments.
    - `stop()`: call `recognition.stop()` and return immediately; transcript arrives asynchronously via `onresult`.
    - Emit `{ type: 'transcript', text }` on `onresult` (empty string when result is empty).
    - Emit `{ type: 'permission-denied' }` on `onerror` with `error === 'not-allowed'`.
    - Never use `webkitSpeechRecognition.stream`.
    - Returns plain text strings with no dependency on UI components.
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [x] 5.3 Create `MicPermissionPrompt` component
    - Create `src/ui/components/MicPermissionPrompt.tsx`.
    - Displays an explanation of why mic access is needed and a "Grant access" button.
    - On button click, calls `IMicrophoneSource.getStream()` (via a prop or context) to trigger the browser permission dialog.
    - On success, transitions to `'playing'` phase.
    - On denial (`getStream()` rejects), transitions to `'playing'` with `inputMode: 'text'` and displays a "continuing in text mode" message.
    - _Requirements: 10.1, 10.2, 10.3_

  - [x] 5.4 Implement `usePTT` hook
    - Create `src/ui/hooks/usePTT.ts`.
    - Subscribes to `ptt:pressed` and `ptt:released` from an `IPTTSource`.
    - On `ptt:pressed`: calls `SpeechRecognizer.start()`; sets `pttPhase: 'recording'`.
    - On `ptt:released`: calls `SpeechRecognizer.stop()`; sets `pttPhase: 'processing'`; starts the 3-second timeout.
    - On `transcript` event: clears timeout; delivers transcript to `useGameSession.submitResponse()`; sets `pttPhase: 'idle'`.
    - On timeout: sets `pttPhase: 'idle'`; sets `recoveryMessage: 'No response detected — try again or switch to text'`; does NOT call `submitResponse()`.
    - On `unavailable` or `permission-denied`: sets `inputMode: 'text'`.
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 6.2, 6.3_

  - [x] 5.5 Wire `MicPermissionPrompt`, `usePTT`, and `SpeechRecognizer` into `App.tsx`
    - Render `MicPermissionPrompt` when `phase === 'mic-prompt'`.
    - Instantiate `SpeechRecognizer` and `BrowserHAL` once inside `App`; pass them to `usePTT` and `useGameSession`.
    - Render `TextInputFallback` when `inputMode === 'text'` or `pttPhase !== 'idle'` and the player has opted in.
    - Display `recoveryMessage` near the PTT area when non-null; clear it on next PTT press or text input activation.
    - _Requirements: 5.1, 5.4, 6.2, 6.3, 7.1, 7.2, 7.4, 10.1_

  - [ ] 5.6 Checkpoint — PTT and speech recognition milestone complete
    - Open the app in Chromium. Confirm: mic permission prompt appears, granting permission enables PTT, holding PTT shows recording indicator, releasing starts 3-second countdown, speaking produces a response, timeout shows the recovery message. Confirm text input still works. Ensure all tests pass, ask the user if questions arise.

- [ ] 6. Walkie-talkie interface and visual polish
  - [x] 6.1 Implement `WalkieTalkie` component shell
    - Create `src/ui/components/WalkieTalkie.tsx` as the root game view.
    - Renders a walkie-talkie-shaped container with placeholder regions for antenna, speaker grille, status strip, and PTT button.
    - Accepts `sessionState`, `pttPhase`, `isPlaying`, `inputMode`, and `recoveryMessage` as props (or via context).
    - _Requirements: 5.5, 5.6_

  - [x] 6.2 Implement `PTTButton` component with three visual states
    - Create `src/ui/components/PTTButton.tsx`.
    - Renders distinct visual states for `pttPhase === 'idle'`, `'recording'`, and `'processing'`.
    - Fires HAL PTT signals via `pointerdown`/`pointerup` handlers bound to `BrowserHAL`.
    - Disabled (non-interactive) when `inputMode === 'text'` or `isPlaying` is true.
    - _Requirements: 5.1, 5.5, 5.6, 7.4_

  - [x] 6.3 Implement `RecordingIndicator` component
    - Create `src/ui/components/RecordingIndicator.tsx`.
    - Animated visual (pulsing or blinking) shown while `pttPhase === 'recording'`.
    - Hidden otherwise.
    - _Requirements: 5.1, 5.5_

  - [x] 6.4 Add antenna, speaker grille, status strip, and radio-static atmosphere to `WalkieTalkie`
    - Add SVG or CSS art for antenna and speaker grille (decorative only).
    - Status strip: displays current `pttPhase` label or `recoveryMessage` when set.
    - Apply a monochrome / green-phosphor or desaturated colour palette to reinforce atmospheric fidelity.
    - No new logic — purely visual; all state comes from existing hook values.
    - _Requirements: 4.2_

  - [x] 6.5 Integrate `WalkieTalkie` into `App.tsx`
    - Replace the previous bare-bones playing-phase render with `<WalkieTalkie>` containing `PTTButton`, `RecordingIndicator`, status strip, and optionally `TextInputFallback`.
    - Ensure the layout is responsive (readable on a 375 px wide mobile viewport and a 1280 px desktop).
    - _Requirements: 1.2_

  - [ ] 6.6 Checkpoint — visual polish milestone complete
    - Open the app in a browser. Confirm walkie-talkie shape renders, all three PTT visual states are distinguishable, the recording indicator animates, and the status strip updates correctly. Ensure all tests pass, ask the user if questions arise.

- [ ] 7. Full chapter integration, E2E tests and deployment preparation
  - [ ] 7.1 Author complete `chapter-01.json` with real narrative content
    - Replace placeholder transmissions in `src/content/chapter-01.json` with actual narrative node and transmission id structure for a 5–8 minute chapter:
      - At least 1 `DialogueNode`, 3 `ChoiceNode`s, 1 `ConvergenceNode`, 2+ `EndingNode`s.
      - Keyword lists per intent (minimum 5 keywords per intent).
      - At least one `DialogueVariation` (a node with a `variations` array).
      - `ClarificationTransmission` on at least one `DefaultBranch`.
    - Run `validateChapter(chapter)` in a one-off script or test; assert it returns `[]`.
    - _Requirements: 2.1, 2.2, 2.5, 2.6, 2.7, 3.5, 3.10_

  - [ ] 7.2 Add real MP3 clips to `public/audio/` and update `transmissions.json`
    - Place pre-generated MP3 files in `public/audio/` for every transmission id referenced in `chapter-01.json`.
    - Update `src/audio/transmissions.json` with each id mapped to `{ file, durationMs }`.
    - Confirm that `preloadTransmissions` loads all clips without errors in Chromium DevTools Network tab.
    - _Requirements: 4.2, 4.3_

  - [ ] 7.3 Write Playwright E2E smoke test
    - Create `e2e/smoke.spec.ts`.
    - Test steps:
      1. Load `http://localhost:4173?e2e=1`.
      2. Grant microphone permission via `page.context().grantPermissions(['microphone'])`.
      3. Click "Begin" and confirm the walkie-talkie interface renders.
      4. Submit three text-mode responses using `TextInputFallback` to reach an `EndingNode`.
      5. Assert the end screen appears within 5 seconds.
    - Run against `vite build && vite preview`.
    - _Requirements: 1.4_

  - [ ]* 7.4 Add BrowserHAL PTT signal routing integration test
    - In `src/hal/__tests__/BrowserHAL.test.ts` (Vitest + jsdom):
      - Create a mock PTT button DOM element.
      - Instantiate `BrowserHAL` and bind it to that element.
      - Dispatch `pointerdown`; assert `ptt:pressed` event fires.
      - Dispatch `pointerup`; assert `ptt:released` event fires.
    - _Requirements: 8.2, 8.3_

  - [ ]* 7.5 Add `SpeechRecognizer` unavailable and permission-denied integration tests
    - In `src/speech/__tests__/SpeechRecognizer.test.ts` (Vitest + jsdom):
      - Delete `window.SpeechRecognition` and `window.webkitSpeechRecognition`; assert `unavailable` event emitted on construction.
      - Mock `onerror` with `{ error: 'not-allowed' }`; assert `permission-denied` event emitted.
    - _Requirements: 6.2, 6.3_

  - [ ] 7.6 Verify static build and write `README.md`
    - Run `npm run build`; confirm `dist/` contains only static files with no server-side dependencies.
    - Write `dev/README.md` with: prerequisites, `npm install`, `npm run dev` (note: run manually in terminal), `npm run test`, `npm run e2e`, `npm run build`, how to add a new chapter.
    - _Requirements: 1.1_

  - [ ] 7.7 Final checkpoint — full integration
    - Run `npm run test` (all Vitest tests pass), then `npm run build && npx vite preview &` and `npm run e2e` (Playwright smoke test passes within 5 seconds). Ensure all tests pass, ask the user if questions arise.

## Milestone 5 Verification Closure

### User-confirmed manual browser results

- Voice response `answer` selected `answering-path`.
- Voice response `decline answer` selected `listening-path`.
- The session returned to an unlocked, idle state after the response flow.
- Three consecutive `yes` voice choices completed the chapter.
- Active playback blocked push-to-talk input.

### Automated verification completed

- `src/hal/BrowserHAL.test.ts` verifies PTT press/release event routing and cached microphone-stream access.
- `src/speech/SpeechRecognizer.test.ts` verifies unavailable recognition, result forwarding, non-permission recognition errors, and `not-allowed` permission denial.
- `src/ui/hooks/usePTT.test.tsx` verifies that releasing PTT without a transcript reaches idle after exactly 3 seconds, shows the recovery message, and does not submit a response.
- `src/ui/components/TextInputFallback.test.tsx` and `src/App.test.tsx` verify typed submission, disabled typed controls during playback, and complete text-mode chapter paths.

### Still requiring manual browser verification

The following were **not manually verified by the user in this closure** and remain open: the browser microphone permission prompt, granting microphone access, recording indicator while holding PTT, visible processing/countdown behavior after release, real-browser timeout recovery message, native Web Speech permission denial and unavailable-API fallback into text mode, and typed fallback after a native speech failure. These are not represented as manually verified acceptance scenarios.

### Task status rationale

Tasks 5.1–5.5 are checked because their implementation contracts are covered by automated tests and component integration. Task 5.6 remains unchecked because its complete browser acceptance criteria have not been manually verified in this closure. The M5 milestone remains unchecked.

## Milestone 7 Native-browser QA checklist — unverified

The following native-browser scenarios are intentionally retained as **unverified**. They are M7 QA work, not completed acceptance evidence:

- [ ] Verify the browser microphone permission prompt appears and that granting access enables PTT.
- [ ] Verify the recording indicator remains visible while the physical PTT control is held.
- [ ] Verify the processing/countdown state is visible after PTT release.
- [ ] Verify the real-browser three-second timeout shows the recovery message.
- [ ] Verify native Web Speech permission denial and unavailable-API fallback enter text mode.
- [ ] Verify typed fallback remains usable after a native speech failure.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP iteration, but property tests directly validate correctness properties from the design document and are strongly recommended.
- Each milestone ends with a checkpoint task that confirms all tests pass and the build is runnable; do not advance to the next milestone until the checkpoint passes.
- The Narrative Engine (`src/engine/`) must import nothing from React, the DOM, or any browser API — this is enforced by the ESLint import boundary rule added in task 1.3.
- `AudioSystem.enqueue()` returns a `boolean`; `false` must be accompanied by `console.warn` and must never silently lose a transmission.
- Every audio play call creates a fresh `AudioBufferSourceNode`; reusing a node is a Web Audio API error.
- `StubAudioSystem` fires `playback:complete` after a `setTimeout(0)` tick (zero-delay, not synchronous) so React state updates process correctly between events.
- Physical hardware integration (`IMicrophoneSource` for external devices) is scaffolded (the interface exists and `BrowserHAL` wires `getUserMedia` once at permission time) but no physical device code is written in this MVP.
- Deferred audio tuning: retain the active M4 radio-effect values. Consider A/B processing bypass, adjustable bandpass frequency/Q and distortion, independent static/interference controls, and source-clip volume normalization only in a future audio-focused milestone.
- All tasks are runnable locally with no external paid services.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["1.3", "1.4", "1.5", "1.6"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2", "2.3", "2.4"] },
    { "id": 4, "tasks": ["2.5", "2.6"] },
    { "id": 5, "tasks": ["2.7", "2.8", "2.9", "2.10", "2.11", "2.12", "2.13", "2.14", "2.15", "2.16"] },
    { "id": 6, "tasks": ["3.1", "3.2"] },
    { "id": 7, "tasks": ["3.3"] },
    { "id": 8, "tasks": ["3.4", "3.5", "3.6"] },
    { "id": 9, "tasks": ["3.7"] },
    { "id": 10, "tasks": ["4.1"] },
    { "id": 11, "tasks": ["4.2", "4.3"] },
    { "id": 12, "tasks": ["4.4", "4.5"] },
    { "id": 13, "tasks": ["4.6", "4.7"] },
    { "id": 14, "tasks": ["5.1", "5.2"] },
    { "id": 15, "tasks": ["5.3", "5.4"] },
    { "id": 16, "tasks": ["5.5"] },
    { "id": 17, "tasks": ["6.1"] },
    { "id": 18, "tasks": ["6.2", "6.3"] },
    { "id": 19, "tasks": ["6.4"] },
    { "id": 20, "tasks": ["6.5"] },
    { "id": 21, "tasks": ["7.1", "7.2"] },
    { "id": 22, "tasks": ["7.3", "7.4", "7.5"] },
    { "id": 23, "tasks": ["7.6"] }
  ]
}
```
