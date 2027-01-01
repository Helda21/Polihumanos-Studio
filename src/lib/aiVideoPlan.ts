import { buildAlignedSubtitleCues, snapSubtitleCuesToFrames } from './subtitleTiming';
import { makeId } from './id';
import type { AudioAsset, CameraMotion, CharacterId, ContentType, Expression, FormatPreset, Motion, ObjectId, Project, Scene, SceneSetting, SubtitleConfig, SubtitleCue, TimelineElement, VoiceProfile } from '../types/project';

export type AIVideoFormat = 'vertical' | 'horizontal' | 'square';
export type AIVideoMotionIntensity = 'soft' | 'balanced' | 'dynamic';
export type AIVideoGesture = 'auto' | 'talk' | 'present' | 'point' | 'wave' | 'nod' | 'goodbye';

export interface AIVideoPromptDefaults { characterId: CharacterId; setting: SceneSetting; format: AIVideoFormat; duration: number; }
export interface AIVideoPlan extends AIVideoPromptDefaults { title: string; script: string; }

export interface AIVideoDirectionOptions {
  motionIntensity?: AIVideoMotionIntensity;
  autoTransitions?: boolean;
  cameraMotion?: CameraMotion | 'auto';
  gesture?: AIVideoGesture;
  subtitleStyle?: SubtitleConfig['style'];
  subtitlePosition?: SubtitleConfig['position'];
}

export interface AIVideoProjectOptions extends AIVideoDirectionOptions {
  baseProject: Project;
  title: string;
  script: string;
  characterId: CharacterId;
  setting: SceneSetting;
  format: AIVideoFormat;
  duration: number;
  audioAsset?: AudioAsset;
  voiceProfile?: VoiceProfile;
  voiceSpeed?: number;
  subtitlePhraseDurations?: number[];
}

export const historicalEpisodeSource = 'https://www.archivogeneral.gov.co/Constituciones-de-Colombia';
export const historicalEpisodeTitle = 'Antes de la Constituci\u00f3n nacional';
export const historicalEpisodeNarration = [
  '\u00bfLa historia constitucional de Colombia empez\u00f3 con la Constituci\u00f3n de 1991?',
  'No.',
  'Para entenderla, tenemos que retroceder hasta 1811.',
  'Ese a\u00f1o, la Provincia de Cundinamarca sancion\u00f3 su propia Constituci\u00f3n y la reform\u00f3 en 1812.',
  'Antioquia y Cartagena tambi\u00e9n aprobaron sus textos constitucionales en 1812.',
  'Despu\u00e9s, en 1815, hubo constituciones provinciales en Antioquia, Neiva y Mariquita.',
  'Eran documentos locales, anteriores a la Constituci\u00f3n republicana de C\u00facuta de 1821.',
  'Por eso, el comienzo de esta historia no fue un solo documento.',
  'Fueron varias provincias pregunt\u00e1ndose c\u00f3mo organizar el poder y gobernarse.',
  'En el pr\u00f3ximo episodio llegaremos a 1821 y veremos qu\u00e9 cambi\u00f3 con la Constituci\u00f3n de C\u00facuta.',
].join(' ');

const defaultScript = 'Poli explica que participar también es informarse, hacer preguntas y cuidar las decisiones que compartimos como ciudadanía.';
const formatResolution: Record<AIVideoFormat, { width: number; height: number }> = { vertical: { width: 1080, height: 1920 }, horizontal: { width: 1920, height: 1080 }, square: { width: 1080, height: 1080 } };

const formatFromText = (value: string, fallback: AIVideoFormat): AIVideoFormat => {
  if (/9\s*:\s*16|vertical|reel|short/.test(value)) return 'vertical';
  if (/16\s*:\s*9|horizontal|paisaje|youtube/.test(value)) return 'horizontal';
  if (/1\s*:\s*1|cuadrad/.test(value)) return 'square';
  return fallback;
};

const characterFromText = (value: string, fallback: CharacterId): CharacterId => {
  if (/poli\s*mini/.test(value)) return 'poli-mini';
  if (/poli|robot|guardi[aá]n/.test(value)) return 'poli';
  if (/ciudadan/.test(value)) return 'citizen';
  if (/funcionario|pol[ií]tico/.test(value)) return 'politician';
  if (/estudiante|joven/.test(value)) return 'student';
  if (/empresari|trabajo/.test(value)) return 'entrepreneur';
  if (/fil[oó]sof|pensador/.test(value)) return 'philosopher';
  return fallback;
};

const settingFromText = (value: string, fallback: SceneSetting): SceneSetting => {
  if (/universidad|aula|clase/.test(value)) return 'university';
  if (/parque|jard[ií]n/.test(value)) return 'park';
  if (/calle|plaza|barrio|ciudad/.test(value)) return 'street';
  if (/casa|hogar|sala/.test(value)) return 'home';
  if (/congreso|senado|c[aá]mara/.test(value)) return 'congress';
  if (/tribunal|juzgado|justicia/.test(value)) return 'tribunal';
  if (/noticia|redacci[oó]n|estudio/.test(value)) return 'newsroom';
  if (/oficina|entidad/.test(value)) return 'office';
  return fallback;
};

const topicFromPrompt = (value: string): string | undefined => {
  const match = value.match(/(?:sobre|acerca de|que explique|explica)\s+(.+?)(?:\s+en\s+(?:formato|vertical|horizontal|cuadrado)|\s+de\s+\d+(?:[.,]\d+)?\s*(?:s|segundos?))?$/i);
  return match?.[1]?.replace(/[.!?]+$/, '').trim();
};

const isHistoricalTopicPrompt = (value: string): boolean => {
  const normalized = normalizeForDirection(value);
  return /historia constitucional de colombia|antes de la constitucion nacional|constitucion republicana de cucuta/.test(normalized);
};

export const extractNarrationFromPrompt = (prompt: string): string | undefined => {
  const marker = /narraci[o\u00f3]n\s*(?:exacta)?\s*:?\s*/iu.exec(prompt);
  if (!marker) return undefined;
  const remainder = prompt.slice(marker.index + marker[0].length);
  const sectionEnd = remainder.search(/(?:\r?\n|[\t ]+)(?:subt[i\u00ed]tulos?|propuesta visual|fuente)\b/iu);
  const candidate = (sectionEnd >= 0 ? remainder.slice(0, sectionEnd) : remainder).trim().replace(/^[\u0022\u0027\u0060]+|[\u0022\u0027\u0060]+$/gu, '').trim();
  return candidate || undefined;
};

const titleFromPrompt = (value: string, topic?: string): string => {
  if (topic) return topic.charAt(0).toLocaleUpperCase('es') + topic.slice(1);
  if (/particip/i.test(value)) return 'Participación ciudadana';
  return 'Video educativo de Polihumanos';
};

export const parseAIVideoPrompt = (prompt: string, defaults: AIVideoPromptDefaults): AIVideoPlan => {
  const normalized = prompt.toLocaleLowerCase('es');
  const durationMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(?:s|seg|segs|segundo|segundos)\b/);
  const requestedDuration = durationMatch ? Number(durationMatch[1].replace(',', '.')) : defaults.duration;
  const duration = Math.max(3, Math.min(180, Number.isFinite(requestedDuration) ? requestedDuration : defaults.duration));
  const topic = topicFromPrompt(prompt);
  const extractedNarration = extractNarrationFromPrompt(prompt);
  const historicalTopic = isHistoricalTopicPrompt(prompt) || (extractedNarration ? isHistoricalTopicPrompt(extractedNarration) : false);
  const promptLooksLikeScript = prompt.trim().length > 35 && !/^(genera|crear|crea|haz|produce)\b/i.test(prompt.trim());
  const script = extractedNarration ?? (historicalTopic ? historicalEpisodeNarration : promptLooksLikeScript ? prompt.trim() : topic
    ? `Poli explica ${topic}. Comprender este tema nos ayuda a participar con conocimiento, respeto y responsabilidad.`
    : defaultScript);
  return { title: historicalTopic ? historicalEpisodeTitle : titleFromPrompt(prompt, topic), script, duration, format: formatFromText(normalized, defaults.format), characterId: characterFromText(normalized, historicalTopic ? 'poli' : defaults.characterId), setting: settingFromText(normalized, historicalTopic ? 'congress' : defaults.setting) };
};

const motionAmount: Record<AIVideoMotionIntensity, number> = { soft: .35, balanced: .65, dynamic: 1 };
const normalizeForDirection = (text: string) => text.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
type BeatKind = 'intro' | 'question' | 'information' | 'participation' | 'explain' | 'close';
type VisualIntent = 'neutral' | 'surprise' | 'reflection' | 'concern' | 'celebration';

interface BeatCopy {
  text: string;
  object?: ObjectId;
  objectText?: string;
  contentType: ContentType;
  expression: Expression;
  motion: Motion;
  camera: 'wide' | 'medium' | 'close';
}

function shortenVisualText(value: string, maxWords = 8): string {
  const cleaned = value.replace(/\s+/g, ' ').trim();
  const firstClause = cleaned.split(/[.!?,:;]/u)[0]?.trim() || cleaned;
  const words = firstClause.split(' ').filter(Boolean);
  const shortened = words.slice(0, maxWords).join(' ');
  return words.length > maxWords ? `${shortened}…` : shortened;
}

function visualIntentForText(text: string): VisualIntent {
  const normalized = normalizeForDirection(text);
  if (/sorprend|increible|wow|inesperad|impact/.test(normalized)) return 'surprise';
  if (/reflex|pensar|pensemos|consider|signific|analiz|comprend|entender|preguntarnos/.test(normalized)) return 'reflection';
  if (/problema|riesgo|preocup|alerta|dificil|conflict/.test(normalized)) return 'concern';
  if (/celebr|alegr|logr|esperanz|excelente|buenas noticias/.test(normalized)) return 'celebration';
  return 'neutral';
}

function dynamicSpeechText(fallback: string, intent: Exclude<VisualIntent, 'neutral'> | 'question'): string {
  const cleaned = fallback.replace(/\s+/g, ' ').trim();
  if (intent === 'question') {
    const question = cleaned.match(/(?:¿[^?]+\?|[^.!?]{4,}\?)/u)?.[0]?.trim() ?? cleaned;
    return question.length <= 44 ? question : `${question.slice(0, 43).trimEnd()}…`;
  }
  const prefix = intent === 'surprise' ? '¡Atención!' : intent === 'reflection' ? 'Pensemos:' : intent === 'concern' ? 'Punto de cuidado:' : '¡Bien!';
  const phrase = shortenVisualText(cleaned, intent === 'celebration' ? 5 : 4);
  return `${prefix} ${phrase}`;
}

function beatKind(text: string, index: number, total: number): BeatKind {
  const normalized = normalizeForDirection(text);
  if (index === 0 && /pregunt|cuestion|\?/.test(normalized)) return 'question';
  if (index === 0) return 'intro';
  if (index === total - 1) return 'close';
  if (normalized.includes('varias provincias')) return 'explain';
  if (/pregunt|cuestion|escuch|\?/.test(normalized)) return 'question';
  if (/inform|dato|conoc|aprend|explic/.test(normalized)) return 'information';
  if (/particip|ciudadan|decision|comun/.test(normalized)) return 'participation';
  return 'explain';
}

function legacyBeatCopy(kind: BeatKind, fallback: string, index: number): BeatCopy {
  if (kind === 'intro') return { text: 'Hola, soy Poli', contentType: 'title', expression: 'happy', motion: 'wave', camera: 'medium' };
  if (kind === 'question') return { text: '¿Qué pregunta podemos hacer?', object: 'speech', contentType: 'question', expression: 'curious', motion: 'point', camera: 'close' };
  if (kind === 'information') return { text: 'Informarse cambia las decisiones', object: 'chart', contentType: 'education', expression: 'happy', motion: 'present', camera: 'close' };
  if (kind === 'participation') return { text: 'Participar es una práctica diaria', object: 'flag', contentType: 'education', expression: 'happy', motion: 'present', camera: 'medium' };
  if (kind === 'close') return { text: 'Conocimiento · conciencia · humanidad', contentType: 'credit', expression: 'happy', motion: 'goodbye', camera: 'wide' };
  const variants = [
    { object: 'book' as const, expression: 'reflective' as const, motion: 'talk' as const, camera: 'medium' as const },
    { object: 'chart' as const, expression: 'happy' as const, motion: 'present' as const, camera: 'close' as const },
    { expression: 'curious' as const, motion: 'nod' as const, camera: 'medium' as const },
  ];
  return { text: `Idea clave · ${fallback.slice(0, 56)}`, contentType: 'education', ...variants[index % variants.length] };
}

function beatCopy(kind: BeatKind, fallback: string, index: number): BeatCopy {
  const base = legacyBeatCopy(kind, fallback, index);
  const intent = visualIntentForText(fallback);
  if ((kind === 'intro' || kind === 'close') && intent === 'neutral') return base;
  if (kind === 'question') return { ...base, text: 'Pregunta clave', object: 'speech', objectText: dynamicSpeechText(fallback, 'question') };
  if (intent === 'surprise') return { ...base, text: 'Reacción · ¡atención!', object: 'speech', objectText: dynamicSpeechText(fallback, intent), expression: 'surprised', motion: 'surprise', camera: 'close' };
  if (intent === 'reflection') return { ...base, text: 'Idea para pensar', object: 'speech', objectText: dynamicSpeechText(fallback, intent), expression: 'reflective', motion: 'think', camera: 'medium' };
  if (intent === 'concern') return { ...base, text: 'Punto de cuidado', object: 'speech', objectText: dynamicSpeechText(fallback, intent), expression: 'concerned', motion: 'deny', camera: 'close' };
  if (intent === 'celebration') return { ...base, text: shortenVisualText(fallback), expression: 'happy', motion: 'celebrate', camera: 'medium' };
  if (kind === 'information' || kind === 'participation') return { ...base, text: shortenVisualText(fallback) };
  return { ...base, text: `Idea clave · ${shortenVisualText(fallback)}` };
}

const transitionSequence: Scene['transition'][] = ['fade', 'slide', 'wipe', 'cut'];

export function isHistoricalEpisode(script: string): boolean {
  const normalized = normalizeForDirection(script);
  return /cundinamarca/.test(normalized) && /1811/.test(normalized) && /antioquia/.test(normalized) && /mariquita/.test(normalized) && /cucuta/.test(normalized);
}

export type AIVideoDirectionProfile = 'historical-constitution-ep1' | 'education-general';

export const getAIVideoDirectionProfile = (script: string): AIVideoDirectionProfile => isHistoricalEpisode(script) ? 'historical-constitution-ep1' : 'education-general';

function historicalCopy(text: string, index: number): BeatCopy {
  const normalized = normalizeForDirection(text);
  if (index === 0 || normalized.includes('1991')) return { text: '\u00bf1991 fue el comienzo?', object: 'book', contentType: 'question', expression: 'curious', motion: 'point', camera: 'close' };
  if (/^no[.!?]?$/u.test(normalized)) return { text: 'Respuesta: no', object: 'book', contentType: 'question', expression: 'curious', motion: 'nod', camera: 'medium' };
  if (normalized.includes('cundinamarca')) return { text: 'Cundinamarca \u00b7 Constituci\u00f3n provincial', object: 'papers', contentType: 'literal', expression: 'happy', motion: 'present', camera: 'medium' };
  if (normalized.includes('antioquia') && normalized.includes('cartagena')) return { text: 'Antioquia \u00b7 Cartagena \u00b7 1812', object: 'flag', contentType: 'education', expression: 'happy', motion: 'point-right', camera: 'wide' };
  if (normalized.includes('1815') || normalized.includes('neiva') || normalized.includes('mariquita')) return { text: '1815 \u00b7 Antioquia \u00b7 Neiva \u00b7 Mariquita', object: 'papers', contentType: 'education', expression: 'reflective', motion: 'present', camera: 'wide' };
  if (normalized.includes('documentos locales') || normalized.includes('republicana')) return { text: 'Documentos locales \u00b7 antes de C\u00facuta, 1821', object: 'papers', contentType: 'education', expression: 'reflective', motion: 'talk', camera: 'medium' };
  if (normalized.includes('por eso') || normalized.includes('un solo documento')) return { text: 'No fue un solo documento', object: 'papers', contentType: 'education', expression: 'reflective', motion: 'talk', camera: 'medium' };
  if (normalized.includes('varias provincias') || normalized.includes('organizar el poder') || normalized.includes('gobernarse')) return { text: 'Varias provincias - organizar el poder', object: 'power', contentType: 'education', expression: 'curious', motion: 'nod', camera: 'medium' };
  if (normalized.includes('pr\u00f3ximo') || normalized.includes('proximo')) return { text: 'Pr\u00f3ximo episodio \u00b7 C\u00facuta, 1821', object: 'book', contentType: 'credit', expression: 'happy', motion: 'goodbye', camera: 'wide' };
  if (normalized.includes('cucuta')) return { text: 'C\u00facuta \u00b7 1821', object: 'book', contentType: 'education', expression: 'curious', motion: 'point', camera: 'medium' };
  if (index <= 3) return { text: 'Retrocedamos hasta 1811', object: 'book', contentType: 'education', expression: 'reflective', motion: 'talk', camera: 'medium' };
  return { text: 'Varias provincias, distintas decisiones', object: 'chart', contentType: 'education', expression: 'curious', motion: 'nod', camera: 'medium' };
}

function historicalSettingForCue(text: string, index: number, fallback: SceneSetting): SceneSetting {
  const normalized = normalizeForDirection(text);
  if (index === 0 || normalized.includes('1991')) return 'congress';
  if (normalized.includes('cundinamarca') || normalized.includes('1811')) return 'tribunal';
  if (normalized.includes('antioquia') && normalized.includes('cartagena')) return 'street';
  if (normalized.includes('1815') || normalized.includes('neiva') || normalized.includes('mariquita')) return 'university';
  if (normalized.includes('documentos locales') || normalized.includes('republicana')) return 'office';
  if (normalized.includes('por eso') || normalized.includes('un solo documento')) return 'office';
  if (normalized.includes('varias provincias') || normalized.includes('organizar el poder') || normalized.includes('gobernarse')) return 'congress';
  if (normalized.includes('cucuta') || normalized.includes('proximo')) return 'congress';
  return fallback;
}

function directionElement(partial: Partial<TimelineElement> & Pick<TimelineElement, 'kind' | 'name' | 'x' | 'y'>): TimelineElement {
  return { id: makeId('element'), scale: 1, rotation: 0, opacity: 1, layer: 10, start: 0, end: 1, ...partial };
}

function buildDirectedScenes({ cues, effectiveDuration, title, setting, characterId, characterName, intensity, options, historical }: { cues: SubtitleCue[]; effectiveDuration: number; title: string; setting: SceneSetting; characterId: CharacterId; characterName: string; intensity: number; options: AIVideoDirectionOptions; historical: boolean }): Scene[] {
  const sceneCues = cues.length ? cues : [{ id: makeId('subtitle'), start: 0, end: effectiveDuration, text: '' }];
  return sceneCues.map((cue, index) => {
    const sceneStart = index === 0 ? 0 : sceneCues[index - 1].end;
    const sceneEnd = index === sceneCues.length - 1 ? effectiveDuration : Math.max(sceneStart + .2, cue.end);
    const sceneDuration = Math.max(.2, sceneEnd - sceneStart);
    const kind = beatKind(cue.text, index, sceneCues.length);
    const copy = historical ? historicalCopy(cue.text, index) : beatCopy(kind, cue.text, index);
    const selectedMotion = (options.gesture && options.gesture !== 'auto' ? options.gesture : copy.motion) as Motion;
    const x = kind === 'question' ? 42 : kind === 'information' ? 54 : 50;
    const xEnd = kind === 'question' ? 47 : kind === 'information' ? 48 : 52;
    const scale = kind === 'question' ? 1.12 : kind === 'close' ? 1.04 : 1.08;
    const cameraMotion = options.cameraMotion && options.cameraMotion !== 'auto'
      ? options.cameraMotion
      : kind === 'question' ? 'push' : kind === 'information' ? 'pan-right' : kind === 'close' ? 'pull' : 'push';
    const cameraIntensity = Math.min(1, intensity * (kind === 'close' ? .55 : .8));
    const character: TimelineElement = directionElement({
      kind: 'character', instanceId: makeId('instance'), assetId: characterId, name: characterName, x, y: 124, scale, rotation: 0, opacity: 1, layer: 3, start: 0, end: sceneDuration,
      expression: copy.expression, motion: selectedMotion, motionConfig: { intensity, speed: options.motionIntensity === 'dynamic' ? 1.12 : .96 },
      keyframes: {
        x: [{ time: 0, value: x, easing: 'ease-out' }, { time: sceneDuration, value: xEnd, easing: 'ease-in-out' }],
        scale: [{ time: 0, value: scale * .94, easing: 'ease-out' }, { time: Math.min(.35, sceneDuration), value: scale, easing: 'ease-out' }],
        opacity: [{ time: 0, value: 0, easing: 'ease-out' }, { time: Math.min(.25, sceneDuration), value: 1, easing: 'ease-out' }, { time: sceneDuration, value: 1, easing: 'linear' }],
      },
    });
    const elements: TimelineElement[] = [character];
    if (historical) elements.push(...historicalTimelineElements(index, sceneDuration, cue.text));
    if (copy.object) elements.push(directionElement({
      text: copy.objectText,
      kind: 'object', assetId: copy.object, name: `Gráfico · ${copy.object}`, x: kind === 'question' ? 76 : 23, y: kind === 'information' ? 76 : 82, scale: .72, rotation: 0, opacity: 1, layer: 5, start: 0, end: sceneDuration, contentType: copy.contentType,
      keyframes: { opacity: [{ time: 0, value: 0, easing: 'ease-out' }, { time: Math.min(.35, sceneDuration), value: .95, easing: 'ease-out' }, { time: sceneDuration, value: .95, easing: 'linear' }], scale: [{ time: 0, value: .58, easing: 'ease-out' }, { time: Math.min(.4, sceneDuration), value: .72, easing: 'ease-out' }] },
    }));
    if (index === 0) elements.push(directionElement({ kind: 'text', name: 'Título del video', text: title.slice(0, 72), x: 50, y: 17, fontSize: 5.2, color: '#eab308', contentType: 'title', stylePreset: 'headline', entryAnimation: 'fade', exitAnimation: 'fade', layer: 20, start: 0, end: Math.min(sceneDuration, 2.4), boxWidth: 86, boxHeight: 12 }));
    elements.push(directionElement({ kind: 'text', name: 'Dirección visual', text: copy.text, x: 50, y: 34, fontSize: 3.7, boxWidth: 84, boxHeight: 14, color: '#f8fafc', contentType: copy.contentType, stylePreset: kind === 'question' ? 'highlight' : 'caption', entryAnimation: 'slide-up', exitAnimation: 'fade', layer: 18, start: Math.min(.25, sceneDuration / 3), end: Math.max(.3, sceneDuration - .18) }));
    if (kind === 'close' || (historical && index === sceneCues.length - 1)) elements.push(directionElement({ kind: 'text', name: 'Fuente histórica', text: 'Fuente: Archivo General de la Nación', x: 50, y: 166, fontSize: 2.05, boxWidth: 92, boxHeight: 6, color: '#cbd5e1', contentType: 'source', stylePreset: 'label', entryAnimation: 'fade', layer: 20, start: Math.max(0, sceneDuration - 2.4), end: sceneDuration }));
    const localSubtitle: SubtitleCue = { ...cue, start: Math.max(0, cue.start - sceneStart), end: Math.max(.15, Math.min(sceneDuration, cue.end - sceneStart)) };
    return { id: makeId('scene'), number: index + 1, title: `${title} · ${copy.text}`, setting: historical ? historicalSettingForCue(cue.text, index, setting) : setting, duration: sceneDuration, narration: cue.text, camera: copy.camera, cameraConfig: { zoom: copy.camera === 'close' ? 1.05 : 1.02, x: 0, y: 0, motion: cameraMotion, intensity: cameraIntensity }, transition: options.autoTransitions === false ? 'cut' : transitionSequence[index % transitionSequence.length], elements, subtitles: [localSubtitle] };
  });
}

function historicalTimelineElements(index: number, sceneDuration: number, text: string): TimelineElement[] {
  const labels = ['1991', '1811', '1812', '1815', '1821'];
  const positions = [14, 34, 52, 70, 88];
  const normalized = normalizeForDirection(text);
  const targetIndex = index <= 1
    ? 0
    : normalized.includes('cundinamarca') && normalized.includes('reform')
      ? 2
      : normalized.includes('cundinamarca') || normalized.includes('1811')
        ? 1
        : normalized.includes('1815') || normalized.includes('neiva') || normalized.includes('mariquita')
          ? 3
          : normalized.includes('antioquia') || normalized.includes('cartagena') || normalized.includes('1812')
            ? 2
            : normalized.includes('cucuta') || normalized.includes('1821') || normalized.includes('proximo')
              ? 4
              : 4;
  const previousIndex = index <= 1
    ? 0
    : targetIndex === 2 && normalized.includes('cundinamarca')
      ? 1
      : targetIndex === 3
        ? 2
        : targetIndex === 4 && (normalized.includes('documentos locales') || normalized.includes('republicana'))
          ? 3
          : targetIndex;
  const target = positions[targetIndex];
  const previous = positions[previousIndex];
  const items: TimelineElement[] = [directionElement({ kind: 'shape', name: 'Línea temporal histórica', x: 51, y: 75, width: 82, height: 1.2, fill: '#eab308', opacity: .82, layer: 1, start: 0, end: sceneDuration, keyframes: { scale: [{ time: 0, value: .15, easing: 'ease-out' }, { time: Math.min(.45, sceneDuration), value: 1, easing: 'ease-out' }] } })];
  labels.forEach((label, labelIndex) => items.push(directionElement({ kind: 'text', name: `Año ${label}`, text: label, x: positions[labelIndex], y: 83, fontSize: 2.6, boxWidth: 12, boxHeight: 6, color: label === '1991' ? '#94a3b8' : '#f8fafc', contentType: 'source', stylePreset: 'label', layer: 4, start: 0, end: sceneDuration })));
  items.push(directionElement({ kind: 'shape', name: 'Marcador temporal', x: previous, y: 75, width: 3.2, height: 5.8, fill: '#10b981', opacity: 1, layer: 2, start: 0, end: sceneDuration, keyframes: { x: [{ time: 0, value: previous, easing: 'ease-out' }, { time: Math.min(.7, sceneDuration), value: target, easing: 'ease-in-out' }], scale: [{ time: 0, value: .65, easing: 'ease-out' }, { time: Math.min(.35, sceneDuration), value: 1, easing: 'ease-out' }] } }));
  if (index >= 3 && index <= 6) {
    const provinceLabels = normalized.includes('cundinamarca') ? ['CUNDINAMARCA'] : normalized.includes('antioquia') && normalized.includes('cartagena') ? ['ANTIOQUIA', 'CARTAGENA'] : normalized.includes('1815') || normalized.includes('neiva') || normalized.includes('mariquita') ? ['ANTIOQUIA', 'NEIVA', 'MARIQUITA'] : [];
    provinceLabels.forEach((label, provinceIndex) => items.push(directionElement({ kind: 'text', name: `Provincia ${label}`, text: label, x: 25 + provinceIndex * 25, y: 101, fontSize: 2.8, boxWidth: 22, boxHeight: 7, color: '#f8fafc', background: 'rgba(16, 28, 48, .82)', contentType: 'source', stylePreset: 'label', entryAnimation: 'pop', layer: 8, start: Math.min(.2 + provinceIndex * .08, sceneDuration / 2), end: sceneDuration })));
  }
  const isPowerScene = normalized.includes('organizar el poder') || normalized.includes('gobernarse');
  if (index === 1 || index === 2 || index >= 7) {
    if (!isPowerScene) [0, 1, 2].forEach((marker) => items.push(directionElement({ kind: 'shape', name: `Punto provincial ${marker + 1}`, x: 62 + marker * 8, y: 64 - marker * 4, width: 3, height: 3, fill: marker === 1 ? '#eab308' : '#2563eb', opacity: .9, layer: 7, start: .18 + marker * .08, end: sceneDuration, keyframes: { scale: [{ time: 0, value: .4, easing: 'ease-out' }, { time: Math.min(.35 + marker * .08, sceneDuration), value: 1, easing: 'ease-out' }] } })));
  }
  return items;
}

export function getAIVideoSceneAtTime(project: Project, time: number): { scene: Scene; sceneStart: number; localTime: number; index: number } {
  let cursor = 0;
  for (let index = 0; index < project.scenes.length; index += 1) {
    const scene = project.scenes[index];
    if (time < cursor + scene.duration || index === project.scenes.length - 1) return { scene, sceneStart: cursor, localTime: Math.max(0, Math.min(scene.duration, time - cursor)), index };
    cursor += scene.duration;
  }
  const scene = project.scenes[0];
  return { scene, sceneStart: 0, localTime: 0, index: 0 };
}

export const buildAIVideoProject = ({ baseProject, title, script, characterId, setting, format, duration, audioAsset, voiceProfile, voiceSpeed, subtitlePhraseDurations, motionIntensity = 'balanced', autoTransitions = true, cameraMotion = 'auto', gesture = 'auto', subtitleStyle, subtitlePosition }: AIVideoProjectOptions): Project => {
  const now = new Date().toISOString();
  const safeDuration = Math.max(3, Math.min(180, duration));
  const effectiveDuration = audioAsset?.duration ? Math.min(180, Math.max(3, audioAsset.duration + .25)) : safeDuration;
  const character = baseProject.characters.find((candidate) => candidate.id === characterId);
  const intensity = motionAmount[motionIntensity];
  const directionProfile = getAIVideoDirectionProfile(script);
  const historical = directionProfile === 'historical-constitution-ep1';
  const sourceDuration = audioAsset?.duration ?? effectiveDuration;
  const globalSubtitles = snapSubtitleCuesToFrames(buildAlignedSubtitleCues(script, sourceDuration, subtitlePhraseDurations, 9, historical), sourceDuration, 30);
  const scenes = buildDirectedScenes({ cues: globalSubtitles, effectiveDuration, title, setting, characterId, characterName: character?.name ?? characterId, intensity, options: { motionIntensity, autoTransitions, cameraMotion, gesture }, historical });
  const audioAssets = audioAsset ? [audioAsset] : [];
  // Kokoro bakes the requested speed into the WAV. Applying it again in Remotion would stretch and truncate the narration.
  const audioPlaybackRate = audioAsset?.provider === 'local-kokoro' ? 1 : (voiceSpeed ?? voiceProfile?.speed ?? 1);
  const audioTracks = audioAsset ? [{ id: makeId('audio'), name: audioAsset.name, type: 'voice' as const, assetId: audioAsset.id, source: audioAsset.dataUrl, sourceKind: 'generated' as const, volume: voiceProfile?.volume ?? 1, start: 0, end: Math.min(effectiveDuration, audioAsset.duration ?? effectiveDuration), speed: audioPlaybackRate, fadeIn: .08, fadeOut: .12, waveform: audioAsset.waveform, characterId, instanceId: scenes[0]?.elements.find((element) => element.kind === 'character')?.instanceId }] : [];
  const baseSubtitleConfig = baseProject.exportConfig.subtitleConfig ?? { showInPreview: true, burnIn: true, exportSidecar: true, maxLines: 2, fontSize: 3.8, position: 'bottom' as const, style: 'dark-box' as const };
  const nextSubtitleConfig: SubtitleConfig = { ...baseSubtitleConfig, maxLines: 2, style: subtitleStyle ?? baseSubtitleConfig.style, position: subtitlePosition ?? baseSubtitleConfig.position };
  const series = historical ? 'La historia constitucional de Colombia, contada en orden' : 'Polihumanos IA Video';
  const episode = historical ? 'Episodio 1 · Antes de la Constitución nacional' : 'Primer video editable';
  const sources = historical ? Array.from(new Set([...(baseProject.production?.sources ?? []), historicalEpisodeSource])) : baseProject.production?.sources;
  return { ...baseProject, schemaVersion: '0.4.0', id: makeId('ai-video'), name: title, series, episode, description: historical ? `Video histórico interno generado localmente a partir del guion exacto. Fuente principal: ${historicalEpisodeSource}` : `Video generado localmente a partir de: ${script}`, format: format as FormatPreset, resolution: formatResolution[format], fps: 30, duration: effectiveDuration, scenes, assets: [], mediaAssets: [], audioAssets, audioTracks, subtitles: globalSubtitles, scriptSource: script, exportConfig: { ...baseProject.exportConfig, format: 'mp4', includeAudio: true, includeSubtitles: true, subtitleConfig: nextSubtitleConfig }, production: { status: 'in-production', platform: 'Revisión local', sources }, status: 'editing', createdAt: now, updatedAt: now };
};

export const isDirectedAIVideoProject = (project: Project): boolean => (project.series === 'Polihumanos IA Video' || project.series === 'La historia constitucional de Colombia, contada en orden') && project.audioAssets.some((asset) => asset.provider === 'local-kokoro');

export const aiVideoResolution = (format: AIVideoFormat): string => {
  const resolution = formatResolution[format];
  return `${resolution.width}×${resolution.height}`;
};
