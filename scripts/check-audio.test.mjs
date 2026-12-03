import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { checkAudio } from './check-audio.mjs'

const dirs = []
const mp3 = (size = 4096) => Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x64]), Buffer.alloc(size)])
/** Builds a tiny, valid project: two transmissions, two locales. */
function fixture(mutate = () => {}) {
  const root = mkdtempSync(join(tmpdir(), 'check-audio-')); dirs.push(root)
  const audioDir = join(root, 'audio'); mkdirSync(audioDir)
  const dialogueFile = join(root, 'dialogue.json'); const manifestFile = join(root, 'manifest.json')
  const ids = ['f92-01', 'f92-02']; const locales = ['en-US', 'es-ES']
  const manifest = Object.fromEntries(locales.map((l) => [l, Object.fromEntries(ids.map((id) => [id, { file: `${id}.${l}.mp3`, durationMs: 1000 }]))]))
  for (const l of locales) for (const id of ids) writeFileSync(join(audioDir, `${id}.${l}.mp3`), mp3())
  const state = { dialogue: Object.fromEntries(ids.map((id) => [id, { speaker: 'Clara', text: 'x' }])), manifest, audioDir }
  mutate(state)
  writeFileSync(dialogueFile, JSON.stringify(state.dialogue)); writeFileSync(manifestFile, JSON.stringify(state.manifest))
  return { dialogueFile, manifestFile, audioDir, locales }
}
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }) })

describe('check-audio', () => {
  it('passes for a complete, consistent set', () => { const result = checkAudio(fixture()); expect(result.problems).toEqual([]); expect(result.checked).toBe(4) })
  it('reports a missing clip', () => { const options = fixture(); rmSync(join(options.audioDir, 'f92-02.es-ES.mp3')); expect(checkAudio(options).problems).toContain('es-ES: missing file f92-02.es-ES.mp3') })
  it('reports a transmission with no manifest entry', () => expect(checkAudio(fixture(({ manifest }) => { delete manifest['en-US']['f92-01'] })).problems).toContain('en-US: no manifest entry for f92-01'))
  it('reports a manifest entry with no dialogue line', () => expect(checkAudio(fixture(({ manifest }) => { manifest['en-US']['f92-99'] = { file: 'f92-99.en-US.mp3', durationMs: 1 } })).problems).toContain('en-US: manifest entry f92-99 has no dialogue line'))
  it('reports a wrongly named or non-positive duration entry', () => {
    const problems = checkAudio(fixture(({ manifest }) => { manifest['es-ES']['f92-01'] = { file: 'f92-01.mp3', durationMs: 0 } })).problems
    expect(problems.some((p) => p.includes('expected "f92-01.es-ES.mp3"'))).toBe(true); expect(problems.some((p) => p.includes('invalid durationMs'))).toBe(true)
  })
  it('reports unreferenced MP3s so legacy clips cannot creep back in', () => {
    const options = fixture(); writeFileSync(join(options.audioDir, 'tx-04-legacy.mp3'), mp3())
    expect(checkAudio(options).problems).toContain('unreferenced audio file public/audio/tx-04-legacy.mp3')
  })
  it('reports empty or non-MP3 files', () => {
    const options = fixture(); writeFileSync(join(options.audioDir, 'f92-01.en-US.mp3'), Buffer.alloc(10)); writeFileSync(join(options.audioDir, 'f92-02.en-US.mp3'), Buffer.alloc(4096, 65))
    const problems = checkAudio(options).problems; expect(problems.some((p) => p.includes('suspiciously small'))).toBe(true); expect(problems.some((p) => p.includes('does not look like an MP3'))).toBe(true)
  })
  it('passes for the real shipped assets: 22 transmissions in both languages and nothing else', () => {
    const result = checkAudio(); expect(result.problems).toEqual([]); expect(result.checked).toBe(44); expect(result.files).toBe(44)
  })
})
