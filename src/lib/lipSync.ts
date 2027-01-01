import type { AudioAsset, AudioTrack, TimelineElement } from '../types/project';

export function amplitudeAtTime(track: AudioTrack, waveform: number[] | undefined, time: number): number {
  if (track.muted || track.type !== 'voice' || !waveform?.length || time < track.start || time > track.end) return 0;
  const ratio = Math.max(0, Math.min(1, (time - track.start) / Math.max(.001, track.end - track.start)));
  return waveform[Math.min(waveform.length - 1, Math.floor(ratio * waveform.length))] ?? 0;
}

export function smoothAmplitudeAtTime(track: AudioTrack, waveform: number[] | undefined, time: number, radius = 2): number {
  if (track.muted || track.type !== 'voice' || !waveform?.length || time < track.start || time > track.end) return 0;
  const center = Math.max(0, Math.min(waveform.length - 1, Math.floor(((time - track.start) / Math.max(.001, track.end - track.start)) * waveform.length)));
  const values = Array.from({ length: radius * 2 + 1 }, (_, index) => waveform[Math.max(0, Math.min(waveform.length - 1, center + index - radius))] ?? 0);
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function characterAmplitude(element: TimelineElement, tracks: AudioTrack[], assets: AudioAsset[], time: number, sensitivity = 1): number {
  const matching = tracks.filter((track) => {
    if (track.type !== 'voice') return false;
    const asset = track.assetId ? assets.find((item) => item.id === track.assetId) : undefined;
    const matchesInstance = Boolean(track.instanceId && (track.instanceId === element.instanceId || track.instanceId === element.id));
    const matchesCharacter = Boolean((track.characterId && track.characterId === element.assetId) || (asset?.characterId && asset.characterId === element.assetId));
    return matchesInstance || matchesCharacter;
  });
  const value = matching.reduce((peak, track) => {
    const asset = track.assetId ? assets.find((item) => item.id === track.assetId) : undefined;
    return Math.max(peak, smoothAmplitudeAtTime(track, track.waveform ?? asset?.waveform, time));
  }, 0);
  return Math.max(0, Math.min(1, value * sensitivity));
}

export function lipSyncMouthState(amplitude: number): 'closed' | 'slightly-open' | 'open' {
  if (amplitude < .04) return 'closed';
  if (amplitude < .28) return 'slightly-open';
  return 'open';
}

export interface LipSyncBehavior {
  speaking: boolean;
  blink: boolean;
  headTilt: number;
  gesture: number;
}

export function lipSyncBehavior(amplitude: number, time: number, seed = 0): LipSyncBehavior {
  const speaking = amplitude >= .04;
  const blink = Math.sin(time * 2.75 + seed) > .965 && amplitude < .82;
  const headTilt = speaking ? Math.sin(time * 2.1 + seed) * Math.min(.9, amplitude) * 2.2 : 0;
  const gesture = speaking ? Math.sin(time * 3.2 + seed) * Math.min(1, amplitude) * 4 : 0;
  return { speaking, blink, headTilt, gesture };
}
