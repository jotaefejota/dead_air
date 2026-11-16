# DEAD AIR — MVP Roadmap

Target: a working, judge-ready browser demo. One complete chapter, full audio atmosphere, push-to-talk input.

---

## Phase 1 — Foundation
*Goal: repo boots, audio plays, project structure is locked.*

- [ ] Init Vite + React + TypeScript project
- [ ] Confirm directory structure matches `structure.md`
- [ ] Implement `RadioFX.ts`: bandpass filter + distortion + background static noise
- [ ] Verify AudioContext resumes on first user gesture (Chrome)
- [ ] Deploy skeleton to HTTPS host (Vercel or similar)

**Exit criteria**: page loads, pressing a button plays filtered static.

---

## Phase 2 — Input loop
*Goal: player can speak and the app receives text.*

- [ ] Implement `SpeechInput.ts` wrapping Web Speech API
- [ ] Add text input fallback for unsupported browsers
- [ ] Build PTT (push-to-talk) button component: hold → record → release → submit
- [ ] Log recognized text to console

**Exit criteria**: holding PTT, speaking, and releasing produces a text string.

---

## Phase 3 — Narrative engine
*Goal: chapter 1 is fully scripted and playable via console.*

- [ ] Define `StoryState`, `StoryEvent`, `PlayerIntent` types
- [ ] Script chapter 1: intro transmission → puzzle clue → player response → resolution
- [ ] Implement state machine runner in `engine.ts`
- [ ] Write keyword-matching intent parser (no AI required)
- [ ] Unit-test engine with mock inputs (no browser APIs needed)

**Exit criteria**: engine advances correctly through all chapter 1 states in a Node test.

---

## Phase 4 — Output loop
*Goal: NPC voice transmits through the radio FX chain.*

- [ ] Implement `SpeechOutput.ts` wrapping SpeechSynthesis
- [ ] Route synthesized speech through `RadioFX.ts` (or apply FX post-synthesis)
- [ ] Add squelch open/close sound cues around each transmission
- [ ] Wire engine events to speech output

**Exit criteria**: engine story events play as distorted voice with static bursts.

---

## Phase 5 — UI polish
*Goal: the device looks and feels like a walkie-talkie.*

- [ ] Build `WalkieTalkie` component shell (skeuomorphic or stylized)
- [ ] Display scrolling transcript of transmissions
- [ ] Visual feedback on PTT press (LED, waveform, or glow)
- [ ] Responsive layout for laptop/desktop (mobile is best-effort)

**Exit criteria**: a non-technical person understands the interface without explanation.

---

## Phase 6 — Demo hardening
*Goal: judges can run the demo without help.*

- [ ] Pre-recorded fallback audio for each NPC transmission (covers mic-less or API-failure scenarios)
- [ ] "Demo mode" button that auto-advances the chapter with canned inputs
- [ ] README with one-URL judge instructions
- [ ] Final HTTPS deployment

**Exit criteria**: full chapter 1 loop completable in browser, with and without microphone.

---

## Post-MVP (not on the hackathon critical path)

- Runtime AI for free-form speech interpretation
- Chapter 2+
- Physical walkie-talkie hardware bridge
- Sound design pass (custom recorded assets)
