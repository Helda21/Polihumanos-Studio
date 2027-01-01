import { describe, expect, it } from 'vitest';
import { fitTextSize, wrapText } from './typography';

describe('editor typography helpers', () => {
  it('wraps long copy without ellipsis or loss', () => {
    const text = 'Toda persona tiene derecho a presentar peticiones respetuosas.';
    const lines = wrapText(text, 22);
    expect(lines.join(' ')).toBe(text);
    expect(lines.every((line) => line.length <= 22 || !line.includes(' '))).toBe(true);
  });

  it('reduces font size for a long line', () => {
    expect(fitTextSize('Texto breve', 4, 20)).toBe(4);
    expect(fitTextSize('Respuesta constitucional', 4, 10)).toBeLessThan(4);
  });
});
