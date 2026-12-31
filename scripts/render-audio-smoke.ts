import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { demoProject } from '../src/data/demoProject';

const sourcePath = path.resolve(process.argv[2] ?? path.join(process.env.LOCALAPPDATA ?? '', 'PolihumanosStudio', 'audio-cache', 'poli-service-voice-em-alex-20261118.wav'));
const outputPath = path.resolve(process.argv[3] ?? 'output/polihumanos-audio-smoke.mp4');
if (!readFileSync(sourcePath)) throw new Error(`No existe el WAV: ${sourcePath}`);

const audioBytes = readFileSync(sourcePath);
const audioSource = `data:audio/wav;base64,${audioBytes.toString('base64')}`;
const project = structuredClone(demoProject);
const assetId = 'audio-smoke-poli';
const trackId = 'audio-smoke-track';
const sampleRate = 24000;
const duration = 4.53;
project.exportConfig.includeAudio = true;
project.audioAssets = [{ id: assetId, name: 'Poli smoke voice', kind: 'voice', mimeType: 'audio/wav', dataUrl: audioSource, duration, sampleRate, peak: .4057, silent: false, sizeBytes: audioBytes.length, createdAt: new Date().toISOString(), source: 'generated', provider: 'local-kokoro', voiceProfileId: 'voice-poli-local', characterId: 'poli', text: 'Hola, soy Poli. Esta voz se genera completamente en tu computador.' }];
project.audioTracks = [{ id: trackId, name: 'Poli real · em_alex', type: 'voice', assetId, source: audioSource, sourceKind: 'generated', volume: 1, start: 0, end: duration, speed: 1, fadeIn: .05, fadeOut: .1, characterId: 'poli' }];

mkdirSync(path.dirname(outputPath), { recursive: true });
const snapshotPath = path.resolve('output/.audio-smoke-project.json');
writeFileSync(snapshotPath, JSON.stringify({ project, showSubtitles: true }), 'utf8');
const remotionBin = path.join(process.cwd(), 'node_modules', '.bin', process.platform === 'win32' ? 'remotion.cmd' : 'remotion');
const result = spawnSync(remotionBin, ['render', 'src/video/Root.tsx', 'PolihumanosComposition', outputPath, `--props=${snapshotPath}`, '--frames', '0-179'], { stdio: 'inherit', shell: process.platform === 'win32' });
process.exit(result.status ?? 1);
