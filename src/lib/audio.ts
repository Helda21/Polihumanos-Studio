export interface AudioInspection {
  duration?: number;
  sampleRate?: number;
  waveform: number[];
  peak: number;
  silent: boolean;
}

export function waveformFromSamples(samples: ArrayLike<number>, buckets = 96): number[] {
  if (!samples.length || buckets < 1) return [];
  const result: number[] = [];
  const bucketSize = Math.max(1, Math.ceil(samples.length / buckets));
  for (let bucket = 0; bucket < buckets; bucket += 1) {
    const start = bucket * bucketSize;
    const end = Math.min(samples.length, start + bucketSize);
    if (start >= end) break;
    let peak = 0;
    for (let index = start; index < end; index += 1) peak = Math.max(peak, Math.abs(Number(samples[index]) || 0));
    result.push(Number(Math.min(1, peak).toFixed(4)));
  }
  return result;
}

export function waveformPeak(waveform: ArrayLike<number>): number {
  let peak = 0;
  for (let index = 0; index < waveform.length; index += 1) peak = Math.max(peak, Number(waveform[index]) || 0);
  return peak;
}

export function isSilentWaveform(waveform: ArrayLike<number>, threshold = .001): boolean {
  return waveformPeak(waveform) <= threshold;
}

export async function inspectAudioBlob(blob: Blob, buckets = 96): Promise<AudioInspection> {
  try {
    const AudioContextCtor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return { waveform: [], peak: 0, silent: false };
    const context = new AudioContextCtor();
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, channel) => buffer.getChannelData(channel));
    const waveform = channels.length ? waveformFromSamples(channels[0], buckets) : [];
    for (const channel of channels.slice(1)) {
      const next = waveformFromSamples(channel, buckets);
      next.forEach((value, index) => { waveform[index] = Math.max(waveform[index] ?? 0, value); });
    }
    const peak = waveformPeak(waveform);
    await context.close();
    return { duration: buffer.duration, sampleRate: buffer.sampleRate, waveform, peak, silent: isSilentWaveform(waveform) };
  } catch {
    return { waveform: [], peak: 0, silent: false };
  }
}

export function formatBytes(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes)) return 'tamaño no verificado';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}
