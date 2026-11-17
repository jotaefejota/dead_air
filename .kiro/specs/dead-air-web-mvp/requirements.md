# Requirements Document

## Introduction

Dead Air is a browser-based interactive radio narrative experience. Players interact with a simulated walkie-talkie interface, receive eerie audio transmissions from a pre-authored branching story, and respond through push-to-talk (PTT) voice input or a text fallback. The MVP delivers one complete chapter with a clear beginning, meaningful branch points, and an ending — playable in a standard browser in five to eight minutes, with no installation or account required.

The system is composed of five cleanly separated subsystems: the Narrative Engine, the Audio System, the Speech Recognizer, the User Interface, and the Hardware Abstraction Layer (HAL). The HAL is stubbed in the MVP; it exists so that a future physical radio device can replace browser inputs without touching the other subsystems.

---

## Glossary

- **Narrative_Engine**: The subsystem that holds graph traversal state, classifies player intent, selects the next branch, and determines story completion. All content is pre-authored; the engine never generates new narrative paths at runtime.
- **Audio_System**: The subsystem that decodes, processes, and plays audio transmissions through the Web Audio API, including radio-effect filters.
- **Speech_Recognizer**: The subsystem that converts microphone input to text using the Web Speech API.
- **Text_Input**: The fallback UI control that accepts typed player responses when speech recognition is unavailable or disabled.
- **UI**: The React-based user interface layer that renders the walkie-talkie, PTT button, status indicators, and text fallback.
- **HAL**: The Hardware Abstraction Layer — a software interface that normalises PTT signals, microphone audio, and audio output so the same Narrative_Engine and Audio_System work with both browser controls and future physical hardware.
- **IPTTSource**: A HAL interface that emits PTT-pressed and PTT-released signals; implemented by BrowserHAL using DOM events.
- **IMicrophoneSource**: A HAL interface for routing external audio input to speech recognition; it provides a `MediaStream` from an external audio device, from which an `AudioTrack` is extracted and passed to `SpeechRecognition.start(audioTrack)`. In the browser MVP, `IMicrophoneSource` is not called during normal speech recognition — the Speech_Recognizer uses `SpeechRecognition.start()` with no arguments, relying on the browser's default microphone. `IMicrophoneSource` is reserved for the future hardware path where an external audio device must be explicitly routed.
- **IAudioOutput**: A HAL interface that routes an audio node's output to a destination; implemented by BrowserHAL using `AudioContext.destination`.
- **PTT**: Push-to-talk. A hold-to-speak interaction where the player holds the PTT button while speaking, then releases to submit.
- **Transmission**: A pre-authored audio clip (pre-generated voice, not real-time TTS) delivered to the player via the Audio_System. Each Transmission corresponds to one DialogueVariation or one Branch confirmation/clarification.
- **TransmissionQueue**: A bounded FIFO structure inside the Audio_System that holds at most two pending Transmissions awaiting playback.
- **Chapter**: A self-contained narrative unit with a designated start node, one or more ChoiceNodes, and one or more ending nodes.
- **Chapter_Definition**: An external static data file describing the full NarrativeGraph for a Chapter, including all nodes, branches, intents, transmissions, and variation lists. Loaded by the Narrative_Engine at Session creation time.
- **NarrativeGraph**: The complete branching structure for a Chapter, expressed as a directed graph of Nodes (DialogueNode, ChoiceNode, ConvergenceNode, one or more EndingNodes). Stored in the Chapter_Definition.
- **NodeId**: A stable string identifier for a node in the NarrativeGraph.
- **DialogueNode**: A narrative graph node that plays one or more Transmissions and then automatically advances to the next node without requiring player input.
- **ChoiceNode**: A narrative graph node that plays a Transmission prompt and waits for player input. Each ChoiceNode defines two or more Branches and exactly one DefaultBranch that is taken when no other branch matches.
- **Branch**: A named outgoing edge from a ChoiceNode that maps one or more player Intents to a target NodeId.
- **DefaultBranch**: The Branch taken when the player's input does not match any other Branch's Intents. Always present on every ChoiceNode. May play a ClarificationTransmission before advancing.
- **ClarificationTransmission**: A short, pre-authored audio clip played when the DefaultBranch is taken, acknowledging the player's response and gently steering the story forward without treating the response as a failure.
- **ConvergenceNode**: A node that multiple branches may target, allowing divergent paths to rejoin the main story arc.
- **Intent**: A label representing the narrative meaning of a player response (e.g. `"agree"`, `"refuse"`, `"ask-more"`). Intents are pre-authored per Branch; the IntentClassifier maps player responses to Intent labels. Each Intent on a Branch is accompanied by an authored list of matching keywords and synonyms stored in the Chapter_Definition.
- **IntentClassifier**: A pluggable, replaceable function that maps a Player_Response string to zero or one Intent label from a provided set of candidate Intents. The MVP default matches a normalised Player_Response against the keyword lists stored per Intent in the Chapter_Definition, not against Intent label strings. The interface must accept alternative classifiers (e.g. embedding similarity, LLM-based) without modifying the Narrative_Engine.
- **DialogueVariation**: One of several pre-authored text/audio alternatives for a given DialogueNode or Branch confirmation, selected at runtime for variety. The Narrative_Engine selects one variation per playthrough using the session seed stored in SessionState as the selection input.
- **Player_Response**: Text derived from either Speech_Recognizer output or Text_Input, passed to the IntentClassifier for intent mapping.
- **Session**: A single uninterrupted playthrough from chapter start to chapter end.
- **SessionState**: The mutable runtime snapshot of one Session: current NodeId, branch history, session seed, and completion flag.
- **SessionSeed**: An integer stored in SessionState, set at Session creation time, used as the input to the deterministic variation selection rule. The same seed always produces the same variation choices for a given chapter.
- **PlaybackController**: A UI-layer coordinator that drains the `transmissionsToPlay` list returned by the Narrative_Engine, enqueuing each Transmission into the Audio_System one at a time and waiting for `playback:complete` before enqueuing the next.

---

## Requirements

### Requirement 1: Browser-Only Operation

**User Story:** As a player, I want to play Dead Air entirely in a browser without installing anything, so that I can start immediately from a URL.

#### Acceptance Criteria

1. THE UI SHALL be served as a static web application requiring no server-side runtime beyond file hosting.
2. THE UI SHALL function in a current-version Chromium-based browser without browser extensions or plugins.
3. WHEN the application loads, THE UI SHALL present the walkie-talkie interface and prompt the player to begin within three seconds on a standard broadband connection.
4. THE application SHALL support a test mode (activated via a URL parameter or build flag) in which Transmissions are replaced with zero-duration stubs or mocked audio, enabling automated end-to-end tests to traverse the full NarrativeGraph without waiting for real audio playback.

---

### Requirement 2: Narrative Engine — Chapter Structure

**User Story:** As a player, I want to experience a complete, satisfying story arc with meaningful choices, so that I feel like a participant in the narrative rather than a puzzle-solver.

#### Acceptance Criteria

1. THE Narrative_Engine SHALL load the NarrativeGraph from an external Chapter_Definition (a static data file) rather than embedding content in engine code; the engine SHALL accept any valid Chapter_Definition at Session creation time, and the MVP SHALL provide exactly one Chapter_Definition as a bundled static file.
2. THE Chapter_Definition SHALL define at least one DialogueNode, at least three ChoiceNodes, at least one ConvergenceNode, and one or more EndingNodes, supporting 3–4 meaningful player decisions per chapter.
3. WHEN the Session starts, THE Narrative_Engine SHALL enter the chapter's designated start node and queue its opening Transmission.
4. WHEN the Narrative_Engine reaches an EndingNode, THE Narrative_Engine SHALL mark the Session as complete and prevent further player input.
5. THE Narrative_Engine SHALL target a full chapter arc — start through ending — of approximately five to eight minutes of play time under normal conditions.
6. THE Chapter_Definition MAY define ConvergenceNodes so that branches from different ChoiceNodes can rejoin the same path, keeping the total number of authored nodes manageable.
7. THE Narrative_Engine SHALL support DialogueVariations: WHEN a DialogueNode or Branch is reached, THE Narrative_Engine SHALL select one Transmission from the node's variation list using a session seed stored in SessionState. The seed SHALL be set when the Session is created (defaulting to a timestamp-based value) and SHALL remain constant for the life of that Session. Variation selection SHALL use the seed so that the same Session always plays the same variations, while different Sessions with different seeds may play different variations.

---

### Requirement 3: Narrative Engine — Intent Classification and Branch Selection

**User Story:** As a player, I want my natural spoken responses to steer the story, so that the experience feels responsive and immersive even when I say something unexpected.

#### Acceptance Criteria

1. WHEN a Player_Response is received at a ChoiceNode, THE Narrative_Engine SHALL pass the response to the IntentClassifier along with the set of candidate Intents defined for that node's Branches.
2. WHEN the IntentClassifier returns a matched Intent, THE Narrative_Engine SHALL select the Branch associated with that Intent and advance to the Branch's target node.
3. WHEN the IntentClassifier returns no matched Intent (the response does not map to any candidate), THE Narrative_Engine SHALL take the DefaultBranch for the current ChoiceNode.
4. THE DefaultBranch SHALL always be defined on every ChoiceNode; the Narrative_Engine SHALL guarantee that every player response results in story progression — there are no dead ends.
5. WHEN the DefaultBranch is taken, THE Narrative_Engine SHALL queue the node's ClarificationTransmission (if defined) before advancing, so the story acknowledges the player's response before moving on. THE DefaultBranch SHALL advance to a different node than the current ChoiceNode — the same ChoiceNode SHALL NOT be the DefaultBranch target, preventing indefinite clarification loops.
6. THE Narrative_Engine SHALL expose a pure function interface: given a Player_Response, the current SessionState, and the Chapter_Definition, it SHALL return the next NodeId, the Transmission to play, and the updated SessionState — with no direct dependencies on the Audio_System or UI.
7. THE Narrative_Engine SHALL accept an IntentClassifier at construction time; the Chapter_Definition SHALL provide, for each Branch Intent, an explicit list of keywords and synonyms. The default IntentClassifier SHALL match a normalised Player_Response against these keyword lists rather than against Intent label strings; the interface SHALL accept any alternative IntentClassifier (embedding similarity, LLM-based, regex) without modifying the Narrative_Engine.
8. THE IntentClassifier SHALL be stateless and deterministic for the MVP: given the same Player_Response and the same set of candidate Intents, it SHALL always return the same result.
9. WHEN a runtime AI classifier is used as an IntentClassifier, THE Narrative_Engine SHALL constrain it to selecting from the pre-authored Intents only; the classifier SHALL NOT generate new narrative paths, dialogue, or Transmissions at runtime.
10. THE Chapter_Definition SHALL define, for each Intent on each Branch, a non-empty list of matching keywords or synonyms that the IntentClassifier uses for deterministic matching. These keyword lists are authored content and SHALL be stored in the Chapter_Definition alongside the narrative graph.
11. THE DefaultBranch SHALL provide at most one ClarificationTransmission per ChoiceNode encounter. After playing the ClarificationTransmission (if present), THE Narrative_Engine SHALL advance unconditionally to the DefaultBranch target node without offering another clarification or re-presenting the same choice.

---

### Requirement 4: Audio System — Playback

**User Story:** As a player, I want to hear transmissions that sound like a real radio, so that the atmosphere feels immersive.

#### Acceptance Criteria

1. WHEN the PlaybackController enqueues a Transmission, THE Audio_System SHALL add the Transmission to the TransmissionQueue if the queue holds fewer than two items; IF the TransmissionQueue already holds two items when a new Transmission arrives, THEN THE Audio_System SHALL log a warning and reject the enqueue call in a detectable way (by returning an error value or throwing an error) rather than silently discarding the Transmission.
2. THE Audio_System SHALL apply a bandpass filter and light distortion effect to all Transmission playback to simulate a radio receiver.
3. WHEN no Transmission is currently playing and the TransmissionQueue contains at least one item, THE Audio_System SHALL dequeue and play the next item.
4. WHEN a Transmission finishes playing, THE Audio_System SHALL emit a `playback:complete` event and advance the TransmissionQueue, automatically playing the next queued item if one exists.
5. THE Audio_System SHALL expose a hardware-agnostic interface so that the IAudioOutput implementation can route audio output without altering Audio_System internals.
6. THE UI SHALL own a PlaybackController responsible for draining the `transmissionsToPlay` list returned by the Narrative_Engine. The PlaybackController SHALL enqueue each Transmission id into the Audio_System sequentially, waiting for the `playback:complete` event before enqueuing the next item, so that queue capacity is never exceeded during normal playback.

---

### Requirement 5: Push-to-Talk Interaction

**User Story:** As a player, I want to hold a button to speak and release it to submit my answer, so that the interaction feels like using a real radio.

#### Acceptance Criteria

1. WHEN the player presses and holds the PTT button, THE UI SHALL activate the Speech_Recognizer and display a recording indicator.
2. WHEN the player releases the PTT button, THE UI SHALL signal the Speech_Recognizer to stop and enter a processing state while awaiting the Speech_Recognizer's transcript event.
3. WHEN the Speech_Recognizer emits a transcript event after PTT release, THE UI SHALL submit the transcribed text as a Player_Response and exit the processing state.
4. WHEN no transcript event is received within three seconds of PTT release, THE UI SHALL cancel the pending submission, return `pttPhase` to `'idle'`, and display a brief message offering the player the option to try speaking again or switch to text input.
5. WHILE the PTT button is held, THE UI SHALL provide continuous visual feedback that recording is active.
6. WHILE the UI is in the processing state between PTT release and transcript arrival, THE UI SHALL display a "processing" visual state on the PTT button distinct from both the recording and idle states.
7. THE HAL SHALL expose the IPTTSource interface so that a future physical button can replace the on-screen PTT button without changing UI or Narrative_Engine code.
8. WHEN a speech recognition timeout occurs (no transcript event within three seconds of PTT release), THE UI SHALL treat the event as a UI-level recovery and SHALL NOT deliver a Player_Response to the Narrative_Engine; the Narrative_Engine SessionState SHALL remain unchanged.
9. WHEN the Speech_Recognizer returns an empty-string transcript after PTT release (the player released the button without speaking), THE UI SHALL submit the empty string as a Player_Response to the Narrative_Engine; this constitutes a valid player response and SHALL be passed to the IntentClassifier; the Narrative_Engine will advance via the DefaultBranch if no Intent matches.

---

### Requirement 6: Speech Recognition

**User Story:** As a player, I want to speak my responses naturally, so that I do not have to type while immersed in the experience.

#### Acceptance Criteria

1. WHEN the Speech_Recognizer is activated and no external audio device is active, THE Speech_Recognizer SHALL call `SpeechRecognition.start()` with no arguments, using the browser's default microphone; WHEN an external audio device is active, THE Speech_Recognizer SHALL obtain an `AudioTrack` via the `IMicrophoneSource` interface and call `SpeechRecognition.start(audioTrack)`; in both modes THE Speech_Recognizer SHALL produce a transcript without using the non-standard `webkitSpeechRecognition.stream` property.
2. WHEN the Web Speech API is unavailable in the player's browser, THE Speech_Recognizer SHALL emit an unavailable event and THE UI SHALL activate the Text_Input fallback automatically.
3. WHEN microphone permission is denied, THE Speech_Recognizer SHALL emit a permission-denied event and THE UI SHALL activate the Text_Input fallback and display an explanatory message.
4. THE Speech_Recognizer SHALL expose results as plain text strings with no dependency on UI components.

---

### Requirement 7: Text Input Fallback

**User Story:** As a player, I want to type my response if speech recognition is unavailable, so that I can still complete the experience.

#### Acceptance Criteria

1. THE UI SHALL display the Text_Input control whenever the Speech_Recognizer emits an unavailable or permission-denied event.
2. THE UI SHALL display the Text_Input control when the player explicitly opts in through a visible toggle.
3. WHEN the player submits text via the Text_Input control, THE UI SHALL deliver the typed text as a Player_Response to the Narrative_Engine.
4. WHEN the Text_Input control is active, THE UI SHALL disable the PTT button to prevent conflicting simultaneous input.

---

### Requirement 8: Hardware Abstraction Layer

**User Story:** As a developer, I want a clear HAL interface, so that future physical radio hardware can be integrated without rewriting the core systems.

#### Acceptance Criteria

1. THE HAL SHALL define three independent TypeScript interfaces — IPTTSource (PTT-pressed and PTT-released signals), IMicrophoneSource (external audio device routing for speech recognition), and IAudioOutput (audio node output routing) — that all subsystems use rather than calling browser media APIs directly; in the browser MVP, IMicrophoneSource is not called during normal speech recognition, as the Speech_Recognizer uses the browser's default microphone.
2. THE HAL SHALL provide a BrowserHAL implementation that fulfils IPTTSource using DOM events, IMicrophoneSource using `getUserMedia`, and IAudioOutput using `AudioContext.destination`.
3. WHEN the BrowserHAL is active, THE HAL SHALL route all PTT events from the on-screen PTT button through IPTTSource and all audio output through IAudioOutput; IMicrophoneSource SHALL be invoked only when an external audio device is active and must be routed to speech recognition.
4. THE HAL SHALL not contain narrative logic, state management, or UI rendering code.

---

### Requirement 9: Session Lifecycle

**User Story:** As a player, I want a clear start and end to my session, so that I know when the experience is over.

#### Acceptance Criteria

1. WHEN the application loads, THE UI SHALL present a start screen and wait for explicit player confirmation before beginning the Session.
2. WHEN the Session starts, THE Narrative_Engine SHALL reset to the beginning state of the chapter.
3. WHEN the Session reaches the ending state, THE UI SHALL display an end screen with a brief closing message and an option to replay.
4. WHEN the player chooses to replay, THE Narrative_Engine SHALL reset to the beginning state and start a new Session.

---

### Requirement 10: Microphone Permission Request

**User Story:** As a player, I want to understand why microphone access is needed before granting it, so that I can make an informed decision.

#### Acceptance Criteria

1. WHEN the player confirms the start screen, THE UI SHALL display a microphone permission prompt explaining that the PTT feature requires microphone access before triggering the browser permission dialog.
2. WHEN microphone permission is granted, THE UI SHALL proceed to the beginning Transmission without further prompts.
3. WHEN microphone permission is denied, THE UI SHALL activate the Text_Input fallback and display a message explaining that the experience continues in text mode.
