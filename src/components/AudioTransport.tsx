import { useEffect, useRef } from 'react';
import { audioFadeGainAt, shouldResyncAudioTransport } from '../lib/audioTimeline';
import { useStudioStore } from '../store/useStudioStore';

export function AudioTransport() {
  const { projects, currentProjectId, currentTime, isPlaying } = useStudioStore();
  const project = projects.find((item) => item.id === currentProjectId);
  const audioRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const previousTimeRef = useRef(currentTime);
  const wasPlayingRef = useRef(isPlaying);
  const tracks = project?.audioTracks ?? [];
  const assets = project?.audioAssets ?? [];
  const hasSolo = tracks.some((track) => track.solo);

  useEffect(() => {
    const shouldResync = shouldResyncAudioTransport({ currentTime, previousTime: previousTimeRef.current, isPlaying, wasPlaying: wasPlayingRef.current });
    tracks.forEach((track) => {
      const audio = audioRefs.current[track.id];
      if (!audio) return;
      const asset = assets.find((item) => item.id === track.assetId);
      const active = currentTime >= track.start && currentTime < track.end && !track.muted && (!hasSolo || track.solo);
      audio.volume = Math.max(0, Math.min(1, track.volume * (project?.audioMix.masterVolume ?? 1) * audioFadeGainAt(track, currentTime - track.start)));
      if (active && isPlaying) {
        const desired = Math.max(0, (currentTime - track.start) * (track.speed ?? 1) + (track.clipOffset ?? 0));
        if (shouldResync && Math.abs(audio.currentTime - desired) > .05) audio.currentTime = desired;
        if (audio.paused) void audio.play().catch(() => undefined);
      } else if (!active || !isPlaying) {
        audio.pause();
      }
      if (!asset && !track.source) audio.pause();
    });
    previousTimeRef.current = currentTime;
    wasPlayingRef.current = isPlaying;
  }, [assets, currentTime, hasSolo, isPlaying, project?.audioMix.masterVolume, tracks]);

  if (!project || !tracks.length) return null;
  return <div className="audio-transport" aria-hidden="true">{tracks.map((track) => { const asset = assets.find((item) => item.id === track.assetId); const source = track.source ?? asset?.dataUrl; return source ? <audio key={track.id} ref={(element) => { audioRefs.current[track.id] = element; }} preload="auto" src={source} /> : null; })}</div>;
}
