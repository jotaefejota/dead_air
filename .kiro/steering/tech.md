# DEAD AIR — Technology

## Confirmed stack

| Layer | Choice | Rationale |
|---|---|---|
| Language | TypeScript | Type safety across narrative data and audio state machines |
| UI framework | React | Component model suits device emulation |
| Build tool | Vite | Fast HMR, straightforward static deployment |
| Audio | Web Audio API | Real-time FX chain: noise, bandpass, distortion, squelch |
| Speech input | Web Speech API (SpeechRecognition) | Zero dependency, ships in Chrome/Edge |
| Speech output | Web Speech API (SpeechSynthesis) | Transmit AI/NPC voice with no backend |
| Deployment | Static host (e.g. Vercel, Netlify, GitHub Pages) | One URL for judges |

## Architecture principles

**Separation of concerns — narrative engine vs. I/O devices**

The narrative engine is a pure module: it receives player intents and returns story events. It has no knowledge of microphones, speakers, or UI. This boundary is the key design constraint. It makes the engine reusable across the browser UI (MVP) and future hardware (post-MVP) without modification.

```
[ Input Device ]  →  [ Speech Recognizer ]  →  [ Narrative Engine ]
                                                         ↓
[ Output Device ] ←  [ Audio/Speech Layer ] ←  [ Story Event ]
```

## Technical proposals (require validation)

These are directional choices that should be prototyped before committing:

- **Radio audio FX chain**: BiquadFilterNode (bandpass ~300–3000 Hz) + WaveShaperNode (distortion) + background noise oscillator. Needs tuning for the right "walkie-talkie" feel.
- **Speech recognition reliability**: Web Speech API requires HTTPS and an active internet connection in most browsers. Fallback: a text input that mirrors the push-to-talk button for offline or unsupported browsers.
- **Narrative state machine**: A simple object map of `{ stateId → { prompt, transitions[] } }` is sufficient for one chapter. A more formal FSM library is not needed unless chapters branch heavily.
- **Runtime AI (optional)**: If included, the narrative engine can call an LLM API to interpret free-form speech beyond keyword matching. This is additive and must not be a blocking dependency for the demo.

## Browser support target

Chrome 120+ (primary). Firefox and Safari as best-effort — both have partial or gated Web Speech API support.

## Known risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Web Speech API unavailable (Firefox, Safari, offline) | High | Text input fallback |
| Microphone permission denied by judge's browser | Medium | Pre-recorded demo mode |
| Audio context blocked before user gesture | High | Gate AudioContext.resume() on first user interaction |
| Cross-origin / HTTPS requirement for speech API | Medium | Deploy to HTTPS from day one |
