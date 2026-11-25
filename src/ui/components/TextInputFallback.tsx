import { useState, type FormEvent } from 'react'

export interface TextInputFallbackProps {
  isPlaying: boolean
  sessionComplete: boolean
  submitResponse: (text: string) => void
  onActivate?: () => void
  disabled?: boolean
}

/**
 * Accessible typed-response control for the text-only play mode.
 */
export function TextInputFallback({
  isPlaying,
  sessionComplete,
  submitResponse,
  onActivate,
  disabled = false,
}: TextInputFallbackProps) {
  const [text, setText] = useState('')
  const isDisabled = disabled || isPlaying || sessionComplete

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isDisabled) {
      return
    }

    submitResponse(text)
    setText('')
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="text-response">Tu respuesta</label>
      <input
        id="text-response"
        name="response"
        type="text"
        value={text}
        onFocus={onActivate}
        onChange={(event) => setText(event.target.value)}
        disabled={isDisabled}
        autoComplete="off"
      />
      <button type="submit" disabled={isDisabled}>
        Transmitir
      </button>
    </form>
  )
}
