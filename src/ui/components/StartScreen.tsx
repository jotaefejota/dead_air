export interface StartScreenProps {
  startSession: () => void
}

/** Displays the idle entry point for a new narrative session. */
export function StartScreen({ startSession }: StartScreenProps) {
  return (
    <section aria-labelledby="start-screen-heading">
      <h1 id="start-screen-heading">Dead Air</h1>
      <button type="button" onClick={startSession}>
        Empezar
      </button>
    </section>
  )
}
