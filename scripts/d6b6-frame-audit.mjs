import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';

const root = resolve(process.cwd());
const artifactRoot = resolve(root, process.env.POLIHUMANOS_D6B6_OUTPUT || 'output/phase6b6-acceptance-final3');

const decodePng = (file) => {
  const bytes = readFileSync(file);
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const chunks = [];
  while (offset + 8 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    const payload = bytes.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    if (type === 'IHDR') {
      width = payload.readUInt32BE(0);
      height = payload.readUInt32BE(4);
      if (payload[8] !== 8 || ![2, 6].includes(payload[9])) throw new Error('PNG no soportado: ' + file);
      colorType = payload[9];
    } else if (type === 'IDAT') chunks.push(payload);
    else if (type === 'IEND') break;
  }
  const channels = colorType === 6 ? 4 : 3;
  const rowBytes = width * channels;
  const raw = inflateSync(Buffer.concat(chunks));
  let cursor = 0;
  let previous = new Uint8Array(rowBytes);
  let sum = 0;
  let dark = 0;
  const pixels = width * height;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[cursor++];
    const row = new Uint8Array(raw.subarray(cursor, cursor + rowBytes));
    cursor += rowBytes;
    for (let x = 0; x < rowBytes; x += 1) {
      const left = x >= channels ? row[x - channels] : 0;
      const up = previous[x] || 0;
      const upLeft = x >= channels ? previous[x - channels] || 0 : 0;
      if (filter === 1) row[x] = (row[x] + left) & 255;
      else if (filter === 2) row[x] = (row[x] + up) & 255;
      else if (filter === 3) row[x] = (row[x] + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        row[x] = (row[x] + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft)) & 255;
      } else if (filter !== 0) throw new Error('Filtro PNG no soportado: ' + filter);
    }
    for (let x = 0; x < width; x += 1) {
      const index = x * channels;
      const luminance = (.2126 * row[index] + .7152 * row[index + 1] + .0722 * row[index + 2]) / 255;
      sum += luminance;
      if (luminance < .03) dark += 1;
    }
    previous = row;
  }
  const meanLuminance = sum / Math.max(1, pixels);
  const darkPixelRatio = dark / Math.max(1, pixels);
  return { width, height, meanLuminance: Number(meanLuminance.toFixed(5)), darkPixelRatio: Number(darkPixelRatio.toFixed(5)), blackLike: meanLuminance < .01 && darkPixelRatio > .98 };
};

const results = [];
for (const caseDir of readdirSync(artifactRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name !== 'browser-preview' && entry.name !== 'browser-preview-v2' && entry.name !== 'browser-preview-v3' && entry.name !== 'browser-preview-v4')) {
  const dir = join(artifactRoot, caseDir.name);
  const frames = readdirSync(dir).filter((file) => file.startsWith('render-') && file.endsWith('.png')).sort();
  const samples = frames.map((file) => ({ file, metrics: decodePng(join(dir, file)) }));
  const blackLike = samples.filter((item) => item.metrics.blackLike).map((item) => item.file);
  results.push({ caseId: caseDir.name, sampledFrames: samples.length, samples, blackLikeFrames: blackLike, unexpectedBlackCandidates: blackLike.filter((file) => !file.includes('scene-1-start')) });
}
const report = { generatedAt: new Date().toISOString(), method: 'Deterministic PNG luminance scan of all representative Remotion frames; not a full frame-by-frame decoder scan.', threshold: { meanLuminance: .01, darkPixelRatio: .98 }, ffmpegBlackdetect: { available: false, reason: 'La build local de FFmpeg de Remotion no incluye el filtro blackdetect.' }, cases: results };
writeFileSync(join(artifactRoot, 'sampled-black-scan.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
for (const item of results) {
  const path = join(artifactRoot, item.caseId, 'validation-result.json');
  const validation = JSON.parse(readFileSync(path, 'utf8'));
  validation.blackFrameScan = { filterAvailable: false, limitation: 'blackdetect no está disponible en el FFmpeg local', sampledFrameScan: { sampledFrames: item.sampledFrames, blackLikeFrames: item.blackLikeFrames, unexpectedBlackCandidates: item.unexpectedBlackCandidates, report: 'sampled-black-scan.json' } };
  writeFileSync(path, JSON.stringify(validation, null, 2) + '\n', 'utf8');
}
const files = [];
const walk = (directory) => readdirSync(directory, { withFileTypes: true }).forEach((entry) => { const path = join(directory, entry.name); if (entry.isDirectory()) walk(path); else if (entry.name !== 'sha256-manifest.json') files.push(path); });
walk(artifactRoot);
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
writeFileSync(join(artifactRoot, 'sha256-manifest.json'), JSON.stringify(files.sort().map((file) => ({ path: file.slice(artifactRoot.length + 1).replaceAll('\\\\', '/'), sizeBytes: statSync(file).size, sha256: sha(file) })), null, 2) + '\n', 'utf8');
console.log(JSON.stringify(report, null, 2));

