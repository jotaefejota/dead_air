/** Development-only ElevenLabs renderer. It is not imported by application code. */
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// Official docs define distance 0 as close/unchanged and 1 as far. “Near” uses 0 so the
// approved close-miked dialogue stays intelligible; no undocumented discrete preset is assumed.
const DEFAULTS = { csvPath: resolve(ROOT, 'production/f92-bilingual-production.csv'), outputRoot: ROOT, envPath: resolve(ROOT, '.env'), apiBase: 'https://api.elevenlabs.io', distance: 0 }

export function parseArgs(args) {
  const options = { dryRun: false, force: false }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--force') options.force = true
    else if (arg === '--id' || arg === '--locale') {
      if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error(`${arg} requires a value.`)
      options[arg.slice(2)] = args[++index]
    } else if (arg === '--help' || arg === '-h') options.help = true
    else throw new Error(`Unknown option: ${arg}`)
  }
  return options
}

export function usage() { return 'Usage: node scripts/generate-elevenlabs-f92.mjs --id f92-01 --locale en-US [--dry-run] [--force]\n       node scripts/generate-elevenlabs-f92.mjs --locale batch [--dry-run] [--force]' }

export function parseCsv(source) {
  const rows = []; let row = []; let field = ''; let quoted = false
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (quoted) { if (char === '"' && source[index + 1] === '"') { field += char; index += 1 } else if (char === '"') quoted = false; else field += char; continue }
    if (char === '"') quoted = true
    else if (char === ',') { row.push(field); field = '' }
    else if (char === '\n') { row.push(field.replace(/\r$/, '')); if (row.some(Boolean)) rows.push(row); row = []; field = '' }
    else field += char
  }
  if (field || row.length) { row.push(field.replace(/\r$/, '')); rows.push(row) }
  const [headers, ...records] = rows
  return records.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])))
}

export function parseDotenv(source) {
  const env = {}
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim(); if (!line || line.startsWith('#')) continue
    const match = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/); if (!match) continue
    let value = match[2].trim(); if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1)
    env[match[1]] = value
  }
  return env
}

async function exists(path, fs) { try { await fs.stat(path); return true } catch (error) { if (error?.code === 'ENOENT') return false; throw error } }
async function readLocalEnv(path, fs) { try { return parseDotenv(await fs.readFile(path, 'utf8')) } catch (error) { if (error?.code === 'ENOENT') return {}; throw error } }
export function resolveFilterPreset(catalog) {
  const matches = (catalog.filter_presets ?? []).filter(item => item.name === 'Low Quality Phone')
  if (matches.length === 0) throw new Error("ElevenLabs catalog has no exact 'Low Quality Phone' filter preset.")
  if (matches.length !== 1) throw new Error("ElevenLabs catalog has multiple exact 'Low Quality Phone' filter presets.")
  return matches[0].filter_preset_id
}
export function estimateCredits(rows) { return rows.reduce((total, row) => total + [...row.text].length, 0) }

export async function run(options, dependencies = {}) {
  const fs = dependencies.fs ?? { readFile, writeFile, mkdir, rename, stat, unlink }
  const fetchImpl = dependencies.fetch ?? fetch; const log = dependencies.log ?? console.log; const errorLog = dependencies.errorLog ?? console.error
  const config = { ...DEFAULTS, ...dependencies.config }
  if (options.help) { log(usage()); return { code: 0, rows: [] } }
  if (!options.locale || (!options.id && options.locale !== 'batch')) throw new Error(`Select --id with --locale, or use --locale batch.\n${usage()}`)
  if (options.locale !== 'batch' && !['es-ES', 'en-US'].includes(options.locale)) throw new Error('Locale must be es-ES, en-US, or batch.')
  const rows = parseCsv(await fs.readFile(config.csvPath, 'utf8'))
  let selected = rows.filter(row => (options.locale === 'batch' || row.locale === options.locale) && (!options.id || row.id === options.id))
  if (!selected.length) throw new Error('No production rows match the requested id and locale.')
  if (options.locale === 'batch' && options.id) selected = selected.filter(row => row.id === options.id)
  const planned = selected.map(row => ({ ...row, outputPath: resolve(config.outputRoot, row.filename) }))
  const pending = []
  for (const row of planned) { if (!options.force && await exists(row.outputPath, fs)) log(`Skip existing ${row.filename}`); else pending.push(row) }
  log(`Selected ${planned.length}; ${pending.length} pending; ${estimateCredits(pending)} estimated credits (one credit per Unicode character, an estimate only; ElevenLabs billing is authoritative).`)
  if (options.dryRun) { for (const row of pending) log(`Dry run ${row.filename}: ${[...row.text].length} chars`); return { code: 0, rows: pending, dryRun: true } }
  if (!pending.length) return { code: 0, rows: pending }
  const localEnv = await readLocalEnv(config.envPath, fs); const suppliedEnv = dependencies.env ?? process.env; const apiKey = suppliedEnv.ELEVENLABS_API_KEY ?? localEnv.ELEVENLABS_API_KEY; const voiceId = suppliedEnv.ELEVENLABS_VOICE_ID ?? localEnv.ELEVENLABS_VOICE_ID
  if (!apiKey || !voiceId) throw new Error('Missing ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID. Set both in the environment or ignored .env file.')
  const headers = { 'xi-api-key': apiKey }
  const catalogResponse = await fetchImpl(`${config.apiBase}/v1/audio-effects/catalog`, { headers })
  if (!catalogResponse.ok) throw new Error(`Catalog request failed (${catalogResponse.status}).`)
  const filterPresetId = resolveFilterPreset(await catalogResponse.json()); log("Resolved exact catalog filter 'Low Quality Phone'.")
  for (const [index, row] of pending.entries()) {
    const body = { text: row.text, model_id: 'eleven_v4', voice_settings: { stability: 0.47, similarity_boost: 0.75 }, audio_effects: { filter_preset_id: filterPresetId, distance: config.distance } }
    const response = await fetchImpl(`${config.apiBase}/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body) })
    if (!response.ok) throw new Error(`TTS failed for ${row.id}/${row.locale} (${response.status}).`)
    const bytes = new Uint8Array(await response.arrayBuffer()); if (!bytes.length) throw new Error(`TTS returned an empty audio response for ${row.id}/${row.locale}.`)
    await fs.mkdir(dirname(row.outputPath), { recursive: true }); const temporaryPath = `${row.outputPath}.tmp`; await fs.writeFile(temporaryPath, bytes); await fs.rename(temporaryPath, row.outputPath)
    log(`Generated ${index + 1}/${pending.length}: ${row.filename}`)
  }
  return { code: 0, rows: pending, filterPresetId }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(parseArgs(process.argv.slice(2))).catch(error => { console.error(`Error: ${error.message}`); process.exitCode = 1 })
}
