import { AbsoluteFill, staticFile, Video, useCurrentFrame, useVideoConfig } from 'remotion';

export interface MediaEngineDemoProps {
  source?: string;
  title?: string;
  durationInSeconds?: number;
}

export function MediaEngineDemoComposition({ source = '', title = 'POLIHUMANOS MEDIA ENGINE · D.2', durationInSeconds = 6 }: MediaEngineDemoProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const elapsed = frame / fps;
  return <AbsoluteFill style={{ backgroundColor: '#070b10', color: '#f1f5f9', fontFamily: 'Arial, sans-serif' }}>
    {source ? <Video src={source.startsWith('data:') || source.startsWith('http') ? source : staticFile(source)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} volume={1} /> : <div style={{ display: 'grid', placeItems: 'center', height: '100%', color: '#10b981', fontSize: 34 }}>Demo source pending</div>}
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 24, background: 'linear-gradient(180deg, rgba(7,11,16,.75), transparent 32%, transparent 68%, rgba(7,11,16,.82))' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong style={{ letterSpacing: 2 }}>{title}</strong><span style={{ color: '#fbbf24', fontFamily: 'monospace' }}>LOCAL · FFmpeg + Remotion</span></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end' }}><span style={{ color: '#a7f3d0', fontFamily: 'monospace' }}>frame {frame} · {elapsed.toFixed(2)}s / {durationInSeconds.toFixed(2)}s</span><span style={{ padding: '7px 10px', borderRadius: 7, background: 'rgba(7,11,16,.72)', color: '#f8fafc', fontFamily: 'monospace' }}>D.2 VERIFIED</span></div>
    </div>
  </AbsoluteFill>;
}
