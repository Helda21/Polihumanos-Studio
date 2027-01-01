import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const outputDir = path.resolve('output');
const frames = [0, 60, 180, 360, 660, 900, 1080, 1250];
const input = path.join(outputDir, 'polihumanos-episode-001-full.mp4');
const ffmpeg = process.platform === 'win32' ? path.resolve('node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe') : 'ffmpeg';
await mkdir(outputDir, { recursive: true });

for (const frame of frames) {
  const output = path.join(outputDir, `episode-001-frame-${frame}.png`);
  execFileSync(ffmpeg, ['-y', '-ss', `${frame / 30}`, '-i', input, '-frames:v', '1', '-q:v', '2', output], { stdio: 'inherit' });
}

const tileWidth = 240;
const tileHeight = 427;
const columns = 3;
const rows = Math.ceil(frames.length / columns);
const images = await Promise.all(frames.map(async (frame, index) => {
  const data = (await readFile(path.join(outputDir, `episode-001-frame-${frame}.png`))).toString('base64');
  const x = (index % columns) * tileWidth;
  const y = Math.floor(index / columns) * (tileHeight + 28);
  return `<g transform="translate(${x}, ${y})"><rect width="${tileWidth}" height="${tileHeight}" rx="5" fill="#111820"/><image href="data:image/png;base64,${data}" width="${tileWidth}" height="${tileHeight}" preserveAspectRatio="xMidYMid slice"/><text x="8" y="${tileHeight + 18}" fill="#e7edf2" font-family="monospace" font-size="11">frame ${frame}</text></g>`;
}));
const mosaic = `<svg xmlns="http://www.w3.org/2000/svg" width="${columns * tileWidth}" height="${rows * (tileHeight + 28)}" viewBox="0 0 ${columns * tileWidth} ${rows * (tileHeight + 28)}"><rect width="100%" height="100%" fill="#0d1117"/>${images.join('')}</svg>`;
await writeFile(path.join(outputDir, 'episode-001-mosaic.svg'), mosaic, 'utf8');
console.log(`Rendered ${frames.length} stills and mosaic to ${outputDir}`);
