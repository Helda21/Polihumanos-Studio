import type { CharacterAsset, Expression, Motion, MotionConfig } from '../types/project';
import { lipSyncBehavior, lipSyncMouthState } from '../lib/lipSync';

interface CharacterSvgProps {
  character: CharacterAsset;
  expression?: Expression;
  motion?: Motion;
  time?: number;
  motionConfig?: MotionConfig;
  audioAmplitude?: number;
  selected?: boolean;
  onClick?: () => void;
}

type Face = { brow: 'flat' | 'frown'; mouth: 'smile' | 'flat' | 'open' | 'frown' | 'surprise' };

const faceMap: Record<Expression, Face> = {
  neutral: { brow: 'flat', mouth: 'flat' }, happy: { brow: 'flat', mouth: 'smile' }, sad: { brow: 'frown', mouth: 'frown' }, angry: { brow: 'frown', mouth: 'flat' }, surprised: { brow: 'flat', mouth: 'surprise' }, confused: { brow: 'frown', mouth: 'flat' }, frustrated: { brow: 'frown', mouth: 'frown' }, concerned: { brow: 'frown', mouth: 'flat' }, tired: { brow: 'flat', mouth: 'flat' }, fearful: { brow: 'frown', mouth: 'open' }, nervous: { brow: 'frown', mouth: 'flat' }, reflective: { brow: 'flat', mouth: 'flat' }, curious: { brow: 'flat', mouth: 'surprise' },
};

const palette = {
  yellow: '#FFC928',
  blue: '#174DA4',
  red: '#E52432',
  dark: '#101C30',
  ivory: '#F8F7F2',
  screen: '#172943',
};

export function CharacterSvg({ character, expression = character.defaultExpression, motion = character.defaultMotion, time = 0, motionConfig, audioAmplitude = 0, selected, onClick }: CharacterSvgProps) {
  const isPoli = character.id === 'poli' || character.id === 'poli-mini' || character.variant === 'mini' || character.variant === 'pro';
  const face = faceMap[expression];
  const speed = Math.max(.15, motionConfig?.speed ?? 1);
  const configuredDuration = motionConfig?.duration;
  const repeat = Math.max(1, Math.floor(motionConfig?.repeat ?? 1));
  const elapsed = time * speed;
  const active = !configuredDuration || elapsed < configuredDuration * repeat;
  const phase = configuredDuration ? (active ? elapsed % configuredDuration : configuredDuration) : elapsed;
  const intensity = active ? Math.max(0, Math.min(1, motionConfig?.intensity ?? 1)) : 0;
  const mouthState = lipSyncMouthState(audioAmplitude);
  const sync = lipSyncBehavior(audioAmplitude, phase, character.name.length);
  const blink = sync.blink;
  const breath = motion === 'breathe' || motion === 'neutral' ? Math.sin(phase * 2.1) * 1.2 * intensity : Math.sin(phase * 3.2) * .8 * intensity;
  const step = (motion === 'walk' || motion === 'run') ? Math.sin(phase * (motion === 'run' ? 8 : 5)) * (motion === 'run' ? 4 : 2.6) * intensity : 0;
  const wave = motion === 'wave' || motion === 'goodbye' ? Math.sin(phase * 4) * 18 * intensity : 0;
  const celebrate = motion === 'celebrate' ? Math.sin(phase * 3) * 12 * intensity : 0;
  const think = motion === 'think' ? -8 * intensity : 0;

  return <g className={selected ? 'selected-outline' : undefined} onClick={onClick} style={{ cursor: onClick ? 'pointer' : undefined }} transform={`translate(${step} ${breath})`}>
    {isPoli ? <PoliSvg character={character} face={face} blink={blink} motion={motion} time={phase} wave={wave} celebrate={celebrate} intensity={intensity} mouthState={mouthState} audioAmplitude={audioAmplitude} headTilt={sync.headTilt} gesture={sync.gesture} /> : <HumanSvg character={character} face={face} blink={blink} wave={wave} celebrate={celebrate} think={think} mouthState={mouthState} audioAmplitude={audioAmplitude} headTilt={sync.headTilt} gesture={sync.gesture} />}
  </g>;
}

function PoliSvg({ character, face, blink, motion, time, wave, celebrate, intensity, mouthState, audioAmplitude, headTilt, gesture }: { character: CharacterAsset; face: Face; blink: boolean; motion: Motion; time: number; wave: number; celebrate: number; intensity: number; mouthState: ReturnType<typeof lipSyncMouthState>; audioAmplitude: number; headTilt: number; gesture: number }) {
  const isMini = character.variant === 'mini' || character.id === 'poli-mini';
  const rig = <g transform={isMini ? 'translate(60 169) scale(.68) translate(-60 -169)' : undefined}>
    <g transform={`rotate(${(motion === 'nod' ? Math.sin(time * 3) * 7 * intensity : motion === 'deny' ? Math.sin(time * 3) * 5 * intensity : 0) + headTilt} 60 47)`}>
      <PoliHead face={face} blink={blink} mini={isMini} mouthState={mouthState} audioAmplitude={audioAmplitude} />
    </g>
    <PoliBody motion={motion} time={time} wave={wave} celebrate={celebrate} gesture={gesture} />
  </g>;
  return rig;
}

function PoliHead({ face, blink, mini, mouthState, audioAmplitude }: { face: Face; blink: boolean; mini: boolean; mouthState: ReturnType<typeof lipSyncMouthState>; audioAmplitude: number }) {
  const radius = mini ? 29 : 34;
  const eyeHeight = blink ? 1.5 : 9;
  const talking = audioAmplitude >= .04;
  return <g className="poli-head">
    <path d={`M60 ${10 - radius / 4}v-${mini ? 7 : 10}`} stroke={palette.dark} strokeWidth="3" strokeLinecap="round" />
    <circle cx="60" cy={10 - radius / 4 - (mini ? 9 : 12)} r={mini ? 5 : 7} fill={palette.yellow} stroke={palette.dark} strokeWidth="3" />
    <circle cx={60 - radius - 1} cy="47" r={mini ? 8 : 10} fill={palette.blue} stroke={palette.dark} strokeWidth="3" />
    <circle cx={60 + radius + 1} cy="47" r={mini ? 8 : 10} fill={palette.blue} stroke={palette.dark} strokeWidth="3" />
    <circle cx="60" cy="47" r={radius} fill={palette.ivory} stroke={palette.dark} strokeWidth="3" />
    <path d="M37 30q23-22 46 0M33 44h9M78 44h9" fill="none" stroke={palette.yellow} strokeWidth="5" strokeLinecap="round" />
    <path d="M35 54h10M75 54h10" fill="none" stroke={palette.blue} strokeWidth="5" strokeLinecap="round" />
    <path d="M39 66q21 16 42 0M45 71v8M60 73v8M75 71v8" fill="none" stroke={palette.red} strokeWidth="4" strokeLinecap="round" />
    <rect x="39" y="32" width="42" height="31" rx="14" fill={palette.screen} stroke={palette.dark} strokeWidth="2" />
    <path d={face.brow === 'frown' ? 'M47 43l8-3M65 40l8 3' : 'M47 40h8M65 40h8'} stroke={palette.ivory} strokeWidth="2.6" strokeLinecap="round" />
    <rect x="48" y="44" width="7" height={eyeHeight} rx="3.5" fill={palette.ivory} /><rect x="65" y="44" width="7" height={eyeHeight} rx="3.5" fill={palette.ivory} />
    {!talking && face.mouth === 'smile' && <path d="M51 55q9 10 18 0" fill="none" stroke={palette.ivory} strokeWidth="2.5" strokeLinecap="round" />}
    {!talking && face.mouth === 'frown' && <path d="M52 60q8-8 16 0" fill="none" stroke={palette.ivory} strokeWidth="2.5" strokeLinecap="round" />}
    {!talking && face.mouth === 'flat' && <path d="M53 56h14" fill="none" stroke={palette.ivory} strokeWidth="2.5" strokeLinecap="round" />}
    {!talking && (face.mouth === 'open' || face.mouth === 'surprise') && <ellipse cx="60" cy="56" rx="5" ry="6" fill={palette.ivory} />}
    {talking && mouthState === 'slightly-open' && <path d="M53 56q7 4 14 0" fill="none" stroke={palette.ivory} strokeWidth="2.5" strokeLinecap="round" />}
    {talking && mouthState === 'open' && <ellipse cx="60" cy="56" rx="5" ry="6" fill={palette.ivory} />}
    <path d="M42 21h10l4 5M78 21H68l-4 5" fill="none" stroke={palette.yellow} strokeWidth="3" strokeLinecap="round" />
    <path d="M34 59h9M77 59h9" stroke={palette.blue} strokeWidth="2" />
  </g>;
}

function PoliBody({ motion, time, wave, celebrate, gesture }: { motion: Motion; time: number; wave: number; celebrate: number; gesture: number }) {
  const corePulse = 1 + Math.sin(time * 5) * .08;
  const walk = motion === 'walk' || motion === 'run' ? Math.sin(time * (motion === 'run' ? 8 : 5)) * (motion === 'run' ? 10 : 7) : 0;
  const sit = motion === 'sit';
  const leftArm = motion === 'celebrate' || motion === 'surprise' ? -35 + celebrate : motion === 'present' ? -22 : motion === 'think' ? 18 : motion === 'point-left' ? -12 : -wave * .32 - gesture;
  const rightArm = motion === 'wave' || motion === 'goodbye' ? 24 + wave : motion === 'celebrate' || motion === 'surprise' ? -42 - celebrate : motion === 'point' || motion === 'point-right' ? -12 : motion === 'present' ? -34 : motion === 'hold-docs' ? -8 : -wave + gesture;
  return <g className="poli-body">
    <g transform={`rotate(${leftArm} 36 88)`}><path d="M38 82q-10 2-13 14l-6 14" fill="none" stroke={palette.ivory} strokeWidth="10" strokeLinecap="round" /><path d="M25 96l-7 12" fill="none" stroke={palette.blue} strokeWidth="8" strokeLinecap="round" /><circle cx="18" cy="109" r="5" fill={palette.blue} stroke={palette.dark} strokeWidth="2" /></g>
      <g transform={`rotate(${rightArm} 84 88)`}><path d="M82 82q10 2 13 14l6 14" fill="none" stroke={palette.ivory} strokeWidth="10" strokeLinecap="round" /><path d="M95 96l7 12" fill="none" stroke={palette.blue} strokeWidth="8" strokeLinecap="round" /><circle cx="102" cy="109" r="5" fill={palette.blue} stroke={palette.dark} strokeWidth="2" />{(motion === 'point' || motion === 'point-right') && <path d="M103 109h13" stroke={palette.blue} strokeWidth="5" strokeLinecap="round" />}</g>
    <path d="M38 77q22-12 44 0l5 46q-27 18-54 0z" fill={palette.ivory} stroke={palette.dark} strokeWidth="3" />
    <path d="M40 82h40M45 118l7 5M75 118l-7 5" stroke={palette.yellow} strokeWidth="5" strokeLinecap="round" />
    <g transform={`translate(60 101) scale(${corePulse})`}><circle r="11" fill={palette.red} stroke={palette.dark} strokeWidth="3" /><circle r="4" fill={palette.yellow} /><path d="M-4 0h8M0-4v8" stroke={palette.ivory} strokeWidth="1.5" /></g>
    <path d="M49 124l-5 21M71 124l5 21" stroke={palette.dark} strokeWidth="9" strokeLinecap="round" />
    <path d={sit ? 'M45 144l-14 15M75 144l14 15' : `M44 ${145 + walk}l-7 24M76 ${145 - walk}l7 24`} stroke={palette.ivory} strokeWidth="10" strokeLinecap="round" />
    <path d={sit ? 'M28 160h20M72 160h20' : 'M32 169h18M70 169h18'} stroke={palette.blue} strokeWidth="8" strokeLinecap="round" />
    <path d="M48 132h7M65 132h7" stroke={palette.red} strokeWidth="3" strokeLinecap="round" />
  </g>;
}

function HumanSvg({ character, face, blink, wave, celebrate, think, mouthState, audioAmplitude, headTilt, gesture }: { character: CharacterAsset; face: Face; blink: boolean; wave: number; celebrate: number; think: number; mouthState: ReturnType<typeof lipSyncMouthState>; audioAmplitude: number; headTilt: number; gesture: number }) {
  const bodyFill = character.clothing;
  const headFill = character.skin;
  const outline = '#15212a';
  const eyeColor = '#17222b';
  return <g>
    <g transform={`rotate(${wave + gesture} 91 95)`}><path d="M84 88q13 5 16 21" fill="none" stroke={headFill} strokeWidth="9" strokeLinecap="round" /><path d="M98 107l5 12" fill="none" stroke={headFill} strokeWidth="6" strokeLinecap="round" /></g>
    <g transform={`rotate(${-wave * .32 + celebrate - gesture * .5} 31 98)`}><path d="M35 91q-13 4-16 20" fill="none" stroke={headFill} strokeWidth="9" strokeLinecap="round" /><path d="M21 107l-6 12" fill="none" stroke={headFill} strokeWidth="6" strokeLinecap="round" /></g>
    <path d="M43 97q17-9 34 0l7 42H36z" fill={bodyFill} stroke={outline} strokeWidth="1.6" />
    <path d="M49 139l-7 27M71 139l7 27" stroke={outline} strokeWidth="8" strokeLinecap="round" /><path d="M38 166h14M68 166h14" stroke={bodyFill} strokeWidth="7" strokeLinecap="round" />
    <g transform={`rotate(${think + headTilt} 60 57)`}>
      <ellipse cx="60" cy="57" rx="24" ry="27" fill={headFill} stroke={outline} strokeWidth="1.6" />
      <path d={character.id === 'politician' ? 'M38 45q22-25 44 0v-10H38z' : character.id === 'philosopher' ? 'M38 45q12-18 23-17 17 0 22 17v-11q-12-13-23-13-15 0-22 14z' : 'M38 42q13-16 23-16t22 16v-10Q70 17 60 19 46 18 38 32z'} fill={character.id === 'philosopher' ? '#c1cad2' : '#1d2934'} />
      {character.id === 'philosopher' && <path d="M38 38q0-15 22-17 20 2 23 17" fill="none" stroke="#dbe5eb" strokeWidth="3" />}
      {character.id === 'politician' && <path d="M38 35q22-9 44 0" fill="none" stroke="#111c27" strokeWidth="4" />}
      <g fill={eyeColor}><ellipse cx="51" cy="57" rx="3" ry={blink ? .8 : 3.4} /><ellipse cx="69" cy="57" rx="3" ry={blink ? .8 : 3.4} /></g>
      <path d={face.brow === 'frown' ? 'M46 49l9-3M65 46l9 3' : 'M47 47h8M65 47h8'} stroke={eyeColor} strokeWidth="2" strokeLinecap="round" />
      {character.id === 'philosopher' && <path d="M43 55h13v8H43zM64 55h13v8H64zM56 58h8" fill="none" stroke="#253641" strokeWidth="1.7" />}
      <path d={audioAmplitude >= .04 ? mouthState === 'open' ? 'M54 69q6 8 12 0v6q-6 5-12 0z' : mouthState === 'slightly-open' ? 'M54 72q6 4 12 0' : 'M54 72h12' : face.mouth === 'smile' ? 'M51 70q9 9 18 0' : face.mouth === 'frown' ? 'M52 75q8-7 16 0' : face.mouth === 'open' ? 'M54 69q6 8 12 0v6q-6 5-12 0z' : face.mouth === 'surprise' ? 'M56 69a5 6 0 1 0 8 0 5 6 0 1 0-8 0' : 'M54 72h12'} fill={audioAmplitude >= .04 && mouthState === 'open' || face.mouth === 'surprise' || face.mouth === 'open' ? '#17222b' : 'none'} stroke={eyeColor} strokeWidth="2" strokeLinecap="round" />
    </g>
    {character.id === 'citizen' && <path d="M44 103h32" stroke="#eab308" strokeWidth="3" opacity=".65" />}
    {character.id === 'student' && <path d="M36 102l-13 18 10 9 10-14M84 103l13 18-10 9-10-14" fill="none" stroke="#b96837" strokeWidth="7" strokeLinecap="round" />}
    {character.id === 'entrepreneur' && <path d="M45 99h30M50 92q10-7 20 0" fill="none" stroke="#2563eb" strokeWidth="2.5" />}
  </g>;
}
