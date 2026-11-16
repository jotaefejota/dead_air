# DEAD AIR — Project Structure & Conventions

## Directory layout

```
/
├── .kiro/
│   ├── steering/          # Product, tech, structure docs
│   └── planning/          # Roadmap and milestone tracking
├── public/
│   └── audio/             # Static audio assets (static loops, sfx)
├── src/
│   ├── engine/            # Narrative engine — no UI, no browser APIs
│   │   ├── types.ts       # StoryState, StoryEvent, PlayerIntent, etc.
│   │   ├── chapters/      # One file per chapter (data + transitions)
│   │   └── engine.ts      # State machine runner
│   ├── audio/             # Web Audio API wrappers and FX chain
│   │   ├── RadioFX.ts     # Bandpass + distortion + noise chain
│   │   └── AudioContext.ts
│   ├── speech/            # Input and output abstractions
│   │   ├── SpeechInput.ts # SpeechRecognition wrapper + text fallback
│   │   └── SpeechOutput.ts# SpeechSynthesis wrapper
│   ├── components/        # React UI components
│   │   ├── WalkieTalkie/  # Device shell, screen, PTT button
│   │   └── Transcript/    # Scrolling message log
│   ├── hooks/             # React custom hooks
│   └── main.tsx           # App entry point
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## Coding conventions

- **Barrel exports**: each directory exposes a single `index.ts`; nothing imports from deep paths across module boundaries.
- **Engine purity**: files under `src/engine/` must not import from `src/audio/`, `src/speech/`, or `src/components/`. Enforce with an ESLint rule or a comment convention.
- **Naming**: PascalCase for components and classes, camelCase for functions and variables, SCREAMING_SNAKE_CASE for narrative state IDs (e.g. `INTRO_STATIC`, `PUZZLE_CLUE_1`).
- **Audio nodes**: always disconnect and release nodes when a scene ends to avoid memory leaks.
- **No inline styles**: use CSS Modules (`.module.css`) scoped to each component.
- **Types over interfaces** for data shapes; interfaces for contracts that may be implemented by multiple classes (e.g. `IInputDevice`).

## Module boundaries

```
engine      ←  no dependencies on other src modules
audio       ←  may use engine types only
speech      ←  may use engine types only
components  ←  may import from all other modules
hooks       ←  may import from all other modules
```

A component orchestrates; it does not contain business logic or audio DSP code directly.
