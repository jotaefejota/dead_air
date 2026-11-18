import type { IntentClassifier } from './types'

/**
 * Matches a player response against authored intent keywords in candidate order.
 */
export const keywordClassifier: IntentClassifier = (response, candidateIntents) => {
  const normalizedResponse = response.toLowerCase().trim()

  for (const candidate of candidateIntents) {
    for (const keyword of candidate.keywords) {
      if (normalizedResponse.includes(keyword.toLowerCase().trim())) {
        return candidate.label
      }
    }
  }

  return null
}
