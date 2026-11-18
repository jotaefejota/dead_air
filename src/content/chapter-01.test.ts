import { describe, expect, it } from 'vitest'
import chapter from './chapter-01.json'
import { validateChapter } from '../engine/narrativeEngine'
import type { Chapter_Definition } from '../engine/types'

describe('chapter-01', () => {
  it('is structurally valid for the narrative engine', () => {
    expect(validateChapter(chapter as Chapter_Definition)).toEqual([])
  })
})
