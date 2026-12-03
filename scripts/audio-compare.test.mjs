import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

describe('audio comparison harness', () => {
  const source = () => readFileSync('src/audio/offlineAudioCompare.ts', 'utf8');

  it('defines three uncompressed WAV outputs and a shared offline entry point', () => {
    const script = readFileSync('scripts/audio-compare.mjs', 'utf8'); const page = readFileSync('audio-compare.html', 'utf8');
    expect(script).toContain('report.json'); expect(script).toContain('report.txt'); expect(script).toContain("name.endsWith('.wav')");
    expect(page).toContain('renderOfflineComparison(input)'); expect(page).toContain("'/audio/f92-01.en-US.mp3'");
  });

  it('keeps DRY direct and routes RADIO and WET through the shared production DSP graph', () => {
    const harness = source();
    expect(harness).toContain("variant === 'DRY' ? input.length");
    expect(harness).toContain('source.connect(context.destination)');
    expect(harness).toContain('createRadioProcessingGraph(context, source, context.destination, profile)');
    expect(harness).toContain("variant === 'WET'");
  });

  it('isolates static and start/release transient stages and reports explicit attenuation fields', () => {
    const harness = source(); const page = readFileSync('audio-compare.html', 'utf8');
    expect(harness).toContain("connectTransient(context, context.destination, 0, 'start'");
    expect(harness).toContain("connectTransient(context, context.destination, input.duration, 'release'");
    expect(harness).toContain('static: stageReport(difference(staticOnly, transientOnly)');
    expect(harness).toContain('dryVsDry: 0');
    expect(page).toContain('stages: result.stages'); expect(page).toContain('OFFLINE_COMPARISON_PROFILES');
  });

  // The report is disposable, git-ignored output of `npm run audio:compare`, so only check it when one has been generated.
  it.skipIf(!existsSync('audio-compare/report.json'))('records default production stages and transient-only WET/RADIO separation', () => {
    const report = JSON.parse(readFileSync('audio-compare/report.json', 'utf8'));
    expect(report.attenuationDb).toMatchObject({ dryVsDry: 0 });
    expect(report.stages).toMatchObject({ static: { enabled: false, rms: 0 }, transients: { enabled: true } });
    expect(report.difference.wetVsRadio).toBeGreaterThan(0);
    expect(report.productionDefaults).toEqual({ staticEnabled: false, distortionEnabled: false, echoEnabled: false });
  });

  it('documents and writes the three offline-only comparison candidates with fades disabled', () => {
    const harness = source(); const page = readFileSync('audio-compare.html', 'utf8');
    for (const name of ['A-SOFT', 'B-WALKIE', 'C-WEAK-SIGNAL']) expect(harness).toContain(`id: '${name}'`);
    for (const file of ['PROFILE-A-SOFT.wav', 'PROFILE-B-WALKIE.wav', 'PROFILE-C-WEAK-SIGNAL.wav']) expect(harness).toContain(file);
    expect(harness).toContain('weakSignalFade: noWeakSignalFade');
    expect(page).toContain('attenuationDbVsDry: comparison.attenuationDb.wetVsDry');
  });
});

describe('offline C compression experiment', () => {
  it('defines three artifact-free Profile C candidates through the shared graph', () => {
    const harness = readFileSync('src/audio/offlineAudioCompare.ts', 'utf8'); const page = readFileSync('audio-compare.html', 'utf8');
    for (const file of ['C1-BASELINE.wav', 'C2-COMPRESSED.wav', 'C3-LIMITED.wav']) expect(harness).toContain(file);
    expect(harness).toContain('PROFILE_C_COMPRESSION_BASELINE');
    expect(harness).toContain('renderOfflineCompressionComparison');
    expect(harness).toContain("render(input, 'RADIO', candidate.profile)");
    expect(harness).toContain('compressorRatio: 4'); expect(harness).toContain('compressorRatio: 6');
    expect(harness).toContain('staticGain: 0'); expect(harness).toContain('echoMix: 0');
    expect(page).toContain('OFFLINE_COMPRESSION_CANDIDATES'); expect(page).toContain('compressionResults');
  });

  it('reports compressor timing, estimated gain reduction, and output safety metrics', () => {
    const harness = readFileSync('src/audio/offlineAudioCompare.ts', 'utf8'); const script = readFileSync('scripts/audio-compare.mjs', 'utf8');
    expect(harness).toContain("method: 'estimated-static-soft-knee'");
    expect(harness).toContain('attackSeconds'); expect(harness).toContain('releaseSeconds');
    expect(script).toContain('gain reduction ${g.method}'); expect(script).toContain('clipped samples');
  });
});
