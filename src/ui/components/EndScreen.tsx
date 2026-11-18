export interface EndScreenProps {
  onReplay: () => void
}

export function EndScreen({ onReplay }: EndScreenProps) {
  return (
    <section aria-labelledby="end-screen-title">
      <h1 id="end-screen-title">Transmission ended</h1>
      <p>The signal has gone quiet. Thanks for listening.</p>
      <button type="button" onClick={onReplay}>
        Play again
      </button>
    </section>
  )
}
