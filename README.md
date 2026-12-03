# DEAD AIR

> *Someone is transmitting. Someone is listening.*

DEAD AIR is a short interactive radio mystery that runs in your browser. You find a forgotten walkie-talkie, switch it on, and a voice answers. **Hold the orange button and speak** (or type) to reply. Your words decide where the story goes.

Built for **Kiroween 2026, Resurrection category**.

| | |
|---|---|
| **Play** | https://dead-air-rust.vercel.app |
| **Demo video** | https://www.youtube.com/watch?v=Qg7ozG64wS4 |
| **Languages** | English (default) and Spanish |
| **License** | Code: MIT. Story, voices and artwork: all rights reserved ([details](#license-and-credits)) |

Chapter 01 is **Frequency 92** (*Frecuencia 92*). No sign-up, no backend, no API key: it is a static site.

## Resurrecting the walkie-talkie

A handheld radio is one button and one voice, with nothing to look at. DEAD AIR brings that back as a way to tell a story.

- **The radio is the whole interface.** No menus, scores or HUD. The power dial, the orange push-to-talk button and the volume dial are invisible controls placed over a photo of the radio.
- **Hints appear slowly.** A new player sees only the radio. Help shows up after a few seconds of waiting, and the title appears only when the story ends.
- **Voices sound like they come through a handset**, with light compression, band-limiting and squelch clicks.

## How to play

You get a call from **Clara**. She is somewhere she should not be, and she needs your help. Four times, she stops and waits for your answer.

1. **Turn it on:** tap the large dial on the radio. (Choose English or Español first, using the small selector in the corner.)
2. **Listen:** the orange button is locked while Clara speaks.
3. **Talk back:** when the button glows, **hold it, speak, then release**. Short answers work best, for example what you would do.
4. **Or type:** if voice is unavailable or fails, a text box opens straight away. You can also open it any time with **Type instead**.
5. **Captions:** switch them on with the small *Captions* link in the bottom-right corner.

There are **no wrong answers**: if the game does not understand you, the story carries on. A playthrough takes about **2–3 minutes** and has **two endings**, then a title card offers **Replay**. Use headphones if you can.

## Browser support

Voice uses the browser's built-in Web Speech API, so it varies. **Typing works in every browser.**

| Browser | Voice | Notes |
|---|---|---|
| Chrome (desktop) | Yes | Main target, tested by hand |
| Edge, other Chromium | Expected | Not separately tested |
| Chrome (Android) | Expected | Not verified |
| Safari (macOS, iOS) | Partial | Recording starts, but reliable recognition is **not confirmed**; type if voice does not register |
| Firefox | No | Typed input only |

Voice needs HTTPS (or `localhost`) and a one-time microphone permission, requested the first time you use the button.

**Privacy:** DEAD AIR does not record, store or upload your voice, and has no analytics or cookies. Your browser performs speech recognition, and some browsers send audio to their own service. The app itself only loads its own files and two fonts from Google Fonts.

## How it works

A React + TypeScript app, built with Vite and deployed as static files.

```
voice (Web Speech) or typing  ─►  narrative engine  ─►  audio playback  ─►  Clara
```

- **Narrative engine** (`src/engine/`): pure, deterministic TypeScript with **no React, DOM or browser imports**, enforced by an ESLint rule. Answers are matched against per-language keyword lists (ignoring case and accents). Anything unmatched takes a default branch. **There is no runtime AI.**
- **One story graph, two languages.** The story lives in `narrative/01 Frecuencia92/`. `src/content/locales.ts` supplies each language's captions, keywords, UI text, speech locale and audio, so the branching is never duplicated.
- **Audio** (`src/audio/`): plays one clip at a time, in order, through a light Web Audio chain. A missing clip can never block the story. Squelch and the closing disconnect sound are generated in code.
- **Radio lifecycle:** `off → booting → playing → disconnecting → ending → off`. Switching off mid-story cancels everything cleanly.
- **Hardware abstraction** (`src/hal/`): separates push-to-talk, microphone and audio output from the story logic.

## Run it locally

Needs **Node.js 22.12+**. No account or key.

```sh
npm ci
npm run dev        # http://localhost:5173
npm run build      # type-check and build into dist/
```

Optional URL parameters: `?locale=es-ES` (start in Spanish), `?debugVoice=1` (speech diagnostics log), `?dev=1` (radio tuning panel), `?e2e=1` (silent audio for automated tests).

```sh
npm test            # unit, property-based (fast-check) and component tests
npm run lint        # ESLint, including the engine import boundary
npm run e2e         # Playwright end-to-end tests
npm run audio:check # every dialogue line has a real MP3 in both languages
```

Currently 126 unit tests and 2 end-to-end tests pass. The end-to-end tests use typed input and silent audio, so the real microphone and browser speech recognition were checked by hand.

**Deploying:** host `dist/` at a domain **root** (Vercel does this by default), because audio and images use root-relative paths. No environment variables are needed.

## Built with Kiro

DEAD AIR was built with Kiro using specs, steering and test gates. Everything below is in this repository.

- **Steering** (`.kiro/steering/`): `product.md`, `tech.md` and `structure.md` set the scope, stack and module boundaries. `developer-preferences.md` (always included) set the working rules: small testable steps, verify before claiming success, and never push or deploy without approval. These files describe the original plan, so the specs and code win where they differ.
- **Specs** (`.kiro/specs/`):
  - `dead-air-web-mvp/`: 11 requirements, a design with 10 correctness properties, and milestone tasks (tooling → engine → text version → audio → voice → interface → testing and release).
  - `dead-air-chapter-v2/`: the Frecuencia 92 spec. Requirement 2 makes the four approved JSON files in `narrative/` the single source of truth, so the agents adapted the story and did not write it.
  - `kiroween-resurrection-localization/plan.md`: the English/Spanish plan.
  - Each `tasks.md` records what was verified. A few manual-QA checkpoints are deliberately left unchecked.
- **Implementation and testing:** Kiro agents built the tasks milestone by milestone, using sub-agents and an independent validation pass on larger changes. The correctness properties became property-based tests in `src/engine/__tests__/`. Kiro also built the audio tooling, the power lifecycle, and the `?debugVoice=1` diagnostics used to investigate iOS Safari.

## Physical radio: explored, not shipped yet

We explored playing DEAD AIR on a real vintage walkie-talkie. The idea: the player holds the vintage radio, while a second, compatible radio acts as a base station connected to a Mac through an **AIOC (All-In-One Cable)** USB interface. The AIOC provides two-way audio and software-controlled push-to-talk through a Kenwood K1 two-pin connector. Both radios would need compatible frequencies and modulation.

Because the narrative engine is separate from audio input, playback and speech recognition, this would mainly need a new audio transport and a local hardware bridge, with no change to the story or the engine.

This was **researched only, not implemented or tested with hardware**. The submitted MVP runs entirely in the browser.

## Voice generation (developer only)

The running app never calls ElevenLabs. The 44 clips were generated once from `production/f92-bilingual-production.csv` with `scripts/generate-elevenlabs-f92.mjs`. It reads `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` from your environment or a git-ignored `.env`, skips files that exist, and needs `--force` to overwrite.

```sh
node scripts/generate-elevenlabs-f92.mjs --locale batch --dry-run    # preview files and credits
node scripts/generate-elevenlabs-f92.mjs --id f92-01 --locale en-US  # one clip
```

`npm run audio:compare` renders disposable listening samples into `audio-compare/` (git-ignored).

## License and credits

The **source code** is under the [MIT License](LICENSE). These creative assets are **not**: they are © 2026 jotaefejota, all rights reserved, and need permission to reuse (open a GitHub issue).

| Asset | Where |
|---|---|
| Story and dialogue | `narrative/`, `production/`, dialogue text in `src/content/` |
| Voice recordings | `public/audio/*.mp3` |
| Radio artwork | `public/images/final-resurrection-walkie-talkie.png` |

**Credits**

- **Voices:** [ElevenLabs](https://elevenlabs.io) Text to Speech (`eleven_v4`, voice *Penelope – Teen, Joyous and Expressive*, *Low Quality Phone* effect), generated under a **paid subscription**. ElevenLabs says such content [can be used commercially](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform), subject to its [Service-Specific Terms](https://elevenlabs.io/service-specific-terms).
- **Radio artwork:** generated with **OpenAI ChatGPT** from reference photos of the author's own vintage walkie-talkies. Its embedded C2PA Content Credentials are left intact.
- **Sound effects:** generated in the browser, with no sampled audio.
- **Fonts:** DM Mono and Oswald (Google Fonts, SIL Open Font License).
- **Software:** React, Vite, TypeScript, Vitest, Playwright, fast-check and ESLint, each under its own license (see `package-lock.json`).
- **Built with** [Kiro](https://kiro.dev).
