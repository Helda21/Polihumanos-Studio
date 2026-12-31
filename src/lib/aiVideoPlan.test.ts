import { describe, expect, it } from 'vitest';
import { aiVideoResolution, buildAIVideoProject, extractNarrationFromPrompt, getAIVideoDirectionProfile, historicalEpisodeNarration, historicalEpisodeSource, historicalEpisodeTitle, isDirectedAIVideoProject, isHistoricalEpisode, parseAIVideoPrompt } from './aiVideoPlan';
import { demoProject } from '../data/demoProject';
import type { AudioAsset } from '../types/project';

describe('AI video plan', () => {
  const defaults = { characterId: 'poli' as const, setting: 'office' as const, format: 'vertical' as const, duration: 15 };
  const participation = 'participaci\u00f3n ciudadana';

  it('interprets a Spanish prompt without an external provider', () => {
    const plan = parseAIVideoPrompt(`Genera un video vertical de 15 segundos sobre ${participation} con Poli en la universidad.`, defaults);
    expect(plan).toMatchObject({ format: 'vertical', duration: 15, characterId: 'poli', setting: 'university' });
    expect(plan.script).toContain(participation);
  });

  it('turns the historical production brief into a reusable episode recipe', () => {
    const prompt = `Crea un video vertical 9:16 para la serie historica de Polihumanos.\n\nNARRACION EXACTA\n${historicalEpisodeNarration}\n\nSUBTITULOS\nIncluye todo el texto y sincronizalo con la voz.`;
    const plan = parseAIVideoPrompt(prompt, defaults);
    expect(extractNarrationFromPrompt(prompt)).toBe(historicalEpisodeNarration);
    expect(plan).toMatchObject({ title: historicalEpisodeTitle, script: historicalEpisodeNarration, format: 'vertical', characterId: 'poli', setting: 'congress' });
    expect(getAIVideoDirectionProfile(plan.script)).toBe('historical-constitution-ep1');
  });

  it('selects the historical recipe from a topic without requiring the manual script', () => {
    const plan = parseAIVideoPrompt('Crea un episodio sobre la historia constitucional de Colombia antes de la Constitucion nacional en formato vertical.', defaults);
    expect(plan.script).toBe(historicalEpisodeNarration);
    expect(plan.title).toBe(historicalEpisodeTitle);
    expect(getAIVideoDirectionProfile(plan.script)).toBe('historical-constitution-ep1');
  });

  it('keeps the requested format resolution explicit', () => {
    expect(aiVideoResolution('vertical')).toBe('1080\u00d71920');
    expect(aiVideoResolution('horizontal')).toBe('1920\u00d71080');
    expect(aiVideoResolution('square')).toBe('1080\u00d71080'.replace('1920', '1080'));
  });

  it('builds an editable directed project with multiple scenes and optional real audio', () => {
    const project = buildAIVideoProject({ ...defaults, baseProject: demoProject, title: 'Participaci\u00f3n ciudadana', script: 'Una idea clara sobre participar. Hacer preguntas ayuda a informarse y cuidar las decisiones comunes.', format: 'vertical', duration: 15 });
    expect(project.resolution).toEqual({ width: 1080, height: 1920 });
    expect(project.duration).toBe(15);
    expect(project.scenes.length).toBeGreaterThan(1);
    expect(project.scenes.every((scene) => scene.subtitles.length === 1)).toBe(true);
    expect(project.scenes.some((scene) => scene.elements.some((element) => element.kind === 'character' && element.assetId === 'poli'))).toBe(true);
    expect(project.scenes.some((scene) => scene.elements.some((element) => element.kind === 'object'))).toBe(true);
    expect(project.audioTracks).toHaveLength(0);
  });

  it('extends directed scenes to the real audio duration without changing the original script', () => {
    const audioAsset: AudioAsset = { id: 'audio-real', name: 'Voz real', kind: 'voice', mimeType: 'audio/wav', dataUrl: 'data:audio/wav;base64,AA==', duration: 16.4, source: 'generated', createdAt: new Date().toISOString(), text: 'Texto original', silent: false, provider: 'local-kokoro' };
    const project = buildAIVideoProject({ ...defaults, baseProject: demoProject, title: 'Prueba', script: 'Texto original. Una pregunta abre la conversación y permite informarse.', format: 'vertical', duration: 15, audioAsset, voiceSpeed: .96 });
    expect(project.duration).toBeCloseTo(16.65, 2);
    expect(project.scenes.reduce((sum, scene) => sum + scene.duration, 0)).toBeCloseTo(16.65, 2);
    expect(project.subtitles.at(-1)?.end).toBeCloseTo(16.4, 2);
    expect(project.audioTracks[0].end).toBeCloseTo(16.4, 2);
    expect(project.audioTracks[0].speed).toBe(1);
    expect(project.audioAssets[0].text).toBe('Texto original');
    expect(project.scenes.some((scene) => scene.transition === 'slide' || scene.transition === 'wipe')).toBe(true);
    expect(isDirectedAIVideoProject(project)).toBe(true);
  });

  it('keeps one script source, phrase-aligned cue coverage and varied purposeful motions', () => {
    const script = 'Hola, soy Poli. Hoy quiero informarte. Cuando preguntamos, cuidamos las decisiones comunes.';
    const audioAsset: AudioAsset = { id: 'audio-aligned', name: 'Voz alineada', kind: 'voice', mimeType: 'audio/wav', dataUrl: 'data:audio/wav;base64,AA==', duration: 10, source: 'generated', createdAt: new Date().toISOString(), text: script, silent: false, provider: 'local-kokoro' };
    const project = buildAIVideoProject({ ...defaults, baseProject: demoProject, title: 'Alineación', script, format: 'vertical', duration: 15, audioAsset, subtitlePhraseDurations: [1, 4, 2] });
    expect(project.scriptSource).toBe(script);
    expect(project.audioAssets[0].text).toBe(script);
    expect(project.subtitles.map((cue) => cue.text).join(' ')).toBe(script);
    expect(project.subtitles[0].end).toBeCloseTo(10 / 7, 2);
    expect(new Set(project.scenes.flatMap((scene) => scene.elements).filter((element) => element.kind === 'character').map((element) => element.motion)).size).toBeGreaterThan(2);
    expect(project.scenes.every((scene) => scene.elements.filter((element) => element.kind === 'text').every((element) => !project.subtitles.some((cue) => cue.text === element.text)))).toBe(true);
  });

  it('builds a source-attributed historical direction without duplicating subtitle text', () => {
    const script = '\u00bfLa historia constitucional de Colombia empez\u00f3 con la Constituci\u00f3n de 1991? No. Para entenderla, tenemos que retroceder hasta 1811. Ese a\u00f1o, la Provincia de Cundinamarca sancion\u00f3 su propia Constituci\u00f3n y la reform\u00f3 en 1812. Antioquia y Cartagena tambi\u00e9n aprobaron sus textos constitucionales en 1812. Despu\u00e9s, en 1815, hubo constituciones provinciales en Antioquia, Neiva y Mariquita. Eran documentos locales, anteriores a la Constituci\u00f3n republicana de C\u00facuta de 1821. Por eso, el comienzo de esta historia no fue un solo documento. Fueron varias provincias pregunt\u00e1ndose c\u00f3mo organizar el poder y gobernarse. En el pr\u00f3ximo episodio llegaremos a 1821 y veremos qu\u00e9 cambi\u00f3 con la Constituci\u00f3n de C\u00facuta.';
    const audioAsset: AudioAsset = { id: 'audio-history', name: 'Historia constitucional', kind: 'voice', mimeType: 'audio/wav', dataUrl: 'data:audio/wav;base64,AA==', duration: 40, source: 'generated', createdAt: new Date().toISOString(), text: script, silent: false, provider: 'local-kokoro' };
    expect(isHistoricalEpisode(script)).toBe(true);
    const project = buildAIVideoProject({ ...defaults, baseProject: demoProject, title: 'Antes de la Constituci\u00f3n nacional', script, characterId: 'poli', setting: 'congress', format: 'vertical', duration: 40, audioAsset, subtitlePhraseDurations: [4, 1, 4, 5, 5, 5, 5, 4, 4, 4] });
    expect(project.series).toBe('La historia constitucional de Colombia, contada en orden');
    expect(project.episode).toBe('Episodio 1 \u00b7 Antes de la Constituci\u00f3n nacional');
    expect(project.production?.sources).toContain(historicalEpisodeSource);
    expect(isDirectedAIVideoProject(project)).toBe(true);
    expect(project.subtitles.map((cue) => cue.text).join(' ')).toBe(script);
    expect(project.scenes.some((scene) => scene.elements.some((element) => element.name === 'L\u00ednea temporal hist\u00f3rica'))).toBe(true);
    expect(project.scenes.flatMap((scene) => scene.elements).every((element) => !/ILUSTRACION ESQUEMATICA|DOCUMENTO AUTENTICO|MAPA ESQUEMATICO/u.test(element.text ?? ''))).toBe(true);
    const visualCopy = (scene: typeof project.scenes[number]) => scene.elements.find((element) => element.name === 'Direcci\u00f3n visual')?.text ?? '';
    expect(visualCopy(project.scenes.find((scene) => (scene.narration ?? '').includes('Cundinamarca'))!)).toContain('Cundinamarca');
    expect(visualCopy(project.scenes.find((scene) => (scene.narration ?? '').includes('Antioquia y Cartagena'))!)).toContain('Cartagena');
    expect(visualCopy(project.scenes.find((scene) => (scene.narration ?? '').includes('1815'))!)).toContain('1815');
    const cundinamarcaScene = project.scenes.find((scene) => (scene.narration ?? '').includes('Cundinamarca'))!;
    expect(cundinamarcaScene.elements.filter((element) => element.name.startsWith('Provincia ')).map((element) => element.text)).toEqual(['CUNDINAMARCA']);
    const antioquiaCartagenaScene = project.scenes.find((scene) => (scene.narration ?? '').includes('Antioquia y Cartagena'))!;
    expect(antioquiaCartagenaScene.elements.filter((element) => element.name.startsWith('Provincia ')).map((element) => element.text)).toEqual(['ANTIOQUIA', 'CARTAGENA']);
    expect(project.scenes.flatMap((scene) => scene.elements).filter((element) => element.kind === 'object').every((element) => element.assetId !== 'constitution')).toBe(true);
    expect(project.scenes.flatMap((scene) => scene.elements).filter((element) => element.kind === 'text').every((element) => !project.subtitles.some((cue) => cue.text === element.text))).toBe(true);
    expect(new Set(project.scenes.map((scene) => scene.setting)).size).toBeGreaterThan(1);
    expect(project.scenes.map((scene) => scene.narration)).toEqual(project.subtitles.map((cue) => cue.text));
    const noScene = project.scenes.find((scene) => scene.narration === 'No.')!;
    expect(visualCopy(noScene)).toBe('Respuesta: no');
    const localDocumentsScene = project.scenes.find((scene) => (scene.narration ?? '').includes('Eran documentos locales'))!;
    expect(visualCopy(localDocumentsScene)).toContain('Documentos locales');
    expect(localDocumentsScene.setting).toBe('office');
    const singleDocumentScene = project.scenes.find((scene) => (scene.narration ?? '').includes('no fue un solo documento'))!;
    expect(visualCopy(singleDocumentScene)).toContain('No fue un solo documento');
    const provincesScene = project.scenes.find((scene) => (scene.narration ?? '').includes('Fueron varias provincias'))!;
    expect(visualCopy(provincesScene)).toContain('Varias provincias');
    expect(visualCopy(provincesScene)).not.toContain('Próximo episodio');
    expect(provincesScene.elements.some((element) => element.kind === 'object' && element.assetId === 'power')).toBe(true);
    expect(provincesScene.elements.find((element) => element.kind === 'object' && element.assetId === 'power')?.x).toBe(23);
    expect(project.scenes.find((scene) => (scene.narration ?? '').includes('Cundinamarca'))?.setting).toBe('tribunal');
    expect(project.scenes.find((scene) => (scene.narration ?? '').includes('Antioquia y Cartagena'))?.setting).toBe('street');
    expect(project.scenes.find((scene) => (scene.narration ?? '').includes('1815'))?.setting).toBe('university');
  });

  it('shortens the directed scene to a shorter real voice instead of adding trailing silence', () => {
    const audioAsset: AudioAsset = { id: 'audio-short', name: 'Voz corta', kind: 'voice', mimeType: 'audio/wav', dataUrl: 'data:audio/wav;base64,AA==', duration: 7.76, source: 'generated', createdAt: new Date().toISOString(), text: 'Texto breve', silent: false };
    const project = buildAIVideoProject({ ...defaults, baseProject: demoProject, title: 'Prueba corta', script: 'Texto breve', format: 'vertical', duration: 15, audioAsset });
    expect(project.duration).toBeCloseTo(8.01, 2);
    expect(project.scenes.at(-1)?.duration).toBeGreaterThan(.2);
    expect(project.subtitles.at(-1)?.end).toBeCloseTo(7.76, 2);
    expect(project.audioTracks[0].end).toBeCloseTo(7.76, 2);
  });

  it('applies explicit direction controls without losing editable layers', () => {
    const project = buildAIVideoProject({ ...defaults, baseProject: demoProject, title: 'Control', script: 'Preguntar y explicar con claridad.', format: 'vertical', duration: 8, motionIntensity: 'dynamic', cameraMotion: 'pan-right', gesture: 'point', autoTransitions: false, subtitleStyle: 'highlight', subtitlePosition: 'top' });
    expect(project.exportConfig.subtitleConfig).toMatchObject({ maxLines: 2, style: 'highlight', position: 'top' });
    expect(project.scenes.every((scene) => scene.transition === 'cut')).toBe(true);
    expect(project.scenes.every((scene) => scene.cameraConfig?.motion === 'pan-right')).toBe(true);
    expect(project.scenes.flatMap((scene) => scene.elements).filter((element) => element.kind === 'character').every((element) => element.motion === 'point')).toBe(true);
  });

  it('derives contextual expressions and bubble copy from the narration', () => {
    const script = 'Hola, soy Poli. \u00bfQu\u00e9 podemos hacer para participar mejor? Esto es sorprendente y cambia nuestra forma de pensar. Ahora reflexionemos sobre esta decisi\u00f3n.';
    const project = buildAIVideoProject({ ...defaults, baseProject: demoProject, title: 'Direcci\u00f3n contextual', script, format: 'vertical', duration: 12 });
    const question = project.scenes.find((scene) => scene.narration?.includes('\u00bfQu\u00e9 podemos hacer'))!;
    const surprise = project.scenes.find((scene) => scene.narration?.includes('sorprendente'))!;
    const reflection = project.scenes.find((scene) => scene.narration?.includes('reflexionemos'))!;
    expect(question.elements.find((element) => element.kind === 'character')?.expression).toBe('curious');
    expect(question.elements.find((element) => element.assetId === 'speech')?.text).toContain('\u00bfQu\u00e9 podemos hacer');
    expect(surprise.elements.find((element) => element.kind === 'character')).toMatchObject({ expression: 'surprised', motion: 'surprise' });
    expect(surprise.elements.find((element) => element.assetId === 'speech')?.text).toContain('Atenci');
    expect(reflection.elements.find((element) => element.kind === 'character')).toMatchObject({ expression: 'reflective', motion: 'think' });
    expect(reflection.elements.find((element) => element.assetId === 'speech')?.text).toContain('Pensemos');
  });
});
