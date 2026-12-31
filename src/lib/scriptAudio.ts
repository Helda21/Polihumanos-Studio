import type { SceneSetting } from '../types/project';

export interface ScriptSegment {
  id: string;
  speaker: string;
  text: string;
  line: number;
}

export interface StructuredScriptScene {
  id: string;
  number: number;
  title: string;
  setting: SceneSetting;
  participants: string[];
  lines: ScriptSegment[];
  startLine: number;
}

export interface StructuredScript {
  parser: 'deterministic';
  scenes: StructuredScriptScene[];
  source: string;
}

const speakerPattern = /^\s*([A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ0-9 _.-]{1,39})\s*:\s*(.*)$/i;

export function parseVoiceScript(source: string): ScriptSegment[] {
  const segments: ScriptSegment[] = [];
  let current: ScriptSegment | null = null;
  source.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line) return;
    const match = speakerPattern.exec(line);
    if (match) {
      if (current) segments.push({ ...current, text: current.text.trim() });
      current = { id: `script-${segments.length + 1}`, speaker: match[1].trim().toUpperCase(), text: match[2].trim(), line: index + 1 };
    } else if (current) {
      current.text = `${current.text} ${line}`.trim();
    } else {
      current = { id: `script-${segments.length + 1}`, speaker: 'NARRADOR', text: line, line: index + 1 };
    }
  });
  const finalSegment = current as ScriptSegment | null;
  if (finalSegment !== null) segments.push({ id: finalSegment.id, speaker: finalSegment.speaker, text: finalSegment.text.trim(), line: finalSegment.line });
  return segments.filter((segment) => segment.text.length > 0);
}

const settingFromText = (value: string): SceneSetting => {
  const normalized = value.toLocaleLowerCase('es');
  if (/tribunal|juzgado|audiencia/.test(normalized)) return 'tribunal';
  if (/calle|plaza|barrio|exterior/.test(normalized)) return 'street';
  if (/universidad|aula|clase/.test(normalized)) return 'university';
  if (/parque|jard[ií]n/.test(normalized)) return 'park';
  if (/casa|hogar|sala/.test(normalized)) return 'home';
  if (/congreso|senado|c[aá]mara/.test(normalized)) return 'congress';
  if (/noticia|redacci[oó]n|estudio/.test(normalized)) return 'newsroom';
  return 'office';
};

const sceneHeaderPattern = /^\s*(?:ESCENA|SCENE)\s*(\d+)?\s*(?:[-:.]\s*)?(.*)$/i;
const sceneMetaPattern = /^\s*(?:LUGAR|ESCENARIO|SETTING|PERSONAJES|PERSONAJES|PARTICIPANTES)\s*:\s*(.+)$/i;

export function parseStructuredScript(source: string): StructuredScript {
  const lines = source.split(/\r?\n/);
  const scenes: StructuredScriptScene[] = [];
  let current: StructuredScriptScene | null = null;
  let currentSegment: ScriptSegment | null = null;
  let fallbackLine = 0;

  const flushSegment = () => {
    if (currentSegment && current) {
      current.lines.push({ ...currentSegment, text: currentSegment.text.trim() });
      currentSegment = null;
    }
  };
  const flushScene = () => {
    flushSegment();
    if (current && current.lines.length) {
      current.participants = [...new Set([...current.participants, ...current.lines.map((line) => line.speaker)])];
      scenes.push(current);
    }
    current = null;
  };
  const ensureScene = (lineNumber: number) => {
    if (!current) {
      fallbackLine += 1;
      current = { id: `structured-scene-${scenes.length + 1}`, number: scenes.length + 1, title: `Escena ${scenes.length + 1}`, setting: 'office', participants: [], lines: [], startLine: lineNumber };
    }
  };

  lines.forEach((raw, index) => {
    const lineNumber = index + 1;
    const line = raw.trim();
    if (!line) return;
    const header = sceneHeaderPattern.exec(line);
    if (header) {
      flushScene();
      current = { id: `structured-scene-${scenes.length + 1}`, number: Number(header[1]) || scenes.length + 1, title: header[2].trim() || `Escena ${scenes.length + 1}`, setting: 'office', participants: [], lines: [], startLine: lineNumber };
      return;
    }
    const metadata = sceneMetaPattern.exec(line);
    if (metadata) {
      ensureScene(lineNumber);
      const scene = current;
      if (!scene) return;
      const key = metadata[0].split(':')[0].trim().toLocaleLowerCase('es');
      if (/lugar|escenario|setting/.test(key)) scene.setting = settingFromText(metadata[1]);
      else scene.participants = metadata[1].split(/[,;|]/).map((name) => name.trim().toUpperCase()).filter(Boolean);
      return;
    }
    ensureScene(lineNumber);
    const scene = current;
    if (!scene) return;
    const speaker = speakerPattern.exec(line);
    if (speaker) {
      flushSegment();
      currentSegment = { id: `${scene.id}-line-${scene.lines.length + 1}`, speaker: speaker[1].trim().toUpperCase(), text: speaker[2].trim(), line: lineNumber };
    } else if (currentSegment) {
      currentSegment.text = `${currentSegment.text} ${line}`.trim();
    } else {
      currentSegment = { id: `${scene.id}-line-${scene.lines.length + 1}`, speaker: 'NARRADOR', text: line, line: lineNumber };
    }
    if (scene.setting === 'office') scene.setting = settingFromText(line);
  });
  flushScene();

  if (!scenes.length) {
    return { parser: 'deterministic', source, scenes: [{ id: 'structured-scene-1', number: 1, title: 'Escena 1', setting: 'office', participants: ['NARRADOR'], lines: [{ id: 'structured-scene-1-line-1', speaker: 'NARRADOR', text: source.trim(), line: 1 }], startLine: 1 }] };
  }
  return { parser: 'deterministic', source, scenes: scenes.map((scene, index) => ({ ...scene, number: index + 1 })) };
}

export function applyPronunciationDictionary(text: string, dictionary: Record<string, string> = {}): string {
  return Object.entries(dictionary).sort(([left], [right]) => right.length - left.length).reduce((result, [source, replacement]) => source ? result.split(source).join(replacement) : result, text);
}

export function normalizeNarrationText(text: string, dictionary: Record<string, string> = {}): string {
  return applyPronunciationDictionary(text, dictionary)
    .replace(/\bArt\.\s*(\d+)\b/gi, 'Artículo $1')
    .replace(/\bDr\.\s*/gi, 'Doctor ')
    .replace(/\bDra\.\s*/gi, 'Doctora ')
    .replace(/\bSr\.\s*/gi, 'Señor ')
    .replace(/\bSra\.\s*/gi, 'Señora ')
    .replace(/\s+/g, ' ')
    .trim();
}
