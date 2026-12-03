#!/usr/bin/env node
/**
 * Audio integrity check for the clips the app actually loads.
 *
 * It needs no credentials, network, say or ffmpeg, so it is safe in CI. It verifies that, for every
 * transmission in the approved dialogue source and every supported locale:
 *   - the runtime manifest (src/audio/f92-locales.json) has an entry,
 *   - the entry points at `<id>.<locale>.mp3` and that file exists, is non-trivial and starts like an MP3,
 *   - its duration is a positive number,
 * and that the manifest and public/audio contain nothing else (no orphaned entries or stray clips).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = resolve(import.meta.dirname, '..')
export const DEFAULTS = {
  dialogueFile: resolve(ROOT, 'narrative/01 Frecuencia92/frecuencia-92-dialogos.json'),
  manifestFile: resolve(ROOT, 'src/audio/f92-locales.json'),
  audioDir: resolve(ROOT, 'public/audio'),
  locales: ['en-US', 'es-ES'],
}
const MIN_BYTES = 1024

/** True for an ID3v2 tag or an MPEG audio frame sync, which is how every clip we ship begins. */
function looksLikeMp3(buffer) {
  if (buffer.length < 3) return false
  if (buffer.toString('latin1', 0, 3) === 'ID3') return true
  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0
}

export function checkAudio(options = {}) {
  const { dialogueFile, manifestFile, audioDir, locales } = { ...DEFAULTS, ...options }
  const problems = []
  const dialogue = JSON.parse(readFileSync(dialogueFile, 'utf8'))
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
  const ids = Object.keys(dialogue)
  const expectedFiles = new Set()
  let checked = 0

  for (const locale of locales) {
    const entries = manifest[locale]
    if (!entries) { problems.push(`manifest has no "${locale}" section`); continue }
    for (const id of ids) {
      const entry = entries[id]
      if (!entry) { problems.push(`${locale}: no manifest entry for ${id}`); continue }
      const expected = `${id}.${locale}.mp3`
      if (entry.file !== expected) problems.push(`${locale}: ${id} points at "${entry.file}", expected "${expected}"`)
      if (!(Number.isFinite(entry.durationMs) && entry.durationMs > 0)) problems.push(`${locale}: ${id} has invalid durationMs ${entry.durationMs}`)
      const path = resolve(audioDir, entry.file ?? expected)
      expectedFiles.add(entry.file ?? expected)
      if (!existsSync(path)) { problems.push(`${locale}: missing file ${entry.file ?? expected}`); continue }
      if (statSync(path).size < MIN_BYTES) problems.push(`${locale}: ${entry.file} is suspiciously small`)
      else if (!looksLikeMp3(readFileSync(path).subarray(0, 4))) problems.push(`${locale}: ${entry.file} does not look like an MP3`)
      checked += 1
    }
    for (const id of Object.keys(entries)) if (!ids.includes(id)) problems.push(`${locale}: manifest entry ${id} has no dialogue line`)
  }
  for (const locale of Object.keys(manifest)) if (!locales.includes(locale)) problems.push(`manifest has unexpected locale "${locale}"`)

  const present = existsSync(audioDir) ? readdirSync(audioDir).filter((name) => name.toLowerCase().endsWith('.mp3')) : []
  for (const name of present) if (!expectedFiles.has(name)) problems.push(`unreferenced audio file public/audio/${name}`)

  return { problems, checked, ids: ids.length, locales: locales.length, files: present.length }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = checkAudio()
  console.log(`Checked ${result.checked} clips (${result.ids} transmissions × ${result.locales} locales); ${result.files} MP3 files in public/audio.`)
  if (result.problems.length === 0) console.log('Audio integrity: OK')
  else { console.error(`Audio integrity: ${result.problems.length} problem(s)`); for (const problem of result.problems) console.error(`  - ${problem}`); process.exitCode = 1 }
}
