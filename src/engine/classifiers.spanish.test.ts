import { describe, expect, it } from 'vitest'
import { frecuencia92Chapter } from '../content/chapter-01'
import { classifyAndAdvance, createSession } from './narrativeEngine'
import { keywordClassifier, normalizeSpanishIntent } from './classifiers'

const choice = (id: string) => {
  const node = frecuencia92Chapter.nodes[id]
  if (node.kind !== 'choice') throw new Error(`Expected choice ${id}`)
  return node
}

describe('Spanish intent classifier', () => {
  it('normalizes Spanish case, accents, punctuation, and whitespace', () => {
    expect(normalizeSpanishIntent('  ¡ESTANTERÍA...  ')).toBe('estanteria')
    expect(keywordClassifier('¡Por la escalera!', choice('choice-route').branches.flatMap((branch) => branch.intents))).toBe('stairs')
    expect(keywordClassifier('ESTANTERIA', choice('choice-search').branches.flatMap((branch) => branch.intents))).toBe('books')
  })

  it('uses complete Unicode-safe phrases, longest phrase precedence, and source order', () => {
    const route = choice('choice-route').branches.flatMap((branch) => branch.intents)
    expect(keywordClassifier('pasillo oscuro', route)).toBe('hallway')
    expect(keywordClassifier('subescalera', route)).toBeNull()
    expect(keywordClassifier('escalera', [
      { label: 'first', keywords: ['escalera'] },
      { label: 'second', keywords: ['escalera'] },
    ])).toBe('first')
  })

  it('honours authored negative identity responses as help, and unmatched input defaults', () => {
    const session = { ...createSession(frecuencia92Chapter), currentNodeId: 'choice-identity' }
    expect(classifyAndAdvance('No soy Hugo.', session, frecuencia92Chapter)).toMatchObject({
      classifierResult: 'help', destinationNodeId: 'identity-help', selectedBranch: 'help',
    })
    expect(classifyAndAdvance('hello there', session, frecuencia92Chapter)).toMatchObject({
      classifierResult: null, destinationNodeId: 'identity-help', selectedBranch: 'DefaultBranch',
    })
  })

  it('classifies every authored phrase for every source choice', () => {
    for (const nodeId of ['choice-route', 'choice-identity', 'choice-search', 'choice-escape']) {
      const node = choice(nodeId)
      for (const branch of node.branches) {
        for (const intent of branch.intents) {
          for (const response of intent.keywords) {
            const session = { ...createSession(frecuencia92Chapter), currentNodeId: nodeId }
            expect(classifyAndAdvance(response, session, frecuencia92Chapter)).toMatchObject({
              classifierResult: intent.label,
              destinationNodeId: branch.targetNodeId,
            })
          }
        }
      }
    }
  })
})
