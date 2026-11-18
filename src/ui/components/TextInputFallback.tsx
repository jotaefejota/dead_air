import { useState, type FormEvent } from 'react'

export interface TextInputFallbackProps {
  isPlaying: boolean
  sessionComplete: boolean
  submitResponse: (text: string) => void
}

/**
 * Accessible typed-response control for the text-only play mode.
 */
export function TextInputFallback({
  isPlaying,
  sessionComplete,
  submitResponse,
}: TextInputFallbackProps) {
  const [text, setText] = useState('')
  const isDisabled = isPlaying || sessionComplete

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
      <label htmlFor="text-response">Your response</label>
      <input
        id="text-response"
        name="response"
        type="text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={isDisabled}
        autoComplete="off"
      />
      <button type="submit" disabled={isDisabled}>
        Transmit
      </button>
    </form>
  )
}
