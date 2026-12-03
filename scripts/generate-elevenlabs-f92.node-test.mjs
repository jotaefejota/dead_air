import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { parseArgs, resolveFilterPreset, run } from './generate-elevenlabs-f92.mjs'

const csv = `id,locale,speaker,placement,text,authored_tags,direction,filename\nf92-01,es-ES,Clara,prompt,¿Hugo? ¿Me recibes?,bajito,quiet,public/audio/f92-01.es-ES.mp3\nf92-01,en-US,Clara,prompt,Hugo? Can you hear me?,Authored: quiet.,close,public/audio/f92-01.en-US.mp3\nf92-02,en-US,Clara,default,I'm here.,Authored: brief.,brief,public/audio/f92-02.en-US.mp3\n`
async function fixture() { const root = await mkdtemp(join(tmpdir(), 'eleven-f92-')); const csvPath = join(root, 'production.csv'); await mkdir(join(root, 'public/audio'), { recursive: true }); await writeFile(csvPath, csv); return { root, csvPath, envPath: join(root, '.env') } }
function response(body, options = {}) { return new Response(body, { status: options.status ?? 200, headers: options.headers }) }
function catalog(name = 'Low Quality Phone') { return { filter_presets: [{ name, filter_preset_id: 'phone-low' }] } }

test('rejects an unknown exact catalog filter', () => assert.throws(() => resolveFilterPreset(catalog('Phone')), /no exact/))
test('rejects ambiguous exact catalog filters', () => assert.throws(() => resolveFilterPreset({ filter_presets: [{ name: 'Low Quality Phone', filter_preset_id: 'a' }, { name: 'Low Quality Phone', filter_preset_id: 'b' }] }), /multiple/))
test('dry run lists accented and English files without credentials or network', async () => {
  const f = await fixture(); const logs = []; let calls = 0
  const result = await run(parseArgs(['--locale', 'batch', '--dry-run']), { config: { csvPath: f.csvPath, outputRoot: f.root, envPath: f.envPath }, env: {}, fetch: async () => { calls += 1 }, log: value => logs.push(value) })
  assert.equal(result.rows.length, 3); assert.equal(calls, 0); assert.match(logs.join('\n'), /f92-01\.es-ES\.mp3/); assert.match(logs.join('\n'), /f92-01\.en-US\.mp3/)
})
test('fails safely when credentials are absent', async () => {
  const f = await fixture()
  await assert.rejects(run(parseArgs(['--id', 'f92-01', '--locale', 'en-US']), { config: { csvPath: f.csvPath, outputRoot: f.root, envPath: f.envPath }, env: {}, log() {} }), /Missing ELEVENLABS_API_KEY/)
})
test('does not overwrite an existing asset without force', async () => {
  const f = await fixture(); const output = join(f.root, 'public/audio/f92-01.en-US.mp3'); await writeFile(output, 'existing'); let calls = 0
  await run(parseArgs(['--id', 'f92-01', '--locale', 'en-US']), { config: { csvPath: f.csvPath, outputRoot: f.root, envPath: f.envPath }, env: {}, fetch: async () => { calls += 1 }, log() {} })
  assert.equal(calls, 0); assert.equal(await readFile(output, 'utf8'), 'existing')
})
test('force regenerates only f92-01.en-US using catalog then TTS', async () => {
  const f = await fixture(); const output = join(f.root, 'public/audio/f92-01.en-US.mp3'); await writeFile(output, 'old'); const requests = []
  const fetch = async (url, init = {}) => { requests.push({ url, init }); return url.endsWith('/catalog') ? response(JSON.stringify(catalog()), { headers: { 'content-type': 'application/json' } }) : response(new Uint8Array([1, 2, 3])) }
  const result = await run(parseArgs(['--id', 'f92-01', '--locale', 'en-US', '--force']), { config: { csvPath: f.csvPath, outputRoot: f.root, envPath: f.envPath }, env: { ELEVENLABS_API_KEY: 'test-key', ELEVENLABS_VOICE_ID: 'voice-id' }, fetch, log() {} })
  assert.equal(result.filterPresetId, 'phone-low'); assert.equal(requests.length, 2); assert.match(requests[1].url, /text-to-speech\/voice-id\?output_format=mp3_44100_128/)
  const body = JSON.parse(requests[1].init.body); assert.equal(body.text, 'Hugo? Can you hear me?'); assert.equal(body.model_id, 'eleven_v4'); assert.deepEqual(body.voice_settings, { stability: 0.47, similarity_boost: 0.75 }); assert.deepEqual(body.audio_effects, { filter_preset_id: 'phone-low', distance: 0 }); assert.equal(await readFile(output).then(x => x.length), 3)
})
