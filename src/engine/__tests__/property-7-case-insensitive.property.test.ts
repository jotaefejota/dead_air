import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { keywordClassifier } from '../classifiers'
import type { IntentDefinition } from '../types'

// Feature: dead-air-web-mvp, Property 7: Intent classification is case-insensitive (keyword classifier)
// **Validates: Requirements 3.8**

describe('Property 7: Intent classification is case-insensitive', () => {
  it('returns the same intent for upper, lower, and mixed-case keyword responses', () => {
    const lowercaseWord = fc
      .array(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'), {
        minLength: 1,
        maxLength: 16,
      })
      .map((characters) => characters.join(''))

    fc.assert(
      fc.property(lowercaseWord, lowercaseWord, (keyword, intent) => {
        const candidates: IntentDefinition[] = [{ label: intent, keywords: [keyword] }]
        const response = `reply ${keyword} received`
        const mixedCaseResponse = [...response]
          .map((character, index) =>
            index % 2 === 0 ? character.toUpperCase() : character.toLowerCase(),
          )
          .join('')
        const expectedIntent = keywordClassifier(response, candidates)

        expect(expectedIntent).toBe(intent)
        expect(keywordClassifier(response.toUpperCase(), candidates)).toBe(expectedIntent)
        expect(keywordClassifier(response.toLowerCase(), candidates)).toBe(expectedIntent)
        expect(keywordClassifier(mixedCaseResponse, candidates)).toBe(expectedIntent)
      }),
      { numRuns: 100 },
    )
  })
})
