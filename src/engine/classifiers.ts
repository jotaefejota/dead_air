import type { IntentClassifier } from './types'

function matchesKeyword(response: string, keyword: string): boolean {
  const escaped = keyword.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  return escaped.length > 0 && new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, 'i').test(response)
}

/** Matches authored phrases before single-word intents, then preserves candidate order. */
export const keywordClassifier: IntentClassifier = (response, candidateIntents) => {
  const normalizedResponse = response.trim()
  const candidates = candidateIntents.flatMap((intent, intentIndex) =>
    intent.keywords.map((keyword) => ({ intent, keyword, intentIndex })),
  ).sort((left, right) => {
    const wordDifference = right.keyword.trim().split(/\s+/).length - left.keyword.trim().split(/\s+/).length
    return wordDifference || left.intentIndex - right.intentIndex
  })
  return candidates.find(({ keyword }) => matchesKeyword(normalizedResponse, keyword))?.intent.label ?? null
}
