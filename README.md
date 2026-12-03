# DEAD AIR

> *Someone is transmitting. Someone is listening.*

DEAD AIR is a short interactive radio mystery that runs entirely in the browser. You find a forgotten walkie-talkie, switch it on, and a voice answers. You reply by **holding the orange button and speaking** (or by typing), and your words decide where the story goes.

Built for **Kiroween 2026, Resurrection category**.

| | |
|---|---|
| **Play it** | https://dead-air-rust.vercel.app |
| **Demo video** | https://www.youtube.com/watch?v=Qg7ozG64wS4 |
| **Source** | this repository (code under MIT; creative assets excluded, see [License](#license-and-credits)) |
| **Languages** | English (default) and Spanish (Spain) |

Chapter 01 is called **Frequency 92** (*Frecuencia 92* in Spanish). There is no sign-up, no backend and no API key: it is a static site.

## The idea: resurrecting the walkie-talkie

A handheld radio is a strange kind of computer: one button, one voice, nothing on a screen. You press to speak, you let go to listen, and everything else happens in your head. DEAD AIR brings that back from the dead as a storytelling device.

- The whole interface is **one photographic walkie-talkie**. There are no menus, scores or HUD. The power dial, the orange push-to-talk button and the volume dial are transparent hotspots laid over the radio image, so you operate the object itself.
- The experience is **progressively revealed**. A new player sees only the radio. Hints (how to switch on, how to talk, how to type instead) appear only after you have had a few seconds to discover the controls yourself, and the title is withheld until the story ends.
- Voices come through a **radio treatment** (compression, band-limiting, squelch clicks) so Clara sounds like she is on the other end of a real handset.

## How to play (no spoilers)

You receive a call from **Clara**. She is somewhere she should not be, and she needs a voice on the radio to help her. Four times, she stops and waits for your answer.

1. **Turn it on.** Tap or click the large dial on the radio's face. If you wait a few seconds, a hint appears. (Pick English or Español first with the small selector in the corner; it disappears once the radio is on.)
2. **Listen.** Clara's transmission plays. You cannot talk over her; the button is locked until she has finished.
3. **Talk back.** The first time, the orange button starts to glow when it is your turn. **Hold it, speak, then release.** Short answers work best: say what you would do, in your own words.
4. **Or type.** If your browser has no voice recognition, the microphone is blocked, or recognition fails, a text box opens straight away. It is also always available from the **Type instead** link that appears after a short wait.
5. **Captions** can be switched on with the small *Captions* link in the bottom-right corner.
6. **There are no wrong answers.** If the game does not recognise what you said, the story continues down a default path, so you are never stuck.

A full playthrough takes roughly **two to three minutes** and ends in one of **two endings**. A title card then offers **Replay**.

**Tip:** turn your device volume up and use headphones if you can.

## Browser compatibility

Voice input uses the browser's built-in Web Speech API, so support depends on the browser. **Typing works everywhere.**

| Browser | Voice input | Status |
|---|---|---|
| Chrome (desktop) | Yes | Primary target; tested manually |
| Edge and other Chromium browsers | Expected | Same engine; not separately tested |
| Chrome (Android) | Expected | Not verified |
| Safari (macOS and iOS) | Partial | A recognition session starts, but reliable end-to-end recognition is **not confirmed** and is still being investigated. Use typed input if voice does not register. |
| Firefox | No | No Web Speech recognition; typed input only |

Other requirements: HTTPS (or `localhost`) for microphone access, and a one-time microphone permission prompt. The app only asks for the microphone when you first use push-to-talk.

**Privacy.** DEAD AIR never records, stores or uploads your voice, and has no analytics, cookies or storage. Speech recognition is performed by your browser, and some browsers send the audio to their vendor's recognition service; that is outside this app's control. The only requests the app itself makes are for its own static files and the web fonts (DM Mono and Oswald, loaded from Google Fonts).

## Technical architecture

DEAD AIR is a React + TypeScript single-page app built with Vite and deployed as static files. There is no server.

```
 pointer / touch ─► BrowserHAL ─► usePTT ─► SpeechRecognizer (Web Speech, en-US / es-ES)
                    (IPTTSource)      │                │
 typed text ───────────────────────────┴────────────────┘
                                       ▼
                               useGameSession  ──►  Narrative Engine (pure TypeScript)
                       (power lifecycle, locking)   classifyAndAdvance / advanceAuto
                                       │
                                       ▼
                 PlaybackController ─► AudioSystem (Web Audio) ─► BrowserHAL (IAudioOutput)
```

- **Narrative engine** (`src/engine/`): a pure, deterministic state machine over a graph of dialogue, choice, convergence and ending nodes. It has **no React, DOM or browser imports**, and an ESLint `no-restricted-imports` rule enforces that. Choices are matched by keyword and phrase lists (accent- and case-insensitive); anything unmatched takes the node's default branch. There is **no runtime AI**.
- **One graph, two languages.** The chapter lives in `narrative/01 Frecuencia92/` (graph, dialogue, sound-effect cues, notes). `src/content/chapter-01.ts` adapts it, and `src/content/locales.ts` supplies each language's captions, intent vocabulary, UI strings, recognition locale and audio manifest. Branching logic is never duplicated.
- **Hardware abstraction layer** (`src/hal/`): `IPTTSource`, `IMicrophoneSource` and `IAudioOutput` isolate browser APIs from the rest of the app.
- **Audio** (`src/audio/`): `AudioSystem` preloads and plays one transmission at a time through a light Web Audio chain (compressor, 250 Hz high-pass, 3.6 kHz low-pass). `PlaybackController` guarantees order, so no clip is skipped, repeated or overlapped, and a missing clip can never block the story. The squelch clicks and the end-of-chapter disconnect sound are **synthesised in code**; there are no sampled sound effects.
- **Power lifecycle** (`useGameSession`): `off → booting → playing → disconnecting → ending → off`. Manual power-off cancels playback and speech, and stale callbacks from a previous session are ignored.
- **Text fallback**: always available, never delayed when voice fails.

### Repository layout

```
.kiro/                 Kiro steering docs, specs and planning (see below)
narrative/01 Frecuencia92/   Approved story source (graph, dialogue, cues, notes)
production/            Bilingual voice-production script (CSV)
public/audio/          The 44 voice clips the app plays (22 per language)
public/images/         Radio artwork
scripts/               Audio integrity check, voice generation and comparison tooling
src/engine, audio, speech, hal, content, ui/    Application code and tests
e2e/                   Playwright end-to-end tests
```

## Run it locally

Requirements: **Node.js 22.12 or newer** and npm. No account, API key or backend is needed.

```sh
npm ci
npm run dev        # http://localhost:5173
```

```sh
npm run build      # type-check and build static files into dist/
npm run preview    # serve the production build locally
```

Useful query parameters:

| URL | Purpose |
|---|---|
| `/?locale=es-ES` | Start in Spanish |
| `/?debugVoice=1` | Show the timestamped voice-recognition diagnostics panel (copyable log) |
| `/?dev=1` | Show the developer radio-tuning panel |
| `/?e2e=1` | Replace audio playback with zero-length stubs (used by automated tests) |

### Tests and checks

```sh
npm test           # Vitest: unit, property-based (fast-check) and component tests
npm run lint       # ESLint, including the engine import-boundary rule
npm run e2e        # Playwright: builds, serves on 127.0.0.1:4175, runs against ?e2e=1
npm run audio:check   # every dialogue line has a manifest entry and a real MP3 in both languages; no stray clips
```

At the time of writing: 126 unit and integration tests in 32 files, 2 end-to-end tests, and a clean production audit (`npm audit --omit=dev`). The end-to-end tests use stubbed audio and typed input; they **cannot** exercise a real microphone, the operating-system permission prompt or a browser's native recognizer, so those were checked by hand.

### Deploying

`dist/` is plain static content. Audio and images are requested from root-relative paths (`/audio/…`, `/images/…`), so host the site at a **domain root** (as Vercel does by default). It will not work from a sub-path such as `example.com/dead-air/` without a configuration change. No environment variables are required.

## How Kiro was used

DEAD AIR was built with Kiro as a spec-driven, test-gated workflow. Everything below is tracked in this repository.

**Steering** (`.kiro/steering/`): `product.md` fixed the scope (web-first, no hardware dependency, no required runtime AI); `tech.md` set the stack and the rule that the narrative engine stays pure and I/O-agnostic; `structure.md` recorded the intended module boundaries; and `developer-preferences.md` (`inclusion: always`) set working rules such as small testable steps, never claim something works without verifying it, and never push or deploy without explicit approval. Those rules were followed: every push and deployment happened on request. The steering documents describe the *original* plan, so the specs and the code are the source of truth where they differ.

**Specs** (`.kiro/specs/`):
- `dead-air-web-mvp/` holds the requirements (11), a design with ten numbered correctness properties, and a milestone task list. The milestones ran in order: tooling → narrative engine → playable text version → audio → push-to-talk and speech → visual interface → end-to-end testing and release.
- `dead-air-chapter-v2/` is the Frecuencia 92 specification. Its Requirement 2 (*Immutable Source-Preserving Narrative Integration*) makes the four approved JSON files in `narrative/01 Frecuencia92/` the single source of truth: they must not be modified, and any ambiguity must stop implementation and go back for review rather than be resolved by inventing content. The agents therefore only *adapted* the approved story; they did not write it.
- `kiroween-resurrection-localization/plan.md` is the bilingual audio and localization plan, covering the English adaptation, voice direction and the single-graph, two-locale architecture.
- Each spec's `tasks.md` records which milestones were verified. A few manual-QA checkpoints are deliberately left unchecked where only a human can verify them.

**Implementation and testing.** Kiro agents implemented tasks milestone by milestone, delegating work to sub-agents and running an independent validation pass on substantial changes. The design's correctness properties became property-based tests in `src/engine/__tests__/` (for example, that an unmatched answer always takes the default branch, that classification ignores letter case, and that classification is a pure function). Kiro also built the audio-generation tooling in `scripts/`, the power-lifecycle state machine, and the `?debugVoice=1` diagnostics used to investigate speech recognition on iOS Safari. Lint, unit tests, end-to-end tests and the audio integrity check gated each milestone.

## Physical radio: explored, not shipped yet

During development, we explored how Dead Air could be played using a real vintage walkie-talkie. The proposed setup uses a second, compatible radio connected to a Mac via an AIOC (All-In-One Cable) USB interface. This interface provides bidirectional audio and software-controlled Push-to-Talk (PTT) through a Kenwood K1 two-pin accessory connector.

The player could use a vintage walkie-talkie, while a more modern radio acts as the computer-connected base station, provided both radios share compatible frequencies and modulation.

The existing architecture separates the narrative engine from audio input, playback and speech recognition. Physical radio support would therefore primarily require an alternative audio transport layer and a local hardware bridge to manage radio transmission, reception and PTT control, without changing the core narrative engine or story structure.

This approach was researched but not implemented or validated with physical hardware. The current MVP recreates the walkie-talkie experience entirely in the browser.

## Developer tooling

These scripts are for development only. **The running app has no dependency on ElevenLabs or on any generation tool.**

**Voice generation (ElevenLabs).** `production/f92-bilingual-production.csv` is the script for all 44 clips (22 per language), and `scripts/generate-elevenlabs-f92.mjs` renders them. It reads `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` from your environment or from a local `.env` file (git-ignored; never commit it). It resolves the *Low Quality Phone* effect from ElevenLabs' live catalogue, skips files that already exist, and refuses to overwrite without `--force`.

```sh
node scripts/generate-elevenlabs-f92.mjs --locale batch --dry-run        # list files and estimated credits
node scripts/generate-elevenlabs-f92.mjs --id f92-01 --locale en-US      # one clip
node scripts/generate-elevenlabs-f92.mjs --locale batch                  # every missing clip
```

**Audio integrity.** `npm run audio:check` (`scripts/check-audio.mjs`) needs no credentials or network. It confirms that every line in the approved dialogue has an entry in `src/audio/f92-locales.json` and a real MP3 for both languages, that the files are named `<id>.<locale>.mp3`, and that `public/audio/` contains nothing else.

**Audio comparison.** `npm run audio:compare` renders disposable before/after WAV files of one shipped clip to `audio-compare/` (git-ignored) for listening tests.

## License and credits

### What the MIT license covers

The **source code** is released under the [MIT License](LICENSE).

### What it does not cover

The following creative assets are included so the project runs, but they are **not** under the MIT license. They are © 2026 jotaefejota, **all rights reserved**, and may not be reused or redistributed without permission (open an issue on GitHub to ask).

| Asset | Where |
|---|---|
| Story and dialogue (Spanish source, English adaptation and voice-direction notes) | `narrative/`, `production/f92-bilingual-production.csv`, and the dialogue text in `src/content/` |
| Voice recordings | `public/audio/*.mp3` |
| Walkie-talkie artwork | `public/images/final-resurrection-walkie-talkie.png` |

### Credits

- **Voice acting:** generated with [ElevenLabs](https://elevenlabs.io) Text to Speech (model `eleven_v4`, voice-library voice *Penelope – Teen, Joyous and Expressive*, *Low Quality Phone* audio effect). The recordings were generated under a **paid ElevenLabs subscription**; ElevenLabs states that content generated during a paid subscription can be used commercially and indefinitely, subject to its [Service-Specific Terms](https://elevenlabs.io/service-specific-terms) ([source](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform)). They were generated once and ship as static files; the running app never calls ElevenLabs.
- **Walkie-talkie artwork:** generated with **OpenAI ChatGPT** (image generation), based on reference photographs of the author's own vintage walkie-talkies. The file carries embedded Content Credentials (C2PA) marking it as AI-generated, which have been left intact.
- **Sound effects:** squelch, static and the end-of-chapter disconnect sound are synthesised in the browser; no sampled audio is used.
- **Fonts:** DM Mono and Oswald from Google Fonts, under the SIL Open Font License.
- **Software:** React, Vite, TypeScript, Vitest, Playwright, fast-check and ESLint, each under its own open-source license (see `package-lock.json`).
- **Built with** [Kiro](https://kiro.dev).
