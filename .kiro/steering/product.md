# DEAD AIR — Product

## What it is

DEAD AIR is a voice-driven interactive mystery experience built for the Kiroween 2026 hackathon (Resurrection category). Players receive eerie radio transmissions through a simulated walkie-talkie, respond with push-to-talk, and progress through short narrative chapters by solving audio puzzles.

The conceit: vintage handheld radios brought back to life as storytelling devices.

## MVP scope

The MVP is a web app. It must work without any physical hardware and must be demonstrable by hackathon judges in a browser.

**Confirmed decisions**
- Web-first. No hardware dependency for the demo.
- Push-to-talk via browser microphone (hold button → speak → release).
- Speech recognition via browser Web Speech API.
- Walkie-talkie UI with radio static, squelch, and transmission effects.
- One complete chapter: a short mystery with a setup, a puzzle, and a resolution.
- Runtime AI is optional and not required for the demo; narrative can be fully scripted.

**Out of scope for MVP**
- Physical walkie-talkie hardware integration.
- Multi-chapter narrative.
- Multiplayer or networked play.
- User accounts or persistence.

## Hardware concept (post-MVP)

A vintage handheld radio communicates with a compatible base radio connected to a Mac via USB/serial. The base radio acts as an audio I/O bridge; the web app or a local server handles speech recognition and narrative logic. The hardware layer replaces the browser UI but reuses the narrative engine unchanged.

## Player experience goals

- Atmospheric from the first second: static, low-fi voice, unsettling tone.
- Controls are intuitive — hold to talk, release to send, no tutorial needed.
- The first chapter is completable in under 10 minutes.
- Judges can evaluate the full loop without reading documentation.
