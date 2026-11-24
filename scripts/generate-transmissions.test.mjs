import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const script = join(process.cwd(), 'scripts/generate-transmissions.mjs');
const temporaryDirectories = [];
function fixture({ manifest = true, asset = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'dead-air-audio-test-'));
  temporaryDirectories.push(root);
  const content = join(root, 'content');
  const output = join(root, 'audio');
  mkdirSync(content); mkdirSync(output);
  writeFileSync(join(content, 'chapter-01.json'), JSON.stringify({ nodes: { opening: { transmissions: ['tx-one'] } } }));
  const source = join(root, 'transmissions.json');
  const manifestPath = join(root, 'manifest.json');
  writeFileSync(source, JSON.stringify({ 'tx-one': 'Testing one.' }));
  writeFileSync(manifestPath, JSON.stringify(manifest ? { 'tx-one': { file: 'tx-one.mp3', durationMs: 100 } } : {}));
  if (asset) writeFileSync(join(output, 'tx-one.mp3'), 'fixture');
  return { content, manifestPath, output, source };
}
function check(paths) {
  return execFileSync(process.execPath, [script, '--check', '--content-dir', paths.content, '--manifest', paths.manifestPath, '--output-dir', paths.output, '--source', paths.source], { encoding: 'utf8', stdio: 'pipe' });
}
afterEach(() => temporaryDirectories.splice(0).forEach((path) => rmSync(path, { recursive: true, force: true })));
describe('generate-transmissions --check', () => {
  it('accepts chapter references with a manifest entry and asset', () => {
    expect(check(fixture())).toContain('Missing: 0');
  });
  it('rejects a chapter reference without a manifest entry', () => {
    expect(() => check(fixture({ manifest: false }))).toThrow(/no manifest entry/);
  });
  it('rejects a manifest entry whose MP3 is absent', () => {
    expect(() => check(fixture({ asset: false }))).toThrow(/Missing asset/);
  });
});
