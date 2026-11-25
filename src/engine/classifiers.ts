import type { IntentClassifier } from './types'

/** Normalizes Spanish user input without changing authored intent definitions. */
export function normalizeSpanishIntent(value: string): string {
  return value
    .toLocaleLowerCase('es-ES')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function containsCompletePhrase(response: string, phrase: string): boolean {
  return (` ${response} `).includes(` ${phrase} `)
}

/** Matches complete authored phrases longest-first, preserving authored order on ties. */
export const keywordClassifier: IntentClassifier = (response, candidateIntents) => {
  const normalizedResponse = normalizeSpanishIntent(response)
  if (!normalizedResponse) return null

  const candidates = candidateIntents.flatMap((intent, intentIndex) =>
    intent.keywords.map((keyword, keywordIndex) => ({
      intent,
      phrase: normalizeSpanishIntent(keyword),
      intentIndex,
      keywordIndex,
    })),
  ).filter(({ phrase }) => phrase.length > 0).sort((left, right) => {
    const lengthDifference = right.phrase.split(' ').length - left.phrase.split(' ').length
    return lengthDifference || left.intentIndex - right.intentIndex || left.keywordIndex - right.keywordIndex
  })

  return candidates.find(({ phrase }) => containsCompletePhrase(normalizedResponse, phrase))?.intent.label ?? null
}
