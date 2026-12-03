/**
 * Timestamped voice-pipeline event log for `?debugVoice=1`.
 *
 * Every call is a no-op unless diagnostics are enabled, so production play never records anything.
 * The module has no React or DOM dependencies beyond reading the environment once when enabled.
 */
export interface VoiceLogEntry {
  readonly id: number
  /** Milliseconds since page load. */
  readonly at: number
  /** Milliseconds since the most recent PTT press, or null before the first press. */
  readonly sincePress: number | null
  /** AudioContext state when the event was logged (iOS can report "interrupted"), or null. */
  readonly context: string | null
  readonly label: string
  readonly detail: string
}

const MAX_ENTRIES = 400
let enabled = false
let nextId = 1
let pressAt: number | null = null
let entries: readonly VoiceLogEntry[] = []
let contextProbe: (() => string | null) | null = null
const listeners = new Set<() => void>()

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now())
const notify = (): void => listeners.forEach((listener) => listener())

export const isVoiceDiagnosticsEnabled = (): boolean => enabled

function describeEnvironment(): string {
  if (typeof window === 'undefined') return 'no window'
  const speech = window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
  const standalone = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches
  return [
    `SpeechRecognition=${speech.SpeechRecognition ? 'yes' : 'no'}`,
    `webkitSpeechRecognition=${speech.webkitSpeechRecognition ? 'yes' : 'no'}`,
    `AudioContext=${typeof window.AudioContext === 'function' ? 'yes' : 'no'}`,
    `mediaDevices=${typeof navigator !== 'undefined' && navigator.mediaDevices ? 'yes' : 'no'}`,
    `standalone=${standalone}`,
    `secure=${window.isSecureContext}`,
    `ua=${typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown'}`,
  ].join(' ')
}

export function setVoiceDiagnosticsEnabled(next: boolean): void {
  if (next === enabled) return
  enabled = next
  if (next) logVoice('diagnostics enabled', describeEnvironment())
}

/** Registers a probe so each entry records the live AudioContext state. */
export function setVoiceContextProbe(probe: (() => string | null) | null): void { contextProbe = probe }

/** Anchors the "since press" column to the moment the PTT control was pressed. */
export function markVoicePress(): void { if (enabled) pressAt = now() }

export function logVoice(label: string, detail = ''): void {
  if (!enabled) return
  const at = now()
  let context: string | null = null
  try { context = contextProbe?.() ?? null } catch { context = null }
  const entry: VoiceLogEntry = { id: nextId++, at, sincePress: pressAt === null ? null : at - pressAt, context, label, detail }
  entries = [...entries.slice(-(MAX_ENTRIES - 1)), entry]
  notify()
}

export function clearVoiceLog(): void { entries = []; pressAt = null; notify() }
export const getVoiceLog = (): readonly VoiceLogEntry[] => entries
export function subscribeVoiceLog(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

const seconds = (milliseconds: number): string => (milliseconds / 1000).toFixed(3)

export function formatVoiceLogEntry(entry: VoiceLogEntry): string {
  const press = entry.sincePress === null ? '' : ` Δ${seconds(entry.sincePress)}`
  const context = entry.context === null ? '' : ` [${entry.context}]`
  return `${seconds(entry.at)}s${press}${context} ${entry.label}${entry.detail ? ` — ${entry.detail}` : ''}`
}

export const formatVoiceLog = (log: readonly VoiceLogEntry[]): string => log.map(formatVoiceLogEntry).join('\n')

/** Test helper: returns the module to its initial, disabled state. */
export function resetVoiceDiagnostics(): void {
  enabled = false; nextId = 1; pressAt = null; entries = []; contextProbe = null; notify()
}
