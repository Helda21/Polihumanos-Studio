import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { chromium } from 'playwright';
const { remotionBinaries } = await import('./audio-analysis.mjs');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const artifactRoot = resolve(root, process.env.POLIHUMANOS_D6B6_OUTPUT || 'output/phase6b6-acceptance-final3');
const baseURL = process.env.POLIHUMANOS_D6B6_BASE_URL || 'http://127.0.0.1:5173';
const storageKey = 'polihumanos-studio-state-v0.4';
const previewSelector = process.env.POLIHUMANOS_PREVIEW_SELECTOR || 'svg.scene-art';
const threshold = { meanAbsoluteRgb: .15, p95AbsoluteRgb: .4, maxFractionAbovePointOne: .35 };

const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8');
const rel = (file) => relative(root, file).replaceAll('\\', '/');
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

const decodePng = (file) => {
  const bytes = readFileSync(file);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!bytes.subarray(0, 8).equals(signature)) throw new Error('PNG inválido: ' + file);
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat = [];
  while (offset + 8 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    const payload = bytes.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    if (type === 'IHDR') {
      width = payload.readUInt32BE(0);
      height = payload.readUInt32BE(4);
      const bitDepth = payload[8];
      colorType = payload[9];
      if (bitDepth !== 8 || ![2, 6].includes(colorType)) throw new Error('PNG no soportado (bitDepth/colorType): ' + file);
    } else if (type === 'IDAT') idat.push(payload);
    else if (type === 'IEND') break;
  }
  const channels = colorType === 6 ? 4 : 3;
  const rowBytes = width * channels;
  const raw = inflateSync(Buffer.concat(idat));
  const output = new Uint8Array(width * height * 4);
  let sourceOffset = 0;
  let previous = new Uint8Array(rowBytes);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[sourceOffset++];
    const row = new Uint8Array(raw.subarray(sourceOffset, sourceOffset + rowBytes));
    sourceOffset += rowBytes;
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
        const predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        row[x] = (row[x] + predictor) & 255;
      } else if (filter !== 0) throw new Error('Filtro PNG no soportado: ' + filter);
    }
    for (let x = 0; x < width; x += 1) {
      const source = x * channels;
      const target = (y * width + x) * 4;
      output[target] = row[source];
      output[target + 1] = row[source + 1];
      output[target + 2] = row[source + 2];
      output[target + 3] = channels === 4 ? row[source + 3] : 255;
    }
    previous = row;
  }
  return { width, height, data: output };
};

const comparePng = (browserPath, renderPath) => {
  const browser = decodePng(browserPath);
  const render = decodePng(renderPath);
  const values = [];
  let sum = 0;
  let abovePointOne = 0;
  for (let y = 0; y < browser.height; y += 1) {
    const renderY = Math.min(render.height - 1, Math.round(y * (render.height - 1) / Math.max(1, browser.height - 1)));
    for (let x = 0; x < browser.width; x += 1) {
      const renderX = Math.min(render.width - 1, Math.round(x * (render.width - 1) / Math.max(1, browser.width - 1)));
      const a = (y * browser.width + x) * 4;
      const b = (renderY * render.width + renderX) * 4;
      const diff = (Math.abs(browser.data[a] - render.data[b]) + Math.abs(browser.data[a + 1] - render.data[b + 1]) + Math.abs(browser.data[a + 2] - render.data[b + 2])) / (3 * 255);
      values.push(diff);
      sum += diff;
      if (diff > .1) abovePointOne += 1;
    }
  }
  values.sort((left, right) => left - right);
  const pixels = values.length;
  const mean = sum / Math.max(1, pixels);
  const p95 = values[Math.min(pixels - 1, Math.floor(pixels * .95))] || 0;
  const fraction = abovePointOne / Math.max(1, pixels);
  return { browser: { width: browser.width, height: browser.height }, render: { width: render.width, height: render.height }, meanAbsoluteRgb: Number(mean.toFixed(5)), p95AbsoluteRgb: Number(p95.toFixed(5)), fractionAbovePointOne: Number(fraction.toFixed(5)), pass: mean <= threshold.meanAbsoluteRgb && p95 <= threshold.p95AbsoluteRgb && fraction <= threshold.maxFractionAbovePointOne };
};

const waitForServer = async () => {
  try {
    const response = await fetch(baseURL);
    if (response.ok) return { child: undefined, reused: true };
  } catch {}
  const child = spawn('npm.cmd', ['run', 'dev', '--', '--host', '127.0.0.1'], { cwd: root, shell: true, windowsHide: true, stdio: 'ignore' });
  const started = Date.now();
  while (Date.now() - started < 60000) {
    try {
      const response = await fetch(baseURL);
      if (response.ok) return { child, reused: false };
    } catch {}
    await sleep(500);
  }
  child.kill();
  throw new Error('Vite no estuvo disponible en ' + baseURL);
};

const parseDisplayedTime = (text) => {
  const match = text.match(/^(\d+):(\d+)\s*\//);
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
};

const captureCase = async (browser, caseId) => {
  const caseRoot = join(artifactRoot, caseId);
  const projectPath = join(caseRoot, 'project.json');
  const validationPath = join(caseRoot, 'validation-result.json');
  const project = JSON.parse(readFileSync(projectPath, 'utf8'));
  const validation = JSON.parse(readFileSync(validationPath, 'utf8'));
  const visualVideo = join(root, 'output/fase5-audiovisual-acceptance/synthetic-poli-clip.mp4');
  const browserProject = structuredClone(project);
  const videoAsset = browserProject.mediaAssets?.find((asset) => asset.kind === 'video');
  if (videoAsset && existsSync(visualVideo)) videoAsset.dataUrl = 'data:video/mp4;base64,' + readFileSync(visualVideo).toString('base64');
  const previewRoot = join(caseRoot, 'browser-preview-v4');
  mkdirSync(previewRoot, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(({ key, project }) => {
    const raw = window.localStorage.getItem(key);
    const state = raw ? JSON.parse(raw) : { projects: [], theme: 'dark' };
    const now = new Date().toISOString();
    window.localStorage.setItem(key, JSON.stringify({ ...state, savedAt: now, origin: window.location.origin, projects: [project], currentProjectId: project.id }));
  }, { key: storageKey, project: browserProject });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.getByRole('button', { name: /^Editor audiovisual/ }).first().click();
  await page.locator(previewSelector).first().waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForTimeout(500);
  const captures = [];
  for (const sample of validation.frameSamples) {
    await page.locator('button[aria-label="Reiniciar"]').dispatchEvent('click');
    const maxHalfStep = Math.max(0, Math.floor(Math.max(0, project.duration - 1 / project.fps) * 2));
    const steps = Math.min(maxHalfStep, Math.max(0, Math.round(sample.timeSeconds * 2)));
    const advance = page.locator('button[aria-label="Avanzar"]');
    if (steps > 0) await page.evaluate(async (count) => {
      const button = document.querySelector('button[aria-label="Avanzar"]');
      if (!(button instanceof HTMLElement)) throw new Error('No se encontró el control Avanzar.');
      for (let index = 0; index < count; index += 1) {
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        await new Promise((resolvePromise) => requestAnimationFrame(resolvePromise));
      }
    }, steps);
    await page.waitForTimeout(Number(process.env.POLIHUMANOS_PREVIEW_SETTLE_MS || 80));
    const displayed = await page.locator('.canvas-time').innerText();
    const actualTime = steps / 2;
    const browserPath = join(previewRoot, sample.label.replace(/[^a-zA-Z0-9_-]/g, '_') + '.png');
    await page.locator(previewSelector).first().screenshot({ path: browserPath });
    const renderPath = join(previewRoot, 'render-at-' + sample.label.replace(/[^a-zA-Z0-9_-]/g, '_') + '.png');
    const render = spawnSync(remotionBinaries(root).ffmpeg, ['-y', '-hide_banner', '-loglevel', 'error', '-ss', actualTime.toFixed(3), '-i', resolve(root, validation.frameSamples[0].path).replace(/render-[^\\/]+\.png$/, caseId + '.mp4'), '-frames:v', '1', '-vf', 'scale=360:-1', renderPath], { cwd: root, encoding: 'utf8' });
    if (render.status !== 0) throw new Error('No se pudo extraer el frame Remotion equivalente: ' + render.stderr);
    const comparison = comparePng(browserPath, renderPath);
    captures.push({ label: sample.label, requestedTimeSeconds: sample.timeSeconds, actualTimeSeconds: actualTime, displayedTime: displayed, renderPath: rel(renderPath), browserPath: rel(browserPath), comparison });
  }
  const timing = await page.evaluate((selector) => ({ loadComplete: document.readyState, sceneSvg: Boolean(document.querySelector('svg.scene-art')), previewTarget: Boolean(document.querySelector(selector)), editor: Boolean(document.querySelector('.editor-page')), canvasTime: document.querySelector('.canvas-time')?.textContent || '' }), previewSelector);
  await page.close();
  return { caseId, timing, threshold, captures, passCount: captures.filter((item) => item.comparison.pass).length, total: captures.length, pass: captures.every((item) => item.comparison.pass) };
};

const server = await waitForServer();
try {
  const browser = await chromium.launch({ headless: true });
  const cases = ['spanish-vertical-1080x1920', 'english-landscape-1920x1080', 'square-education-1080x1080'];
  const results = [];
  for (const caseId of cases) results.push(await captureCase(browser, caseId));
  await browser.close();
  for (const result of results) {
    const validationPath = join(artifactRoot, result.caseId, 'validation-result.json');
    const validation = JSON.parse(readFileSync(validationPath, 'utf8'));
    validation.previewRenderParity = { ...validation.previewRenderParity, browserCapturePending: false, threshold, samples: result.captures, pass: result.pass };
    writeJson(validationPath, validation);
  }
  writeJson(join(artifactRoot, 'preview-render-parity-v4.json'), { generatedAt: new Date().toISOString(), method: `Playwright DOM events on PreviewCanvas half-second controls, screenshot of ${previewSelector}, and Remotion frame extracted at the exact effective time steps/2, clamped to the last valid frame; browser PNG is resampled to render PNG dimensions for metrics.`, previewSelector, threshold, cases: results });
  const files = [];
  const walk = (directory) => readdirSync(directory, { withFileTypes: true }).forEach((entry) => { const path = join(directory, entry.name); if (entry.isDirectory()) walk(path); else if (entry.name !== 'sha256-manifest.json') files.push(path); });
  walk(artifactRoot);
  writeJson(join(artifactRoot, 'sha256-manifest.json'), files.sort().map((file) => ({ path: relative(artifactRoot, file).replaceAll('\\', '/'), sizeBytes: statSync(file).size, sha256: sha256(file) })));
  console.log(JSON.stringify({ ok: true, serverReused: server.reused, cases: results.map((item) => ({ caseId: item.caseId, pass: item.pass, passCount: item.passCount, total: item.total })) }, null, 2));
} finally {
  if (server.child) server.child.kill();
}

