import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { demoProject } from '../src/data/demoProject';
import { voiceProfileLibrary } from '../src/data/library';
import { serializeSrt, serializeVtt } from '../src/lib/srt';
import type { AudioAsset, AudioTrack, Project } from '../src/types/project';

const serviceUrl = process.env.POLIHUMANOS_LOCAL_AI_URL ?? 'http://127.0.0.1:8765';
const outputDir = path.resolve(process.argv[2] ?? 'output/episode-001-review');
const remotionBin = path.join(process.cwd(), 'node_modules', '.bin', process.platform === 'win32' ? 'remotion.cmd' : 'remotion');

interface Job { id: string; state: string; progress: number; duration?: number; sampleRate?: number; peak?: number; silent?: boolean; sizeBytes?: number; }

const waveformFromSamples = (samples: number[], buckets = 96) => {
  const result: number[] = []; const size = Math.max(1, Math.ceil(samples.length / buckets));
  for (let bucket = 0; bucket < buckets; bucket += 1) { const start = bucket * size; const end = Math.min(samples.length, start + size); if (start >= end) break; result.push(Number(Math.min(1, Math.max(...samples.slice(start, end), 0)).toFixed(4))); }
  return result;
};
const waveformPeak = (waveform: number[]) => waveform.reduce((peak, value) => Math.max(peak, value), 0);

const profileFor = (scene: Project['scenes'][number]) => {
  const character = scene.elements.find((element) => element.kind === 'character')?.assetId;
  return voiceProfileLibrary.find((profile) => profile.characterId === character && profile.provider === 'local-kokoro') ?? voiceProfileLibrary.find((profile) => profile.id === 'voice-narrator-local')!;
};

const postJson = async <T,>(url: string, body: unknown): Promise<T> => {
  const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const payload = await response.json() as T & { detail?: { message?: string } };
  if (!response.ok) throw new Error(payload.detail?.message ?? `Local AI respondió ${response.status}.`);
  return payload;
};

const waitJob = async (id: string): Promise<Job> => {
  for (let attempt = 0; attempt < 240; attempt += 1) {
    const response = await fetch(`${serviceUrl}/jobs/${id}`);
    const job = await response.json() as Job & { message?: string };
    if (job.state === 'completed') return job;
    if (job.state === 'error' || job.state === 'cancelled') throw new Error(job.message ?? `Job ${id} terminó en ${job.state}.`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Job ${id} excedió el tiempo de espera.`);
};

const renderVariant = (propsPath: string, outputPath: string) => {
  const result = spawnSync(remotionBin, ['render', 'src/video/Root.tsx', 'PolihumanosComposition', outputPath, `--props=${propsPath}`], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.status !== 0) throw new Error(`Remotion no pudo renderizar ${outputPath}.`);
};

const inspectWav = (bytes: Buffer) => {
  let offset = 12; let sampleRate = 0; let channels = 1; let bitsPerSample = 16; let dataStart = -1; let dataLength = 0;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString('ascii', offset, offset + 4); const length = bytes.readUInt32LE(offset + 4); const start = offset + 8;
    if (id === 'fmt ' && length >= 16) { channels = bytes.readUInt16LE(start + 2); sampleRate = bytes.readUInt32LE(start + 4); bitsPerSample = bytes.readUInt16LE(start + 14); }
    if (id === 'data') { dataStart = start; dataLength = Math.min(length, bytes.length - start); break; }
    offset = start + length + (length % 2);
  }
  if (dataStart < 0 || !sampleRate || bitsPerSample !== 16) throw new Error('El WAV de Kokoro no tiene PCM16 inspeccionable.');
  const stride = Math.max(1, channels * 2); const samples: number[] = [];
  for (let position = dataStart; position + 2 <= dataStart + dataLength; position += stride) samples.push(Math.abs(bytes.readInt16LE(position)) / 32768);
  const waveform = waveformFromSamples(samples); const peak = waveformPeak(waveform);
  return { duration: samples.length / sampleRate, sampleRate, waveform, peak, silent: peak <= .001 };
};

const healthResponse = await fetch(`${serviceUrl}/health`);
if (!healthResponse.ok) throw new Error('Local AI Engine no está disponible en 127.0.0.1:8765.');
await mkdir(outputDir, { recursive: true });

const project = structuredClone(demoProject);
const assets: AudioAsset[] = [];
const tracks: AudioTrack[] = [];
const generatedByScene: Array<{ duration: number; asset: AudioAsset; track: AudioTrack }> = [];

for (const [index, scene] of project.scenes.entries()) {
  const profile = profileFor(scene);
  const text = scene.narration ?? scene.subtitles[0]?.text ?? `Escena ${scene.number}`;
  const job = await postJson<Job>(`${serviceUrl}/generate`, { text, provider: profile.provider, voice: profile.voiceId, speed: profile.speed, pronunciation: profile.pronunciation });
  const completed = await waitJob(job.id);
  if (completed.silent) throw new Error(`La escena ${scene.number} produjo silencio.`);
  const audioResponse = await fetch(`${serviceUrl}/audio/${completed.id}?format=wav`);
  if (!audioResponse.ok) throw new Error(`No se pudo descargar el WAV de la escena ${scene.number}.`);
  const blob = await audioResponse.blob();
  const bytes = Buffer.from(await blob.arrayBuffer());
  const wavPath = path.join(outputDir, `voice-${String(index + 1).padStart(2, '0')}-${profile.voiceId}.wav`);
  await writeFile(wavPath, bytes);
  const inspection = inspectWav(bytes);
  if (!inspection.duration || inspection.silent) throw new Error(`La inspección detectó audio vacío en la escena ${scene.number}.`);
  const assetId = `episode-001-audio-${index + 1}`;
  const asset: AudioAsset = { id: assetId, name: `Episodio 001 · escena ${scene.number} · ${profile.voiceId}`, kind: 'voice', mimeType: 'audio/wav', dataUrl: `data:audio/wav;base64,${bytes.toString('base64')}`, duration: inspection.duration, sizeBytes: bytes.length, createdAt: new Date().toISOString(), source: 'generated', waveform: inspection.waveform, sampleRate: inspection.sampleRate, peak: inspection.peak, silent: false, provider: profile.provider, jobId: completed.id, voiceId: profile.voiceId, voiceOrigin: 'profile', voiceProfileId: profile.id, characterId: profile.characterId, text };
  const instanceId = scene.elements.find((element) => element.kind === 'character' && element.assetId === profile.characterId)?.instanceId;
  const track: AudioTrack = { id: `episode-001-track-${index + 1}`, name: asset.name, type: 'voice', assetId, source: asset.dataUrl, sourceKind: 'generated', volume: 1, start: 0, end: inspection.duration, speed: 1, fadeIn: .08, fadeOut: .12, waveform: inspection.waveform, characterId: asset.characterId, instanceId };
  assets.push(asset); generatedByScene.push({ duration: inspection.duration, asset, track });
}

let offset = 0;
const scenes = project.scenes.map((scene, index) => {
  const generated = generatedByScene[index];
  const duration = Math.max(scene.duration, generated.duration + .5);
  const localEnd = Math.min(duration - .1, generated.duration + .25);
  tracks.push({ ...generated.track, start: offset + .25, end: offset + .25 + generated.duration });
  offset += duration;
  return { ...scene, duration, subtitles: [{ id: `episode-001-sub-${index + 1}`, start: .25, end: localEnd, text: scene.narration ?? '' }] };
});
const absoluteCues = scenes.map((scene, index) => { const start = scenes.slice(0, index).reduce((sum, item) => sum + item.duration, 0); return scene.subtitles.map((cue) => ({ ...cue, start: cue.start + start, end: cue.end + start })); }).flat();
const prepared: Project = { ...project, scenes, duration: offset, subtitles: absoluteCues, audioAssets: assets, audioTracks: tracks, exportConfig: { ...project.exportConfig, includeAudio: true }, production: { status: 'review', platform: 'Revisión local', socialDescription: 'Episodio constitucional 001 con narración Kokoro local.', sources: ['Artículo 23 · Función Pública · consulta registrada en src/data/constitution.ts'] } };
const noVoices: Project = { ...prepared, audioAssets: [], audioTracks: [], exportConfig: { ...prepared.exportConfig, includeAudio: false } };

await writeFile(path.join(outputDir, 'episode-001-project.json'), JSON.stringify(prepared, null, 2), 'utf8');
await writeFile(path.join(outputDir, 'episode-001-no-voices.json'), JSON.stringify(noVoices, null, 2), 'utf8');
await writeFile(path.join(outputDir, 'episode-001.srt'), serializeSrt(absoluteCues), 'utf8');
await writeFile(path.join(outputDir, 'episode-001.vtt'), serializeVtt(absoluteCues), 'utf8');
await writeFile(path.join(outputDir, 'episode-001.txt'), scenes.map((scene) => `ESCENA ${scene.number}: ${scene.title}\n${scene.narration ?? ''}`).join('\n\n'), 'utf8');

const fullProps = path.join(outputDir, 'full-props.json');
const cleanProps = path.join(outputDir, 'clean-props.json');
const noVoicesProps = path.join(outputDir, 'no-voices-props.json');
await writeFile(fullProps, JSON.stringify({ project: prepared, showSubtitles: true }), 'utf8');
await writeFile(cleanProps, JSON.stringify({ project: prepared, showSubtitles: false }), 'utf8');
await writeFile(noVoicesProps, JSON.stringify({ project: noVoices, showSubtitles: false }), 'utf8');
renderVariant(fullProps, path.join(outputDir, 'episode-001-full.mp4'));
renderVariant(cleanProps, path.join(outputDir, 'episode-001-clean.mp4'));
renderVariant(noVoicesProps, path.join(outputDir, 'episode-001-no-voices.mp4'));

const review = { project: 'El derecho de petición', episode: prepared.episode, durationSeconds: prepared.duration, scenes: prepared.scenes.length, generatedVoices: assets.length, assets: assets.map((asset) => ({ name: asset.name, voice: asset.voiceId, duration: asset.duration, sampleRate: asset.sampleRate, sizeBytes: asset.sizeBytes, peak: asset.peak, silent: asset.silent })), variants: ['episode-001-full.mp4', 'episode-001-clean.mp4', 'episode-001-no-voices.mp4'], status: 'ready-for-human-review', note: 'No se publica ni se incorpora multimedia pesada al repositorio.' };
await writeFile(path.join(outputDir, 'review.json'), JSON.stringify(review, null, 2), 'utf8');
console.log(JSON.stringify({ outputDir, durationSeconds: prepared.duration, generatedVoices: assets.length, variants: review.variants }, null, 2));
