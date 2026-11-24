#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const rootDirectory = resolve(import.meta.dirname, '..');
const defaults = {
  contentDir: join(rootDirectory, 'src/content'),
  manifest: join(rootDirectory, 'src/audio/transmissions.json'),
  outputDir: join(rootDirectory, 'public/audio'),
  source: join(rootDirectory, 'src/content/transmissions.json'),
  voice: 'Moira',
  rate: '145',
};

function usage() {
  return `Usage: node scripts/generate-transmissions.mjs [options]\n\n`
    + `Reads stable transmission IDs and spoken text from src/content/transmissions.json.\n\n`
    + `Options:\n`
    + `  --id <id>              Generate or validate one ID (repeatable).\n`
    + `  --force, --regenerate  Replace existing MP3s.\n`
    + `  --voice <name>         macOS say voice (default: ${defaults.voice}).\n`
    + `  --rate <words-per-min> macOS say rate (default: ${defaults.rate}).\n`
    + `  --output-dir <path>    Directory for MP3 assets.\n`
    + `  --source <path>        Source dialogue JSON.\n`
    + `  --manifest <path>      Manifest JSON to update.\n`
    + `  --content-dir <path>   Directory containing chapter-*.json files.\n`
    + `  --check                Validate references, manifest entries, and assets without generating.\n`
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
    if (option === 'ids') options.ids.push(value); else options[option] = resolve(value);
  }
  return options;
}

function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch (error) { throw new Error(`Could not read JSON at ${path}: ${error.message}`); }
}

function collectTransmissionIds(value, ids = new Set()) {
  if (Array.isArray(value)) value.forEach((entry) => collectTransmissionIds(entry, ids));
  else if (value && typeof value === 'object') Object.values(value).forEach((entry) => collectTransmissionIds(entry, ids));
  else if (typeof value === 'string' && /^tx-[a-z0-9-]+$/.test(value)) ids.add(value);
  return ids;
}

function chapterTransmissionIds(contentDir) {
  const chapters = execFileSync('find', [contentDir, '-maxdepth', '1', '-name', 'chapter-*.json', '-type', 'f'], { encoding: 'utf8' })
    .trim().split('\n').filter(Boolean);
  if (chapters.length === 0) throw new Error(`No chapter-*.json files found in ${contentDir}.`);
  return new Set(chapters.flatMap((path) => [...collectTransmissionIds(readJson(path))]));
}

function durationMs(file) {
  const seconds = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file], { encoding: 'utf8' }).trim();
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`ffprobe returned an invalid duration for ${file}.`);
  return Math.round(value * 1000);
}

function validate({ chapterIds, manifest, outputDir }) {
  const errors = [];
  for (const id of chapterIds) {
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

export function run(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  if (options.help) { console.log(usage()); return { exitCode: 0 }; }
  const source = readJson(options.source);
  const manifest = existsSync(options.manifest) ? readJson(options.manifest) : {};
  const sourceIds = Object.keys(source);
  const selectedIds = options.ids.length ? options.ids : sourceIds;
  for (const id of selectedIds) if (typeof source[id] !== 'string' || source[id].trim() === '') throw new Error(`No spoken dialogue text exists for ${id}.`);
  mkdirSync(options.outputDir, { recursive: true });
  const generated = [], skipped = [];
  if (!options.check) {
    if (!commandExists('say') || !commandExists('ffmpeg') || !commandExists('ffprobe')) throw new Error('Generation requires macOS say, ffmpeg, and ffprobe on PATH. Use --check in CI.');
    for (const id of selectedIds) {
      const file = `${id}.mp3`;
      const output = join(options.outputDir, file);
      if (existsSync(output) && !options.force) { skipped.push(id); manifest[id] = { file, durationMs: durationMs(output) }; continue; }
      const temporaryAiff = join(tmpdir(), `dead-air-${process.pid}-${id}.aiff`);
      try {
        execFileSync('say', ['-v', options.voice, '-r', options.rate, '-o', temporaryAiff, source[id]], { stdio: 'inherit' });
        execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', temporaryAiff, '-codec:a', 'libmp3lame', '-b:a', '128k', output], { stdio: 'inherit' });
        manifest[id] = { file, durationMs: durationMs(output) };
        generated.push(id);
      } finally { if (existsSync(temporaryAiff)) rmSync(temporaryAiff); }
    }
    writeFileSync(options.manifest, `${JSON.stringify(manifest, null, 2)}\n`);
  }
  const errors = validate({ chapterIds: chapterTransmissionIds(options.contentDir), manifest, outputDir: options.outputDir });
  console.log(`Generated: ${generated.length}${generated.length ? ` (${generated.join(', ')})` : ''}`);
  console.log(`Preserved: ${skipped.length}${skipped.length ? ` (${skipped.join(', ')})` : ''}`);
  console.log(`Missing: ${errors.length}`);
  if (errors.length) throw new Error(errors.join('\n'));
  return { exitCode: 0, generated, skipped };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  try { run(); } catch (error) { console.error(`Audio generation failed: ${error.message}`); process.exitCode = 1; }
}
