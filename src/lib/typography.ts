export function wrapText(text: string, maxChars: number): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const words = normalized.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxChars || !line) line = next;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

export function fitTextSize(text: string, baseSize: number, maxChars: number): number {
  const longestLine = wrapText(text, maxChars).reduce((max, line) => Math.max(max, line.length), 0);
  return Math.max(2.5, Math.min(baseSize, baseSize * (maxChars / Math.max(maxChars, longestLine))));
}

export function normalizeText(text: string): string {
  return text.toLocaleLowerCase().replace(/[\s\n]+/g, ' ').trim();
}
