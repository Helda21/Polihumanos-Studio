import type { AudioTrack } from '../types/project';

/** Returns the deterministic envelope applied to a track at its local time. */
export function audioFadeGainAt(track: AudioTrack, localTime: number): number {
  const duration = Math.max(.001, track.end - track.start);
  const elapsed = Math.max(0, localTime);
  const fadeIn = track.fadeIn ? Math.min(1, elapsed / track.fadeIn) : 1;
  const fadeOut = track.fadeOut ? Math.min(1, Math.max(0, (duration - elapsed) / track.fadeOut)) : 1;
  return Math.max(0, Math.min(1, fadeIn * fadeOut));
}

export interface AudioTransportSyncInput {
  currentTime: number;
  previousTime: number;
  isPlaying: boolean;
  wasPlaying: boolean;
  jumpThreshold?: number;
}

/**
 * Decides whether the browser audio element needs an explicit seek.
 *
 * The editor clock advances continuously while playing. Seeking the audio
 * element on every clock tick makes a slightly late UI update rewind speech,
 * which is heard as repeated syllables. Normal playback therefore lets the
 * element run on its own clock; only play-start, a real timeline jump, or a
 * paused scrub is allowed to reposition it.
 */
export function shouldResyncAudioTransport({ currentTime, previousTime, isPlaying, wasPlaying, jumpThreshold = .25 }: AudioTransportSyncInput): boolean {
  if (!isPlaying) return true;
  if (!wasPlaying) return true;
  return currentTime < previousTime - .03 || Math.abs(currentTime - previousTime) > jumpThreshold;
}
