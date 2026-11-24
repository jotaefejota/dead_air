export interface EndScreenProps {
  conclusion: string
  onReplay: () => void
}
export function EndScreen({ conclusion, onReplay }: EndScreenProps) {
  return (
    <section aria-labelledby="end-screen-title">
      <h1 id="end-screen-title">Transmission ended</h1>
      <p>{conclusion}</p>
      <button type="button" onClick={onReplay}>
        Play again
      </button>
    </section>
  )
}
