import { describe, expect, it } from 'vitest'
import { classifyAndAdvance, createSession } from '../engine/narrativeEngine'
import { localePacks, localizedChapter, SUPPORTED_LOCALES } from './locales'
describe('F92 localized runtime packs', () => {
  it('contains a complete locale-suffixed audio and dialogue inventory', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const pack = localePacks[locale]
      expect(Object.keys(pack.dialogueById)).toHaveLength(22)
      expect(Object.keys(pack.manifest)).toHaveLength(22)
      for (const [id, clip] of Object.entries(pack.manifest)) expect(clip.file).toBe(`${id}.${locale}.mp3`)
    }
  })
  it('uses one graph while English and Spanish route every explicit intent to the same targets', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const chapter = localizedChapter(locale)
      for (const node of Object.values(chapter.nodes)) if (node.kind === 'choice') for (const branch of node.branches) for (const intent of branch.intents) for (const phrase of intent.keywords) {
        const result = classifyAndAdvance(phrase, { ...createSession(chapter), currentNodeId: node.id }, chapter)
        expect(result.destinationNodeId).toBe(branch.targetNodeId)
      }
    }
  })
  it('covers English identity help and future phrases, and reaches f92-05 on all routes', () => {
    const chapter = localizedChapter('en-US')
    for (const phrase of ["I'm not Hugo", "I'm someone else"]) expect(classifyAndAdvance(phrase, { ...createSession(chapter), currentNodeId: 'choice-identity' }, chapter).destinationNodeId).toBe('identity-future')
    for (const phrase of ['I can help you', "I'm here to help"]) expect(classifyAndAdvance(phrase, { ...createSession(chapter), currentNodeId: 'choice-identity' }, chapter).destinationNodeId).toBe('identity-help')
    for (const route of ['stairs', 'hallway', 'unmatched']) {
      let state = createSession(chapter); const promptIds: string[] = []
      const start = chapter.nodes[state.currentNodeId]; if (start.kind === 'choice') promptIds.push(start.promptTransmissionId)
      state = classifyAndAdvance(route, state, chapter).sessionState
      while (chapter.nodes[state.currentNodeId].kind !== 'choice') { const node = chapter.nodes[state.currentNodeId]; if (node.kind === 'dialogue' || node.kind === 'convergence') state = { ...state, currentNodeId: node.nextNodeId }; else break }
      const identity = chapter.nodes[state.currentNodeId]; if (identity.kind === 'choice') promptIds.push(identity.promptTransmissionId)
      expect(promptIds).toContain('f92-05')
    }
  })
})
