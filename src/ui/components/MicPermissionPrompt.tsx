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
      <p>Permite el acceso al micrófono para responder a las transmisiones manteniendo pulsado el botón para hablar.</p>
      <button type="button" onClick={requestAccess}>Permitir acceso</button>
      <button type="button" onClick={() => onComplete('text')}>Continuar en modo texto</button>
    </main>
  )
}
