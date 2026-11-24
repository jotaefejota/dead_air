# Design Document

## Overview

Dead Air is a single-page, browser-only interactive narrative delivered as a static Vite/React/TypeScript build. The player receives pre-authored audio transmissions through a simulated walkie-talkie, responds via push-to-talk (PTT) speech or typed text, and the narrative engine selects a pre-authored narrative branch based on the player's intent. The MVP contains one complete chapter playable in approximately five to eight minutes.

The system is intentionally split into five independent subsystems — Narrative Engine, Audio System, Speech Recognizer, UI, and HAL — connected only through typed interfaces. The HAL is the seam between browser primitives (DOM events, Web Audio API) and the application logic above it, so that a future physical radio device can be swapped in by replacing only the HAL implementation.

### Design Goals

- **Zero backend**: the entire application ships as static files; no server runtime is required beyond a file host.
- **Clean subsystem boundaries**: each subsystem exposes a typed interface and has no direct dependency on the internals of another.
- **Graceful degradation**: if the Web Speech API is unavailable or microphone access is denied, the experience continues with text input.
- **Atmospheric fidelity**: Web Audio API bandpass and distortion processing makes transmissions sound like a physical radio receiver.
- **Guaranteed progression**: every player response results in story advancement — there are no dead ends, wrong answers, or failure states.

---

## Architecture

### Subsystem Dependency Graph

```mermaid
graph TD
    UI["UI (React)"]
    NE["Narrative Engine"]
    AS["Audio System"]
    SR["Speech Recognizer"]
    HAL["HAL Interface"]
    BHAL["BrowserHAL"]

    UI -->|"calls classifyAndAdvance()"| NE
    UI -->|"subscribes to events"| SR
    UI -->|"subscribes to events"| AS
    NE -->|"returns TransmissionId"| UI
    UI -->|"calls enqueue()"| AS
    BHAL -->|"implements"| HAL
    HAL -->|"routes PTT signals (IPTTSource)"| UI
    HAL -->|"routes audio output (IAudioOutput)"| AS
    HAL -->|"provides stream (IMicrophoneSource — external device only)"| SR
    SR -->|"plain text transcript"| UI
```

The UI is the orchestrator: it receives events from SR and AS, calls the Narrative Engine as a pure function, and delegates playback to AS. The HAL sits below both AS and UI, normalising hardware signals. `IMicrophoneSource` is used once at permission-prompt time (browser MVP) and by the Speech Recognizer only when routing audio from an external device.

### Runtime Data Flow — Normal Play Cycle

```mermaid
sequenceDiagram
    participant Player
    participant UI
    participant HAL
    participant SR as Speech Recognizer
    participant NE as Narrative Engine
    participant AS as Audio System

    Player->>HAL: PTT pressed
    HAL->>UI: ptt:pressed event
    UI->>SR: start()
    SR-->>UI: recording indicator on
    Player->>HAL: PTT released
    HAL->>UI: ptt:released event
    UI->>SR: stop()
    Note over UI,SR: stop() is non-blocking — transcript arrives asynchronously via onEvent callback
    UI->>UI: enter pttPhase='processing'; start 3-second timeout
    alt transcript arrives within 3 seconds
        SR-->>UI: onEvent({ type: 'transcript', text })
        UI->>UI: clear timeout
    else timeout fires (no transcript within 3 s)
        UI->>UI: cancel submission; pttPhase='idle'; set recoveryMessage
        Note over UI: "No response detected — try again or switch to text"
        Note over UI: Narrative Engine SessionState is NOT changed
    end
    Note over UI,SR: Only the transcript-arrives branch continues to NE
    UI->>NE: classifyAndAdvance(transcript, session, chapter)
    NE-->>UI: { nextNode, transmissionsToPlay, sessionState }
    UI->>AS: enqueue(transmissionId)
    AS-->>UI: playback:complete event
    loop for each id in transmissionsToPlay
        UI->>AS: enqueue(id)
        AS-->>UI: playback:complete event
    end
    Note over UI,AS: PlaybackController enqueues one clip at a time, waiting for playback:complete before the next
    UI->>UI: advance to nextState, pttPhase='idle', enable PTT
```

### Session Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> StartScreen
    StartScreen --> MicPermissionPrompt : player confirms
    MicPermissionPrompt --> DialogueNode : permission granted
    MicPermissionPrompt --> DialogueNodeTextMode : permission denied
    DialogueNode --> ChoiceNode : all transmissions played
    DialogueNodeTextMode --> ChoiceNode : all transmissions played
    ChoiceNode --> DialogueNode : intent matched → branch selected
    ChoiceNode --> ConvergenceNode : branch targets convergence
    ChoiceNode --> DialogueNode : DefaultBranch taken (± ClarificationTransmission)
    ConvergenceNode --> DialogueNode : convergence node auto-advances
    ConvergenceNode --> ChoiceNode : convergence node leads to choice
    DialogueNode --> EndingNode : chapter arc complete
    ChoiceNode --> EndingNode : final choice leads to ending
    EndingNode --> EndScreen : any EndingNode → EndScreen
    EndScreen --> [*]
    EndScreen --> StartScreen : player replays
```

---

## Components and Interfaces

### HAL Interfaces

```typescript
/** PTT signal contract — implemented by BrowserHAL and future physical HAL */
interface IPTTSource extends EventTarget {
  /** Fires when the PTT button (physical or virtual) is pressed. */
  addEventListener(type: 'ptt:pressed',  listener: () => void): void;
  /** Fires when the PTT button is released. */
  addEventListener(type: 'ptt:released', listener: () => void): void;
}

/** Microphone access contract — isolates getUserMedia from the rest of the app.
 *  Primary use is external device routing (future hardware path).
 *  In the browser MVP, getStream() is called once during the MicPermissionPrompt
 *  flow to trigger the browser permission dialog. During normal speech recognition,
 *  SpeechRecognition.start() is called with no arguments and IMicrophoneSource is
 *  NOT involved. */
interface IMicrophoneSource {
  /** Returns a live MediaStream.
   *  In the MVP this is called once at permission-prompt time only.
   *  For external device routing, the caller extracts an AudioTrack and passes it
   *  to SpeechRecognition.start(audioTrack). webkitSpeechRecognition.stream is
   *  never used.
   *  Result is cached: a second call reuses the existing stream. */
  getStream(): Promise<MediaStream>;
}

/** Audio output routing contract */
interface IAudioOutput {
  /** Returns the AudioContext destination that all audio should route through. */
  getDestination(): AudioDestinationNode;
}
```

All three interfaces are exported from `src/hal/types.ts`.

**BrowserHAL** fulfils all three interfaces for the MVP:
- `IPTTSource`: listens to `pointerdown`/`pointerup` on the on-screen PTT button and re-emits `ptt:pressed` / `ptt:released`.
- `IMicrophoneSource`: wraps `navigator.mediaDevices.getUserMedia({ audio: true })`; called **once** during the `MicPermissionPrompt` flow to satisfy the browser permission dialog. The resolved `MediaStream` is cached. It is **not** called on each PTT press — during normal speech recognition `SpeechRecognition.start()` is called with no arguments and the browser uses its default mic.
- `IAudioOutput`: wraps the shared `AudioContext` and returns its `destination`.

BrowserHAL contains no narrative logic, state management, or UI rendering code (Requirement 8.4).

---

### Narrative Engine

The Narrative Engine is a **pure module** — it has no imports from React, the DOM, or any other subsystem (Requirement 3.6).

```typescript
// ── Node types ────────────────────────────────────────────────────────────

/** A node that plays one or more transmissions and auto-advances. */
interface DialogueNode {
  id: NodeId;
  kind: 'dialogue';
  /** Ordered list of transmission ids to play. Supports DialogueVariations:
   *  if variations is present, the engine picks one per session. */
  transmissions: string[];          // sequential clips, all played in order
  variations?: string[][];          // alternative transmission lists (one picked per session)
  nextNodeId: NodeId;               // auto-advances here when transmissions finish
}

/** A node that prompts the player and waits for a response. */
interface ChoiceNode {
  id: NodeId;
  kind: 'choice';
  promptTransmissionId: string;     // the question/prompt to play
  branches: Branch[];               // ordered list; first match wins
  defaultBranch: DefaultBranch;     // always taken when no branch matches
}

/** A node that multiple branches may target; auto-advances like a DialogueNode. */
interface ConvergenceNode {
  id: NodeId;
  kind: 'convergence';
  transmissions: string[];
  nextNodeId: NodeId;
}

/** Terminal node.
 *  A chapter may have multiple EndingNodes. The node reached is determined
 *  by which Branch is taken at the final ChoiceNode — not by a single fixed ending. */
interface EndingNode {
  id: NodeId;
  kind: 'ending';
  transmissionId: string;
}

type NarrativeNode = DialogueNode | ChoiceNode | ConvergenceNode | EndingNode;
type NodeId = string;

// ── Branch / Intent ───────────────────────────────────────────────────────

/** A named label representing the narrative meaning of a player response. */
type Intent = string;   // e.g. 'agree', 'refuse', 'ask-more', 'stay-silent'

/** An intent label paired with its matching keyword list for the keyword classifier. */
interface IntentDefinition {
  label: Intent;           // e.g. 'agree'
  keywords: string[];      // e.g. ['yes', 'sure', 'okay', 'alright', 'of course']
}

/** An outgoing edge from a ChoiceNode. */
interface Branch {
  intents: IntentDefinition[];   // was: Intent[]
  targetNodeId: NodeId;
  confirmationTransmissionId?: string;  // optional short clip before advancing
}

/** Taken when no Branch matches.
 *  targetNodeId MUST differ from the current ChoiceNode's id.
 *  At most one clarificationTransmissionId is played before advancing — no re-prompting. */
interface DefaultBranch {
  targetNodeId: NodeId;
  clarificationTransmissionId?: string; // acknowledges and steers forward
}

// ── IntentClassifier ──────────────────────────────────────────────────────

/**
 * Maps a player response to zero or one Intent from the provided candidate set.
 * Must be stateless and deterministic for the MVP.
 * The MVP default is the keyword classifier exported from src/engine/classifiers.ts.
 * Alternative classifiers (embedding similarity, LLM-based) can be injected
 * without modifying the engine. When an AI classifier is used, the engine
 * constrains it to the candidate Intent set — it cannot generate new paths.
 */
type IntentClassifier = (
  response: string,
  candidateIntents: IntentDefinition[],
) => Intent | null;

// ── Chapter Definition ────────────────────────────────────────────────────

interface Chapter_Definition {
  id: string;
  startNodeId: NodeId;
  nodes: Record<NodeId, NarrativeNode>;
}

type Chapter = Chapter_Definition;  // convenience alias

// ── Session State ─────────────────────────────────────────────────────────

interface SessionState {
  currentNodeId: NodeId;
  branchHistory: NodeId[];   // ordered list of nodes visited
  seed: number;              // set at createSession() time; constant for the life of the session
  complete: boolean;
}

// ── Engine result ─────────────────────────────────────────────────────────

interface AdvanceResult {
  nextNode: NarrativeNode;
  transmissionsToPlay: string[];  // ordered list of transmission ids
  sessionState: SessionState;
}

// ── Pure engine functions ─────────────────────────────────────────────────

/**
 * Classifies player intent and advances the session to the next node.
 * Pure function: no side effects, no I/O.
 * Called only when the current node is a ChoiceNode.
 */
function classifyAndAdvance(
  response: string,
  session: SessionState,
  chapter: Chapter_Definition,
  classifier?: IntentClassifier,   // defaults to keyword classifier
): AdvanceResult;

/** Auto-advances a DialogueNode or ConvergenceNode (no player input needed). */
function advanceAuto(
  session: SessionState,
  chapter: Chapter_Definition,
): AdvanceResult;

/** Creates an initial SessionState for a chapter.
 *  seed defaults to Date.now() if not provided. */
function createSession(chapter: Chapter_Definition, seed?: number): SessionState;

/** Validates a Chapter_Definition for structural correctness.
 *  Returns an empty array if valid; returns one error string per violation.
 *  Checks include: startNodeId exists in nodes, all targetNodeIds resolve to
 *  existing nodes, and every ChoiceNode's defaultBranch.targetNodeId differs
 *  from the ChoiceNode's own id. */
function validateChapter(chapter: Chapter_Definition): string[];
```

**Intent classification** defaults to the keyword classifier in `src/engine/classifiers.ts`: a pure function that normalises the Player_Response (lowercase, trim) and checks whether it contains any keyword from each `IntentDefinition.keywords` list. The first `IntentDefinition` whose keywords list contains a match wins; its `label` is returned. If no keywords match across all candidates, `null` is returned and the engine takes the DefaultBranch. Alternative classifiers (regex, embedding, LLM) can be injected without modifying the engine.

**Guaranteed progression**: every call to `classifyAndAdvance` returns a valid `AdvanceResult` — the DefaultBranch ensures `null` classification always produces a next node. The engine never returns an error or stalls.

**Dialogue variations**: for nodes with a `variations` array, the engine selects one variation list per session using `session.seed % variations.length` as the index. The seed is fixed at Session creation time and remains constant for the entire playthrough, so variation selection is stable within a session while differing across sessions that have different seeds.

`App.tsx` imports the Chapter_Definition JSON and passes it to `createSession`, `classifyAndAdvance`, and `advanceAuto`; the engine never imports content files directly.

---

### Audio System

```typescript
interface ITransmissionPlayer extends EventTarget {
  /**
   * Adds the transmission to the FIFO queue.
   * Returns true if enqueued, false if the queue is full (capacity 2).
   * Logs a console.warn on rejection so the caller can detect overflow.
   * Requirements 4.1, 4.7.
   */
  enqueue(transmissionId: string): boolean;

  /** Fires when the current transmission finishes playing (Requirement 4.4). */
  addEventListener(type: 'playback:complete', listener: () => void): void;
}
```

**AudioSystem** implements `ITransmissionPlayer`:
- Maintains a bounded FIFO queue: `private queue: string[] = []` (max length 2) and `private isPlaying = false`.
- On `enqueue()`: if `queue.length < 2`, push the id and return `true`; if `queue.length === 2`, log `console.warn` with the rejected id and return `false`.
- When not playing, dequeues immediately and starts playback.
- On `onended`: shift the queue; if non-empty, play the next item; emit `playback:complete` after each item completes regardless of whether the queue still has items.
- Audio node chain: `BufferSource → WaveShaperNode (distortion) → BiquadFilterNode (bandpass ~1500 Hz, Q ≈ 1.5) → IAudioOutput.getDestination()`.
- Clips are pre-fetched and cached as `AudioBuffer` objects at session start.
- The PlaybackController drains `transmissionsToPlay` sequentially — it enqueues one clip at a time and waits for `playback:complete` before enqueuing the next, so normal playback never overflows the queue.

**Radio effect implementation** (informed by [MDN Web Audio API docs](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)):
- `WaveShaperNode` with a mild sigmoid curve (`amount ≈ 50`) produces subtle tape-saturation distortion.
- `BiquadFilterNode` with `type: 'bandpass'`, `frequency: 1500`, `Q: 1.5` narrows the response to the telephony band (~300 Hz – 3400 Hz), mimicking a radio receiver.

**Deferred audio tuning (post-MVP):** Preserve the current M4 processing chain and values for this milestone. A future tuning pass may add an A/B bypass for comparing processed and dry clips, user- or content-adjustable bandpass frequency/Q and distortion amount, independently controlled static/interference layers, and loudness normalization across source clips. These are intentionally deferred so they do not alter active playback configuration or the M5 scope.

---

### Speech Recognizer

```typescript
type SpeechRecognizerEvent =
  | { type: 'transcript'; text: string }
  | { type: 'unavailable' }
  | { type: 'permission-denied' };

interface ISpeechRecognizer {
  start(): void;
  stop(): void;
  onEvent(handler: (event: SpeechRecognizerEvent) => void): void;
}
```

**SpeechRecognizer** wraps `window.SpeechRecognition` (or the `webkitSpeechRecognition` vendor-prefix variant available in Chromium). Its constructor accepts an `IMicrophoneSource` for the future external device path only; it does **not** call `micSource.getStream()` during the MVP recognition flow.

`ISpeechRecognizer.start()` has two effective signatures:
- `start()` — **MVP (default mic)**: creates a new recognition session with `interimResults: false`, `continuous: false`, and calls `recognition.start()` with **no arguments**. The browser uses whichever mic the permission dialog granted.
- `start(audioTrack?: MediaStreamAudioTrack)` — **future external device**: when the caller passes an `AudioTrack` obtained from `IMicrophoneSource.getStream()`, the recognizer passes it to the Web Speech API. `webkitSpeechRecognition.stream` is **never** used.

The Narrative Engine is never aware of which path is active; `ISpeechRecognizer` presents the same interface in both modes.
- `stop()` — calls `recognition.stop()` and **returns immediately**. The transcript is delivered asynchronously via the `onEvent` callback when the browser fires the `result` event. If the player released PTT without speaking, the browser may fire `result` with an empty string — this is emitted as `{ type: 'transcript', text: '' }` and is a valid event the UI submits as a `Player_Response` normally (distinct from a timeout). If no `transcript` event arrives within 3 seconds (the timeout started by the UI at PTT release), the UI cancels the submission — it does **not** fall through to `evaluateResponse`.
- Emits `unavailable` on construction if `SpeechRecognition` is not found in `window`.
- Emits `permission-denied` when the recognition service fires `onerror` with `error: 'not-allowed'`.
- Returns plain text strings with no dependency on UI components (Requirement 6.4).

---

### UI Components

The UI orchestrates all subsystems and owns the session state via React hooks. It has no business logic of its own beyond mapping subsystem events to renders and calling subsystem interfaces.

| Component | Responsibility |
|---|---|
| `App` | Mounts subsystems, provides context, manages top-level session phase |
| `StartScreen` | Idle state; "Begin" button triggers mic permission flow |
| `MicPermissionPrompt` | Explains why mic access is needed; triggers browser dialog |
| `WalkieTalkie` | Root game view — renders antenna, speaker grille, PTT, status strip |
| `PTTButton` | Hold-to-talk button; fires HAL PTT signals |
| `RecordingIndicator` | Animated visual feedback while Speech Recognizer is active |
| `TextInputFallback` | Text field + submit; shown when SR emits unavailable or permission-denied, or player opts in |
| `EndScreen` | Closing message + replay button |

**State management** is handled via a single `useGameSession` custom hook that holds:
- `phase`: `'start' | 'mic-prompt' | 'playing' | 'end'`
- `sessionState`: `SessionState` (from Narrative Engine)
- `inputMode`: `'ptt' | 'text'`
- `pttPhase`: `'idle' | 'recording' | 'processing'` — `'processing'` is the distinct state between PTT release and transcript arrival (or timeout). The PTT button renders a separate visual state for each value.
- `isPlaying`: `boolean`
- `recoveryMessage`: `string | null` — set to a human-readable string (e.g. `"No response detected — try again or switch to text"`) when the 3-second SR timeout fires. Cleared on the next PTT press or text input activation.

A `PlaybackController` helper (not a React component) is instantiated inside `useGameSession` and owns the sequential drain loop for `transmissionsToPlay`. It lives in `src/ui/playback/PlaybackController.ts`.

The 3-second timeout is managed inside `useGameSession`: a `setTimeout` is started when `pttPhase` transitions to `'processing'`, and cleared when a `transcript` event arrives from the Speech Recognizer. If the timeout fires first, `recoveryMessage` is set and `pttPhase` is reset to `'idle'` — no `Player_Response` is submitted and the Narrative Engine state is unchanged.

No external state library is needed for the MVP.

---

## Data Models

### Chapter Definition (static JSON)

`App.tsx` is responsible for importing or fetching the JSON file and passing it to `createSession`, `classifyAndAdvance`, and `advanceAuto`; the engine never imports the JSON directly. Additional chapters can be added by dropping a new JSON file into `src/content/` and passing it to `createSession` — no engine code changes are required.

The MVP chapter is authored as a static `chapter-01.json` file in `src/content/`. Example structure:

```json
{
  "id": "chapter-01",
  "startNodeId": "n-opening",
  "nodes": {
    "n-opening": {
      "id": "n-opening",
      "kind": "dialogue",
      "transmissions": ["tx-static-burst", "tx-opening-voice"],
      "nextNodeId": "n-choice-1"
    },
    "n-choice-1": {
      "id": "n-choice-1",
      "kind": "choice",
      "promptTransmissionId": "tx-choice-1-prompt",
      "branches": [
        {
          "intents": [
            { "label": "agree", "keywords": ["yes", "sure", "okay", "alright", "of course"] },
            { "label": "affirmative", "keywords": ["affirmative", "confirmed", "copy that"] }
          ],
          "targetNodeId": "n-path-a",
          "confirmationTransmissionId": "tx-choice-1-confirm-agree"
        },
        {
          "intents": [
            { "label": "refuse", "keywords": ["no", "nope", "never", "won't"] },
            { "label": "disagree", "keywords": ["disagree", "doubt it", "not sure"] }
          ],
          "targetNodeId": "n-path-b",
          "confirmationTransmissionId": "tx-choice-1-confirm-refuse"
        }
      ],
      "defaultBranch": {
        "targetNodeId": "n-path-a",
        "clarificationTransmissionId": "tx-choice-1-clarify"
      }
    },
    "n-path-a": {
      "id": "n-path-a",
      "kind": "dialogue",
      "transmissions": ["tx-path-a-line1"],
      "nextNodeId": "n-convergence-1"
    },
    "n-path-b": {
      "id": "n-path-b",
      "kind": "dialogue",
      "transmissions": ["tx-path-b-line1"],
      "nextNodeId": "n-convergence-1"
    },
    "n-convergence-1": {
      "id": "n-convergence-1",
      "kind": "convergence",
      "transmissions": ["tx-convergence-bridge"],
      "nextNodeId": "n-choice-2"
    },
    "n-choice-2": {
      "id": "n-choice-2",
      "kind": "choice",
      "promptTransmissionId": "tx-choice-2-prompt",
      "branches": [
        {
          "intents": [
            { "label": "explore", "keywords": ["explore", "look", "investigate", "check", "search"] }
          ],
          "targetNodeId": "n-ending-investigate"
        }
      ],
      "defaultBranch": {
        "targetNodeId": "n-ending-default",
        "clarificationTransmissionId": "tx-choice-2-clarify"
      }
    },
    "n-ending-investigate": {
      "id": "n-ending-investigate",
      "kind": "ending",
      "transmissionId": "tx-ending-investigate"
    },
    "n-ending-default": {
      "id": "n-ending-default",
      "kind": "ending",
      "transmissionId": "tx-ending-default"
    }
  }
}
```

### Transmission Manifest

```typescript
interface TransmissionManifest {
  [transmissionId: string]: {
    file: string;   // path relative to /public/audio/
    durationMs: number;  // informational; actual duration read from AudioBuffer
  };
}
```

Audio clips are served from `/public/audio/` as static files and fetched via `fetch()` → `AudioContext.decodeAudioData()` at session start.

### Project Directory Layout

```
src/
  engine/
    narrativeEngine.ts       # pure functions: classifyAndAdvance, advanceAuto, createSession
    classifiers.ts           # default keyword IntentClassifier (pure function)
  content/
    chapter-01.json          # static chapter definition (Chapter_Definition)
  audio/
    AudioSystem.ts           # ITransmissionPlayer implementation
    StubAudioSystem.ts       # zero-duration ITransmissionPlayer stub for test mode (?e2e=1)
    transmissions.json       # TransmissionManifest
  speech/
    SpeechRecognizer.ts      # ISpeechRecognizer implementation
  hal/
    types.ts                 # IPTTSource, IMicrophoneSource, IAudioOutput interfaces
    BrowserHAL.ts            # MVP implementation
  ui/
    components/
      App.tsx
      StartScreen.tsx
      MicPermissionPrompt.tsx
      WalkieTalkie.tsx
      PTTButton.tsx
      RecordingIndicator.tsx
      TextInputFallback.tsx
      EndScreen.tsx
    hooks/
      useGameSession.ts
      usePTT.ts
    playback/
      PlaybackController.ts  # sequential drain loop for transmissionsToPlay
  main.tsx
public/
  audio/
    tx-opening.mp3
    tx-challenge-1.mp3
    ...
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Session always starts at the chapter's beginning node

*For any* valid chapter definition, calling `createSession(chapter)` MUST return a `SessionState` whose `currentNodeId` equals `chapter.startNodeId`, with an empty `branchHistory`, `complete === false`, and a `seed` equal to the value passed in (or derived from `Date.now()` if none was provided).

**Validates: Requirements 2.3, 9.2**

---

### Property 2: Intent match selects the correct branch

*For any* Chapter_Definition and any ChoiceNode, when `classifyAndAdvance` is called with a Player_Response and an IntentClassifier that returns an Intent matching one of the ChoiceNode's Branches, the returned `nextNode.id` MUST equal that Branch's `targetNodeId`.

**Validates: Requirements 3.1, 3.2**

---

### Property 3: Unmatched intent takes DefaultBranch

*For any* Chapter_Definition and any ChoiceNode, when `classifyAndAdvance` is called with an IntentClassifier that returns `null`, the returned `nextNode.id` MUST equal the ChoiceNode's `defaultBranch.targetNodeId`. This holds for every possible Player_Response string.

**Validates: Requirements 3.3, 3.4**

---

### Property 4: Every player response results in progression

*For any* Chapter_Definition, any ChoiceNode, and any Player_Response string, `classifyAndAdvance` MUST return an `AdvanceResult` whose `nextNode.id` is a valid NodeId in the chapter — the engine MUST never stall, error, or return a null next node.

**Validates: Requirements 3.4**

---

### Property 5: Ending node locks the session for any input

*For any* chapter definition and any session where `currentNodeId` points to **any** node with `kind === 'ending'`, `classifyAndAdvance` MUST return a `sessionState` with `complete === true` regardless of the player response string.

**Validates: Requirements 2.4, 9.3**

---

### Property 6: Response evaluation is a pure function

*For any* fixed chapter, fixed session state, and fixed player response string, calling `classifyAndAdvance` twice with identical inputs MUST return structurally equal results both times — the function has no side effects and its output is determined solely by its inputs.

**Validates: Requirements 3.6**

---

### Property 7: Intent classification is case-insensitive (keyword classifier)

*For any* ChoiceNode and any Player_Response `r` whose normalised form causes the keyword classifier to return an Intent `i`, every Unicode case variant of `r` (fully uppercased, lowercased, mixed-case) MUST produce the same Intent `i`.

**Validates: Requirements 3.8**

---

### Property 8: Pluggable IntentClassifier is honoured

*For any* IntentClassifier function that returns Intent `i` for a given (response, candidates) pair, calling `classifyAndAdvance` with that classifier MUST select the Branch associated with Intent `i` — the engine MUST delegate the classification decision entirely to the injected classifier without overriding or re-testing it.

**Validates: Requirements 3.7**

---

### Property 9: TransmissionQueue rejects when full

*For any* AudioSystem in a state where the queue already holds 2 items, an additional `enqueue()` call MUST return `false`, MUST leave the queue length at 2, and MUST NOT add the third item anywhere in the queue.

**Validates: Requirements 4.1, 4.7**

---

### Property 10: DefaultBranch never targets its own ChoiceNode

*For any* Chapter_Definition and any ChoiceNode C, `C.defaultBranch.targetNodeId` MUST NOT equal `C.id`. Calling `validateChapter(chapter)` on a chapter where any DefaultBranch targets its own ChoiceNode MUST return a non-empty array containing at least one error string identifying the offending node.

**Validates: Requirements 3.5, 3.11**

---

## Error Handling

### Web Speech API unavailable

- **Detection**: `typeof window.SpeechRecognition === 'undefined' && typeof window.webkitSpeechRecognition === 'undefined'` checked in `SpeechRecognizer` constructor.
- **Response**: emit `{ type: 'unavailable' }` immediately; UI activates `TextInputFallback` and hides PTT button.

### Microphone permission denied

- **Detection**: `SpeechRecognitionErrorEvent.error === 'not-allowed'` inside the `onerror` handler.
- **Response**: emit `{ type: 'permission-denied' }`; UI activates `TextInputFallback`, hides PTT button, displays explanatory message.

### Audio clip load failure

- **Detection**: `fetch()` rejects or `AudioContext.decodeAudioData()` rejects during the pre-fetch phase.
- **Response**: log the error, skip that clip in the cache, and continue. At playback time, if the clip is missing, the AudioSystem emits `playback:complete` immediately so the queue advances normally and the session does not stall.

### Empty player response

- An empty-string transcript (`{ type: 'transcript', text: '' }`) is emitted when the player releases PTT without speaking. The UI submits it as a `Player_Response` normally; the Narrative Engine advances via the DefaultBranch (Requirement 5.4).

### SR timeout (no transcript within 3 seconds)

- **Detection**: the `setTimeout` started at PTT release fires before a `transcript` event arrives.
- **Response**: the UI cancels the submission, sets `recoveryMessage` to `"No response detected — try again or switch to text"`, and resets `pttPhase` to `'idle'`. No `Player_Response` is submitted; the Narrative Engine SessionState is unchanged. The player may press PTT again or activate text input.

### Queue-full rejection

- When `enqueue()` is called with a full queue (length 2), `AudioSystem` logs a `console.warn` with the rejected id and returns `false`. A `false` return indicates a logic error in the PlaybackController (e.g. a second `enqueue()` before `playback:complete`). The PlaybackController's sequential drain loop prevents this in normal operation.

### AudioContext suspended (browser autoplay policy)

- **Detection**: `AudioContext.state === 'suspended'` before the first `play()` call.
- **Response**: call `AudioContext.resume()` within the user-gesture handler (the "Begin" button click on the start screen, which is already a user gesture). This is the standard pattern for satisfying browser autoplay policy.

---

## Testing Strategy

### Unit Tests (Vitest)

Unit tests target the Narrative Engine exclusively, since it is a pure function module with no browser dependencies. All other subsystems involve browser APIs and are better covered by integration tests or property-based tests.

Specific unit test cases:
- `createSession` returns `currentNodeId === chapter.startNodeId` with empty `branchHistory` and `complete === false`.
- `classifyAndAdvance` with matching intent returns Branch's `targetNodeId`.
- `classifyAndAdvance` with null classifier result returns DefaultBranch `targetNodeId`.
- `classifyAndAdvance` with null classifier result and a ClarificationTransmission includes that id in `transmissionsToPlay`.
- `advanceAuto` on a DialogueNode returns `nextNodeId` and all transmission ids.
- `advanceAuto` on a ConvergenceNode returns `nextNodeId`.
- Ending node detected: `sessionState.complete === true`.
- `validateChapter` returns a non-empty error array when a DefaultBranch targets its own ChoiceNode.

### Property-Based Tests (fast-check + @fast-check/vitest)

The [fast-check](https://fast-check.dev/) library with the `@fast-check/vitest` integration provides property-based testing. Each test runs a minimum of **100 iterations**. Tests are tagged with comments in the format:

```
// Feature: dead-air-web-mvp, Property N: <property_text>
```

**Properties tested:**

| Property | Test Description | Generator |
|---|---|---|
| Property 1 | Session always starts at chapter's beginning node | Arbitrary chapter definition |
| Property 2 | Intent match selects correct branch | Arbitrary chapter + IntentClassifier returning a matching Intent |
| Property 3 | Unmatched intent takes DefaultBranch | Arbitrary chapter + IntentClassifier returning null |
| Property 4 | Every player response results in progression | Arbitrary chapter + arbitrary Player_Response string |
| Property 5 | Ending node locks session for any input | Arbitrary response + session pointing to an ending node |
| Property 6 | classifyAndAdvance is a pure function | Arbitrary inputs; call twice, compare results with deep equality |
| Property 7 | Classification is case-insensitive (keyword classifier) | Matching response + Unicode case permutations of that response |
| Property 8 | Pluggable IntentClassifier is honoured | Arbitrary classifier returning Intent i + arbitrary (response, candidates) pair |
| Property 9 | TransmissionQueue rejects when full — returns false, queue stays at 2 | Queue pre-filled with 2 items; enqueue a third; assert return value is false and length stays 2 |
| Property 10 | DefaultBranch never targets own ChoiceNode | Chapter_Definition with a DefaultBranch whose targetNodeId === the ChoiceNode id; assert validateChapter returns non-empty errors array |

Since the Narrative Engine is a pure in-memory function, 100 iterations are low-cost.

### Integration / Manual Tests

These subsystems involve browser APIs that cannot be meaningfully unit-tested without a full browser environment:

| Subsystem | Verification approach |
|---|---|
| Audio System — radio effect filter chain | Manual listen test: compare filtered vs unfiltered playback |
| Audio System — bounded queue | Integration test: enqueue 3 items; verify third call returns `false`, queue length stays 2, and third id is absent |
| Speech Recognizer — unavailable | Vitest + jsdom: delete `window.SpeechRecognition`; assert `unavailable` event |
| Speech Recognizer — permission denied | Vitest + jsdom: mock `onerror` with `error: 'not-allowed'`; assert event |
| BrowserHAL — PTT signal routing | Vitest + jsdom: dispatch `pointerdown`/`pointerup` on PTT element; assert custom events fire |
| Session lifecycle (start → end) | Playwright E2E smoke test in Chromium |

### End-to-End Smoke Test (Playwright)

The app supports a **test mode** activated by the `?e2e=1` URL parameter (or an equivalent Vite build flag). When active, `App.tsx` injects a `StubAudioSystem` in place of the real `AudioSystem`. The stub implements `ITransmissionPlayer` but fires `playback:complete` immediately after each `enqueue()` call with no actual audio. This allows the full NarrativeGraph to be traversed in milliseconds without waiting for real audio playback.

The Playwright test in Chromium covers the full session path in test mode:
1. Load the app with `?e2e=1`.
2. Click "Begin" and grant microphone via `page.context().grantPermissions(['microphone'])`.
3. Assert the walkie-talkie interface renders.
4. Submit three text-mode responses (bypassing speech recognition) to cover the minimum ChoiceNode path to an EndingNode.
5. Assert the ending screen appears within **5 seconds**.

This test runs in CI against the Vite production build (`vite build && vite preview`).
