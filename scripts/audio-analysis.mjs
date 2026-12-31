import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

export const remotionBinaries = (root = process.cwd()) => {
  const binRoot = path.resolve(root, 'node_modules', '@remotion', 'compositor-win32-x64-msvc');
  return {
    ffmpeg: path.join(binRoot, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'),
    ffprobe: path.join(binRoot, process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe'),
  };
};

const db = (value) => value > 0 ? 20 * Math.log10(value) : null;

export const probeMediaFile = (file, root = process.cwd()) => {
  const { ffprobe } = remotionBinaries(root);
  if (!existsSync(ffprobe)) throw new Error('FFprobe no está disponible en la instalación local de Remotion.');
  const result = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration,size,format_name', '-show_entries', 'stream=codec_type,codec_name,sample_rate,channels,duration,width,height,avg_frame_rate', '-of', 'json', file], { cwd: root, encoding: 'utf8', shell: false });
  if (result.status !== 0) throw new Error(result.stderr || 'FFprobe no pudo leer el archivo.');
  return JSON.parse(result.stdout || '{}');
};

export const analyzeAudioFile = (file, { root = process.cwd(), thresholdDb = -60, sampleRate = 16000 } = {}) => {
  const { ffmpeg } = remotionBinaries(root);
  if (!existsSync(ffmpeg)) throw new Error('FFmpeg no está disponible en la instalación local de Remotion.');
  const probe = probeMediaFile(file, root);
  const stream = probe.streams?.find((item) => item.codec_type === 'audio');
  const duration = Number(stream?.duration ?? probe.format?.duration ?? 0);
  if (!stream || !Number.isFinite(duration) || duration <= 0) return { available: false, hasAudio: false, silent: true, durationSeconds: duration || 0, reason: 'No hay una pista de audio con duración positiva.' };
  const decoded = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', file, '-vn', '-ac', '1', '-ar', String(sampleRate), '-f', 'wav', 'pipe:1'], { cwd: root, encoding: 'buffer', shell: false, maxBuffer: 512 * 1024 * 1024 });
  if (decoded.status !== 0 || !decoded.stdout?.length) return { available: false, hasAudio: true, silent: true, durationSeconds: duration, reason: decoded.stderr?.toString('utf8').slice(-500) || 'FFmpeg no produjo muestras PCM.' };
  if (decoded.stdout.toString('ascii', 0, 4) !== 'RIFF' || decoded.stdout.toString('ascii', 8, 12) !== 'WAVE') return { available: false, hasAudio: true, silent: true, durationSeconds: duration, reason: 'FFmpeg no produjo un WAV PCM válido.' };
  let offset = 12;
  let dataStart = -1;
  let dataLength = 0;
  while (offset + 8 <= decoded.stdout.length) {
    const chunkId = decoded.stdout.toString('ascii', offset, offset + 4);
    const chunkLength = decoded.stdout.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;
    if (chunkId === 'data') { dataStart = chunkStart; dataLength = Math.min(chunkLength, decoded.stdout.length - chunkStart); break; }
    offset = chunkStart + chunkLength + (chunkLength % 2);
  }
  if (dataStart < 0 || dataLength < 2) return { available: false, hasAudio: true, silent: true, durationSeconds: duration, reason: 'El WAV decodificado no contiene muestras.' };
  const bytes = dataLength - (dataLength % 2);
  const threshold = 32768 * 10 ** (thresholdDb / 20);
  let sumSquares = 0;
  let peak = 0;
  let nonSilent = 0;
  let count = 0;
  for (let sampleOffset = 0; sampleOffset < bytes; sampleOffset += 2) {
    const sample = decoded.stdout.readInt16LE(dataStart + sampleOffset);
    const magnitude = Math.abs(sample);
    sumSquares += magnitude * magnitude;
    peak = Math.max(peak, magnitude);
    if (magnitude >= threshold) nonSilent += 1;
    count += 1;
  }
  const rms = count ? Math.sqrt(sumSquares / count) / 32768 : 0;
  const peakValue = peak / 32768;
  const nonSilentRatio = count ? nonSilent / count : 0;
  return {
    available: true,
    hasAudio: true,
    sampleRate,
    sampleCount: count,
    durationSeconds: count / sampleRate,
    rms,
    rmsDb: db(rms),
    peak: peakValue,
    peakDb: db(peakValue),
    nonSilentRatio,
    thresholdDb,
    silent: rms < 0.002 || nonSilentRatio < 0.01,
  };
};
