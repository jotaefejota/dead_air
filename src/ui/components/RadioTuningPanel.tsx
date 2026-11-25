import type { RadioTuningValues } from '../../audio/radioVoiceProfile'

interface RadioTuningPanelProps {
  values: RadioTuningValues
  onChange: (values: RadioTuningValues) => void
  onReset: () => void
  onSample: () => void
  disabled: boolean
}

const controls: Array<{ key: keyof RadioTuningValues; label: string; max: number }> = [
  { key: 'muffle', label: 'Muffle', max: 100 },
  { key: 'distortion', label: 'Distortion', max: 100 },
  { key: 'shortEcho', label: 'Short Echo', max: 30 },
  { key: 'radioStatic', label: 'Radio Static', max: 100 },
]

/** Development-only controls for the centralized radio voice profile. */
export function RadioTuningPanel({ values, onChange, onReset, onSample, disabled }: RadioTuningPanelProps) {
  return <aside className="radio-tuning" aria-label="Radio Tuning">
    <h2>Radio Tuning</h2>
    {controls.map(({ key, label, max }) => <label key={key}>{label} <output>{values[key]}</output>
      <input aria-label={label} type="range" min="0" max={max} value={values[key]} disabled={disabled} onChange={(event) => onChange({ ...values, [key]: Number(event.currentTarget.value) })} />
    </label>)}
    <div><button type="button" onClick={onSample} disabled={disabled}>Play f92-01 sample</button><button type="button" onClick={onReset}>Reset production defaults</button></div>
  </aside>
}
