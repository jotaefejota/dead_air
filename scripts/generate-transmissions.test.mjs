import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { frecuencia92DialogueMetadata, frecuencia92Narration } from './frecuencia92-source.mjs';
import { assertVoiceAvailable, parseArgs, sayArguments } from './generate-transmissions.mjs';

const script = join(process.cwd(), 'scripts/generate-transmissions.mjs');
const temporaryDirectories = [];
function fixture({ manifest = true, asset = true, dialogue = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'dead-air-audio-test-'));
  temporaryDirectories.push(root);
  const content = join(root, 'content');
  const output = join(root, 'audio');
  mkdirSync(content); mkdirSync(output);
  writeFileSync(join(content, 'chapter-01.json'), JSON.stringify({ nodes: { opening: { transmissions: ['tx-one'] } } }));
  const source = join(root, 'transmissions.json');
  const manifestPath = join(root, 'manifest.json');
  writeFileSync(source, JSON.stringify(dialogue ? { 'tx-one': 'Testing one.' } : {}));
  writeFileSync(manifestPath, JSON.stringify(manifest ? { 'tx-one': { file: 'tx-one.mp3', durationMs: 100 } } : {}));
  if (asset) writeFileSync(join(output, 'tx-one.mp3'), 'fixture');
  return { content, manifestPath, output, source };
}
function check(paths) {
  return execFileSync(process.execPath, [script, '--check', '--content-dir', paths.content, '--manifest', paths.manifestPath, '--output-dir', paths.output, '--source', paths.source], { encoding: 'utf8', stdio: 'pipe' });
}
afterEach(() => temporaryDirectories.splice(0).forEach((path) => rmSync(path, { recursive: true, force: true })));

describe('Frecuencia 92 narration adapter', () => {
  it('exposes only source dialogue text for speech while retaining direction metadata', () => {
    expect(frecuencia92Narration['f92-01']).toBe('¿Hugo? ¿Me recibes? Estoy dentro de la casa. Tengo una escalera y un pasillo oscuro. Tú viste el plano. ¿Por dónde era la biblioteca? ¿Escalera o pasillo? Cambio.');
    expect(frecuencia92Narration['f92-01']).not.toContain(frecuencia92DialogueMetadata['f92-01'].delivery);
    expect(frecuencia92DialogueMetadata['f92-01']).toEqual({ speaker: 'Clara', delivery: 'bajito, urgente' });
    const args = sayArguments({ voice: 'Monica', rate: '145', output: '/tmp/f92-01.aiff', text: frecuencia92Narration['f92-01'] });
    expect(args.at(-1)).toBe(frecuencia92Narration['f92-01']);
    expect(args.at(-1)).not.toContain('Clara');
    expect(args.at(-1)).not.toContain('bajito, urgente');
  });
});

describe('generator CLI', () => {
  it('defaults to the installed macOS Mónica voice and preserves literal voice/rate values', () => {
    expect(parseArgs([])).toMatchObject({ voice: 'Mónica', rate: '145' });
    expect(parseArgs(['--voice', 'Mónica', '--rate', '172'])).toMatchObject({ voice: 'Mónica', rate: '172' });
  });
  it('requires an exact installed voice identifier, including accents', () => {
    const installedVoices = ['Mónica', 'Paulina'];
    expect(assertVoiceAvailable('Mónica', installedVoices)).toBe('Mónica');
    expect(() => assertVoiceAvailable('Monica', installedVoices)).toThrow('Voice "Monica" is not installed');
  });
  it('rejects an unknown voice before generation', () => {
    expect(() => assertVoiceAvailable('Unknown Voice', ['Mónica'])).toThrow(/Run say -v '\?' to select an installed macOS voice/);
  });
  it('keeps incremental ID selection and requires an explicit force flag', () => {
    expect(parseArgs(['--id', 'f92-01', '--id', 'f92-02'])).toMatchObject({ ids: ['f92-01', 'f92-02'], force: false });
    expect(parseArgs(['--id', 'f92-01', '--force'])).toMatchObject({ ids: ['f92-01'], force: true });
  });
});

describe('generate-transmissions --check', () => {
  it('accepts legacy chapter references with a manifest entry and asset', () => {
    expect(check(fixture())).toContain('Missing: 0');
  });
  it('rejects a chapter reference without dialogue text', () => {
    expect(() => check(fixture({ dialogue: false }))).toThrow(/no spoken dialogue text/);
  });
  it('rejects a chapter reference without a manifest entry', () => {
    expect(() => check(fixture({ manifest: false }))).toThrow(/no manifest entry/);
  });
  it('rejects a manifest entry whose MP3 is absent', () => {
    expect(() => check(fixture({ asset: false }))).toThrow(/Missing asset/);
  });
  it('checks the adapter-derived f92 graph without writing its manifest or output directory', () => {
    const paths = fixture();
    const manifestBefore = readFileSync(paths.manifestPath, 'utf8');
    const outputMtimeBefore = statSync(paths.output).mtimeMs;
    expect(() => execFileSync(process.execPath, [script, '--check', '--manifest', paths.manifestPath, '--output-dir', paths.output], { encoding: 'utf8', stdio: 'pipe' })).toThrow(/f92-01/);
    expect(readFileSync(paths.manifestPath, 'utf8')).toBe(manifestBefore);
    expect(statSync(paths.output).mtimeMs).toBe(outputMtimeBefore);
  });
});
