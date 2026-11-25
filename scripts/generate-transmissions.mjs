#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { frecuencia92Chapter, frecuencia92CuesByTransmission, frecuencia92DialogueMetadata, frecuencia92Effects, frecuencia92Narration } from './frecuencia92-source.mjs';

const rootDirectory = resolve(import.meta.dirname, '..');
const defaults = {
  contentDir: join(rootDirectory, 'src/content'),
  manifest: join(rootDirectory, 'src/audio/transmissions.json'),
  outputDir: join(rootDirectory, 'public/audio'),
  source: null,
  voice: 'Mónica',
  rate: '145',
};

function usage() {
  return `Usage: node scripts/generate-transmissions.mjs [options]\n\n`
    + `Reads Frecuencia 92 narration from the immutable source adapter by default.\n`
    + `Use --source for a legacy flat transmission JSON inventory.\n\n`
    + `Options:\n`
    + `  --id <id>              Generate or validate one ID (repeatable).\n`
    + `  --force, --regenerate  Replace existing MP3s.\n`
    + `  --voice <name>         macOS say voice (default: ${defaults.voice}). Clara needs listening review.\n`
    + `  --rate <words-per-min> macOS say rate (default: ${defaults.rate}).\n`
    + `  --output-dir <path>    Directory for MP3 assets.\n`
    + `  --source <path>        Legacy flat dialogue JSON source.\n`
    + `  --manifest <path>      Manifest JSON to update.\n`
    + `  --content-dir <path>   Directory containing legacy chapter-*.json files.\n`
    + `  --check                Validate references, manifest entries, and assets without writing or generating.\n`
    + `  --help                 Show this help.\n`;
}

function parseArgs(argv) {
  const options = { ...defaults, ids: [], force: false, check: false };
  const valueOptions = new Map([
    ['--id', 'ids'], ['--voice', 'voice'], ['--rate', 'rate'], ['--output-dir', 'outputDir'],
    ['--source', 'source'], ['--manifest', 'manifest'], ['--content-dir', 'contentDir'],
  ]);
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help') return { help: true };
    if (argument === '--force' || argument === '--regenerate') { options.force = true; continue; }
    if (argument === '--check') { options.check = true; continue; }
    const option = valueOptions.get(argument);
    if (!option || argv[index + 1] === undefined) throw new Error(`Unknown option or missing value: ${argument}`);
    const value = argv[++index];
    if (option === 'ids') options.ids.push(value);
    else if (option === 'voice' || option === 'rate') options[option] = value;
    else options[option] = resolve(value);
  }
  return options;
}

export { parseArgs };

export function sayArguments({ voice, rate, output, text }) {
  return ['-v', voice, '-r', rate, '-o', output, text];
}

function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch (error) { throw new Error(`Could not read JSON at ${path}: ${error.message}`); }
}

function collectTransmissionIds(value, ids = new Set()) {
  if (Array.isArray(value)) value.forEach((entry) => collectTransmissionIds(entry, ids));
  else if (value && typeof value === 'object') Object.values(value).forEach((entry) => collectTransmissionIds(entry, ids));
  else if (typeof value === 'string' && /^(?:tx|f92)-[a-z0-9-]+$/.test(value)) ids.add(value);
  return ids;
}

function legacyChapterIds(contentDir) {
  const chapters = readdirSync(contentDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^chapter-.*\.json$/.test(entry.name))
    .map((entry) => join(contentDir, entry.name));
  if (chapters.length === 0) throw new Error(`No chapter-*.json files found in ${contentDir}.`);
  return new Set(chapters.flatMap((path) => [...collectTransmissionIds(readJson(path))]));
}

function narrationInventory(options) {
  if (options.source) return { narration: readJson(options.source), metadata: {}, chapterIds: legacyChapterIds(options.contentDir), sourceErrors: [] };
  const chapterIds = collectTransmissionIds(frecuencia92Chapter);
  const sourceErrors = [];
  for (const id of Object.keys(frecuencia92CuesByTransmission)) {
    if (!frecuencia92Narration[id]) sourceErrors.push(`Cue assignment references ${id}, but it has no spoken dialogue text.`);
    for (const cueId of frecuencia92CuesByTransmission[id]) {
      if (!frecuencia92Effects[cueId]) sourceErrors.push(`Cue assignment for ${id} references missing effect ${cueId}.`);
    }
  }
  return { narration: frecuencia92Narration, metadata: frecuencia92DialogueMetadata, chapterIds, sourceErrors };
}

function durationMs(file) {
  const seconds = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file], { encoding: 'utf8' }).trim();
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`ffprobe returned an invalid duration for ${file}.`);
  return Math.round(value * 1000);
}

function validate({ chapterIds, narration, manifest, outputDir, sourceErrors = [] }) {
  const errors = [...sourceErrors];
  for (const id of chapterIds) {
    if (typeof narration[id] !== 'string' || narration[id].trim() === '') {
      errors.push(`Chapter references ${id}, but it has no spoken dialogue text.`);
      continue;
    }
    const entry = manifest[id];
    if (!entry) { errors.push(`Chapter references ${id}, but it has no manifest entry.`); continue; }
    if (typeof entry.file !== 'string' || !entry.file.endsWith('.mp3')) errors.push(`Manifest entry ${id} must name an MP3 file.`);
    else if (!existsSync(join(outputDir, basename(entry.file)))) errors.push(`Missing asset for ${id}: ${join(outputDir, basename(entry.file))}`);
  }
  return errors;
}

function commandExists(command) {
  try { execFileSync('command', ['-v', command], { shell: '/bin/zsh', stdio: 'ignore' }); return true; } catch { return false; }
}

export function installedVoiceNames() {
  const voices = execFileSync('say', ['-v', '?'], { encoding: 'utf8' });
  return voices.split('\n').flatMap((line) => {
    const match = line.match(/^(.+?)\s{2,}[a-z]{2,3}_[A-Z]{2,3}\s+#/u);
    return match ? [match[1].trim()] : [];
  });
}

export function assertVoiceAvailable(voice, voices = installedVoiceNames()) {
  if (!voices.includes(voice)) {
    throw new Error(`Voice ${JSON.stringify(voice)} is not installed. Run say -v '?' to select an installed macOS voice.`);
  }
  return voice;
}

export function run(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) { console.log(usage()); return { exitCode: 0 }; }
  const { narration, metadata, chapterIds, sourceErrors } = narrationInventory(options);
  const manifest = existsSync(options.manifest) ? readJson(options.manifest) : {};
  const selectedIds = options.ids.length ? options.ids : Object.keys(narration);
  for (const id of selectedIds) if (typeof narration[id] !== 'string' || narration[id].trim() === '') throw new Error(`No spoken dialogue text exists for ${id}.`);

  const generated = [], skipped = [];
  if (!options.check) {
    if (!commandExists('say') || !commandExists('ffmpeg') || !commandExists('ffprobe')) throw new Error('Generation requires macOS say, ffmpeg, and ffprobe on PATH. Use --check in CI.');
    assertVoiceAvailable(options.voice);
    for (const id of selectedIds) {
      const file = `${id}.mp3`;
      const output = join(options.outputDir, file);
      if (existsSync(output) && !options.force) { skipped.push(id); manifest[id] = { file, durationMs: durationMs(output) }; continue; }
      const temporaryAiff = join(tmpdir(), `dead-air-${process.pid}-${id}.aiff`);
      try {
        // Narration is deliberately text only. Metadata is retained for future direction, never spoken.
        execFileSync('say', sayArguments({ voice: options.voice, rate: options.rate, output: temporaryAiff, text: narration[id] }), { stdio: 'inherit' });
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', temporaryAiff, '-codec:a', 'libmp3lame', '-b:a', '128k', output], { stdio: 'inherit' });
        manifest[id] = { file, durationMs: durationMs(output) };
        generated.push(id);
      } finally { if (existsSync(temporaryAiff)) rmSync(temporaryAiff); }
    }
    writeFileSync(options.manifest, `${JSON.stringify(manifest, null, 2)}\n`);
  }
  const errors = validate({ chapterIds, narration, manifest, outputDir: options.outputDir, sourceErrors });
  console.log(`Generated: ${generated.length}${generated.length ? ` (${generated.join(', ')})` : ''}`);
  console.log(`Preserved: ${skipped.length}${skipped.length ? ` (${skipped.join(', ')})` : ''}`);
  console.log(`Missing: ${errors.length}`);
  if (errors.length) throw new Error(errors.join('\n'));
  return { exitCode: 0, generated, skipped, metadata };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  try { run(); } catch (error) { console.error(`Audio generation failed: ${error.message}`); process.exitCode = 1; }
}
