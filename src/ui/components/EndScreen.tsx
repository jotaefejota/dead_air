export interface EndScreenProps {
  conclusion: string
  onReplay: () => void
}
export function EndScreen({ conclusion, onReplay }: EndScreenProps) {
  return (
    <section aria-labelledby="end-screen-title">
      <h1 id="end-screen-title">Transmisión terminada</h1>
      <p>{conclusion}</p>
      <button type="button" onClick={onReplay}>
        Jugar de nuevo
      </button>
    </section>
  )
}
