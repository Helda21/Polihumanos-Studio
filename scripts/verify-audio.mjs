import path from 'node:path';
import { analyzeAudioFile, probeMediaFile } from './audio-analysis.mjs';

const file = process.argv[2];
if (!file) {
  console.error('Uso: npm.cmd run verify:audio -- output/audio.wav');
  process.exit(1);
}

const input = path.resolve(file);
try {
  const metadata = probeMediaFile(input);
  const stream = metadata.streams?.find((item) => item.codec_type === 'audio');
  const duration = Number(stream?.duration ?? metadata.format?.duration ?? 0);
  if (!stream || duration <= 0) throw new Error('No hay un stream de audio con duración positiva.');
  const analysis = analyzeAudioFile(input);
  if (!analysis.available || analysis.silent) {
    console.error(JSON.stringify({ ok: false, file: input, message: 'El stream existe, pero las muestras PCM parecen silenciosas.', codec: stream.codec_name, durationSeconds: duration, analysis }, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify({ ok: true, file: input, codec: stream.codec_name, sampleRate: Number(stream.sample_rate ?? analysis.sampleRate ?? 0), channels: Number(stream.channels ?? 0), durationSeconds: duration, sizeBytes: Number(metadata.format?.size ?? 0), analysis }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ ok: false, file: input, message: error instanceof Error ? error.message : String(error) }, null, 2));
  process.exit(1);
}
