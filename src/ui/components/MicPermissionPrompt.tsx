import type { IMicrophoneSource } from '../../hal/types'

export interface MicPermissionPromptProps {
  microphone: IMicrophoneSource
  onComplete: (inputMode: 'ptt' | 'text') => void
}

export function MicPermissionPrompt({ microphone, onComplete }: MicPermissionPromptProps) {
  const requestAccess = () => {
    void microphone.getStream().then(
      () => onComplete('ptt'),
      () => onComplete('text'),
    )
  }

  return (
    <main>
      <h1>Dead Air</h1>
      <p>Microphone access lets you answer transmissions by holding push-to-talk.</p>
      <button type="button" onClick={requestAccess}>Grant access</button>
      <button type="button" onClick={() => onComplete('text')}>Continue in text mode</button>
    </main>
  )
}
