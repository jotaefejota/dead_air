# DEAD AIR

> *"Someone is transmitting. Someone is listening."*

DEAD AIR is a voice-driven interactive mystery for the browser. You receive eerie transmissions through a simulated walkie-talkie, respond with push-to-talk or typed text, and solve audio puzzles to advance through a short narrative chapter.

Built for **Kiroween 2026** — Resurrection category.

## Requirements and installation

- Node.js and npm (use the versions recorded in `package-lock.json`).
- A modern Chromium-based browser for the intended voice experience.
- For local audio generation on macOS: the built-in `say` command plus `ffmpeg` and `ffprobe` on `PATH`.

```sh
npm ci
npm run dev
```

Vite prints the local development URL. No account, API key, database, server process, or backend service is required.

## How to play

1. Open the app in Chrome or another supported Chromium browser over HTTPS (or `localhost` during local development).
2. Choose English (default) or Español while the radio is off. The selected locale controls captions, recognition, intent vocabulary, and F92 audio.
3. Turn on the radio and allow microphone access if you want to use push-to-talk.
4. Hold the **PTT button**, speak your response, then release it.
5. If microphone access or Web Speech is unavailable, use the typed response fallback.
6. Listen and follow the signal.

One complete chapter is playable in under 10 minutes.

## Architecture

The React application is bundled by Vite into static files. Chapter definitions in `src/content/chapter-*.json` describe the narrative graph and reference stable `tx-*` transmission IDs. `src/content/transmissions.json` provides the corresponding displayed dialogue. At runtime, `useGameSession` advances the local narrative engine and `AudioSystem` preloads and plays the generated clips listed in `src/audio/transmissions.json`. Browser microphone, pointer-to-talk, Web Audio, and Web Speech access are isolated behind browser HAL and speech-recognizer adapters.

The app has no backend. A static host only needs to serve the generated `dist/` directory and permit normal same-origin requests for the bundled files and `/audio/*.mp3` assets.

## Static hosting and browser compatibility

Run `npm run build` to create the publishable `dist/` directory. Vite copies `public/audio/` into `dist/audio/`; audio is requested using root-relative `/audio/<file>.mp3` URLs. Therefore, the current bundle must be hosted at a domain root, or the host must map `/audio/` to the app's `audio/` directory. It is **not ready for arbitrary subpath hosting** (for example, `https://example.com/dead-air/`) without a code/configuration change.

Microphone capture requires a secure context: deploy over HTTPS. `localhost` is treated as secure by browsers for development. Microphone permission can be denied, absent, or unavailable on a device. Web Speech recognition uses the browser's native `SpeechRecognition` or `webkitSpeechRecognition` implementation; support and service availability vary by browser and platform. When recognition is unavailable or errors, the app switches to typed text input. Web Audio playback is started from the Begin interaction to satisfy browser autoplay policies.

Automated checks do not prove physical microphone hardware, operating-system permissions, native speech recognition, or real-device audio output. Before publication, manually test these conditions on the intended HTTPS host and browser.

## Transmission audio workflow

Frecuencia 92 has an immutable Spanish source under `narrative/01 Frecuencia92/`; runtime packs in `src/content/locales.ts` select English or Spanish captions, intent terms, and locale-suffixed externally produced assets. The legacy spoken dialogue source lives in `src/content/transmissions.json`. Chapter JSON files only reference its stable `tx-*` IDs. Generated MP3 files live in `public/audio/`, and `src/audio/transmissions.json` is the generated-asset manifest. Do not put dialogue text in the manifest or edit generated filenames by hand.

```sh
# Generate every missing clip, preserve existing MP3s, and refresh manifest durations
npm run audio:generate

# Generate one clip only
npm run audio:generate -- --id tx-04-the-radio-clicks-on-and-the-voice-thanks-you

# Deliberately replace assets, optionally choosing a voice and rate
npm run audio:generate -- --force --voice Moira --rate 145

# CI-safe integrity check: no say or ffmpeg is invoked
npm run audio:check
```

`audio:generate` reads dialogue from the source JSON, uses `say` to create temporary AIFF audio, converts it to 128 kbps MP3 with `ffmpeg`, then records rounded `ffprobe` durations in the manifest. Existing MP3s remain untouched unless `--force` (or `--regenerate`) is supplied. The command validates that every transmission ID referenced by `chapter-*.json` has both a manifest entry and an MP3 asset. Use `--output-dir`, `--source`, `--manifest`, and `--content-dir` for local experiments without changing project files.

### Provisional radio-audio quality

The browser radio treatment is provisional. **Profile C** is the preferred current setting. Offline comparison currently finds the C1, C2, and C3 compressor variants near-identical, so they are not evidence of a meaningful compressor-quality difference. This implementation makes no claim to match a Motorola radio or any other specific device. Use `npm run audio:compare` for local inspection only; its WAV files and reports are disposable output under `audio-compare/`.

## Adding a chapter

1. Add a `src/content/chapter-<id>.json` narrative definition using stable `tx-*` IDs.
2. Add each new ID and its displayed dialogue to `src/content/transmissions.json`.
3. Generate the matching clips with `npm run audio:generate`, then commit the resulting `public/audio/*.mp3` files and `src/audio/transmissions.json` manifest changes.
4. Wire the selected chapter into the application, and add unit and E2E coverage for its paths.
5. Run `npm run audio:check`, the verification suite, and a production build before review.

## Verification

```sh
npm test
npm run lint
npm run build
npm run audio:check
npm run e2e
```

`npm run e2e` builds the production bundle and starts an isolated Vite preview server on `127.0.0.1:4175`. It only discovers `e2e/**/*.spec.ts`, so Vitest tests are never run by Playwright. The E2E suite uses `?e2e=1`, which replaces audio playback with zero-duration stubs. The physical power lifecycle has E2E coverage. Mocked Spanish PTT traversal coverage remains pending.

### Native-browser checks still require manual QA

Chromium automation cannot reliably exercise the operating-system microphone prompt, a real microphone stream, the native Web Speech service, or physical audio output. Manually verify microphone permission grant and denial, the visible recording and processing states while using physical PTT, the three-second no-speech recovery, typed fallback after a native Web Speech failure, and audio playback on the intended HTTPS host.

## Repository hygiene

`dist/`, `coverage/`, `test-results/`, `playwright-report/`, `audio-compare/`, `node_modules/`, `.env*`, and `.DS_Store` are ignored. `audio-compare/` contains disposable WAV renders and reports. Never commit secrets. Generated MP3 assets under `public/audio/` and the checked-in transmission manifest are application content and are intentionally not ignored.

## Publication gate

This repository has only been checked locally. Publishing requires explicit approval after the intended hosting root, HTTPS configuration, and manual browser/device QA have been confirmed. No deployment or publishing action has been performed.
