import { describe, expect, it } from 'vitest';
import { buildAlignedSubtitleCues, buildTimedSubtitleCues, fitSubtitleLayout, snapSubtitleCuesToFrames, splitNarrationIntoChunks } from './subtitleTiming';

describe('professional subtitle timing', () => {
  const script = 'Hola, soy Poli. Hoy quiero hablarte de algo sencillo pero importante: participar también es informarse. Cuando hacemos una pregunta, escuchamos a los demás y cuidamos las decisiones comunes.';

  it('splits at readable boundaries without losing words or accents', () => {
    const chunks = splitNarrationIntoChunks(script);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.join(' ')).toBe(script);
    expect(chunks.some((chunk) => chunk.includes('también'))).toBe(true);
  });

  it('creates contiguous cues that end exactly with the real audio', () => {
    const cues = buildTimedSubtitleCues(script, 16.42);
    expect(cues.length).toBeGreaterThan(2);
    expect(cues[0].start).toBe(0);
    expect(cues.at(-1)?.end).toBeCloseTo(16.42, 4);
    expect(cues.every((cue, index) => index === 0 || cue.start === cues[index - 1].end)).toBe(true);
    expect(cues.map((cue) => cue.text).join(' ')).toBe(script);
  });

  it('prefers sentence and punctuation boundaries before forcing a word block', () => {
    const chunks = splitNarrationIntoChunks('Hola, soy Poli. Hoy quiero hablarte de algo sencillo pero importante: participar también es informarse.');
    expect(chunks).toEqual(['Hola, soy Poli.', 'Hoy quiero hablarte de algo sencillo pero importante:', 'participar también es informarse.']);
    expect(chunks.join(' ')).toBe('Hola, soy Poli. Hoy quiero hablarte de algo sencillo pero importante: participar también es informarse.');
  });

  it('uses measured phrase durations instead of uniform timing', () => {
    const cues = buildAlignedSubtitleCues('Hola, soy Poli. Hoy quiero aprender. Y después cerrar.', 10, [1, 4, 2]);
    expect(cues).toHaveLength(3);
    expect(cues[0].end).toBeCloseTo(10 / 7, 3);
    expect(cues[1].start).toBe(cues[0].end);
    expect(cues[1].end).toBeCloseTo(50 / 7, 3);
    expect(cues.at(-1)?.end).toBe(10);
    expect(cues.map((cue) => cue.text).join(' ')).toBe('Hola, soy Poli. Hoy quiero aprender. Y después cerrar.');
  });

  it('keeps the historical episode in readable phrase units without orphan tails', () => {
    const historicalScript = '¿La historia constitucional de Colombia empezó con la Constitución de 1991? No. Para entenderla, tenemos que retroceder hasta 1811. Ese año, la Provincia de Cundinamarca sancionó su propia Constitución y la reformó en 1812. Antioquia y Cartagena también aprobaron sus textos constitucionales en 1812. Después, en 1815, hubo constituciones provinciales en Antioquia, Neiva y Mariquita. Eran documentos locales, anteriores a la Constitución republicana de Cúcuta de 1821. Por eso, el comienzo de esta historia no fue un solo documento. Fueron varias provincias preguntándose cómo organizar el poder y gobernarse. En el próximo episodio llegaremos a 1821 y veremos qué cambió con la Constitución de Cúcuta.';
    const chunks = splitNarrationIntoChunks(historicalScript, 9, true);
    expect(chunks).toEqual([
      '¿La historia constitucional de Colombia empezó con la Constitución de 1991?',
      'No.',
      'Para entenderla, tenemos que retroceder hasta 1811.',
      'Ese año, la Provincia de Cundinamarca sancionó su propia Constitución y la reformó en 1812.',
      'Antioquia y Cartagena también aprobaron sus textos constitucionales en 1812.',
      'Después, en 1815, hubo constituciones provinciales en Antioquia, Neiva y Mariquita.',
      'Eran documentos locales, anteriores a la Constitución republicana de Cúcuta de 1821.',
      'Por eso, el comienzo de esta historia no fue un solo documento.',
      'Fueron varias provincias preguntándose cómo organizar el poder y gobernarse.',
      'En el próximo episodio llegaremos a 1821 y veremos qué cambió con la Constitución de Cúcuta.',
    ]);
    expect(chunks.join(' ')).toBe(historicalScript);
    expect(chunks.some((chunk) => /^(?:1812\.|Neiva y Mariquita\.|gobernarse\.)$/u.test(chunk))).toBe(false);
  });

  it('snaps internal cue boundaries to 30 FPS and preserves the exact audio end', () => {
    const cues = buildTimedSubtitleCues('Primera frase. Segunda frase con información. Cierre final.', 10.07);
    const snapped = snapSubtitleCuesToFrames(cues, 10.07, 30);
    expect(snapped[0].start).toBe(0);
    expect(snapped.at(-1)?.end).toBe(10.07);
    expect(snapped.every((cue, index) => index === 0 || cue.start === snapped[index - 1].end)).toBe(true);
    expect(snapped.slice(0, -1).every((cue) => Math.abs(cue.end * 30 - Math.round(cue.end * 30)) < 1e-8)).toBe(true);
  });

  it('rejects invalid measured durations without producing invalid cue times', () => {
    const cues = buildAlignedSubtitleCues('Una frase. Otra frase. Cierre.', 0, [Number.NaN, -1, Number.POSITIVE_INFINITY]);
    expect(cues.length).toBe(3);
    expect(cues.every((cue) => Number.isFinite(cue.start) && Number.isFinite(cue.end) && cue.start >= 0 && cue.end > cue.start)).toBe(true);
    expect(cues.at(-1)?.end).toBe(.2);
  });

  it('fits measured text to at most two lines without an ellipsis', () => {
    const layout = fitSubtitleLayout('participar también es informarse, escuchar y cuidar las decisiones comunes', 4.2, 84, 2);
    expect(layout.lines.length).toBeLessThanOrEqual(2);
    expect(layout.lines.join(' ')).toBe('participar también es informarse, escuchar y cuidar las decisiones comunes');
    expect(layout.lines.join(' ')).not.toContain('…');
  });
});
