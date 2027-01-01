import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const { validateProjectRenderReadiness } = await import('../src/lib/projectRenderReadiness.ts');

const projectFile = process.argv[2];
const outputFile = process.argv[3] ?? 'output/project-render.mp4';
if (!projectFile) {
  console.error('Uso: npm.cmd run render:project -- output/proyecto.json output/proyecto.mp4');
  process.exit(1);
}

const input = resolve(projectFile);
if (!existsSync(input)) {
  console.error(`No existe el snapshot de proyecto: ${input}`);
  process.exit(1);
}

const snapshot = JSON.parse(readFileSync(input, 'utf8'));
const project = JSON.parse(JSON.stringify(snapshot.project ?? snapshot));
const transferFiles = new Map((snapshot.files ?? []).map((file) => [file.storageKey, file]));
const materializedFiles = [];
const safeFilePart = (value) => basename(value || 'resource').replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-100) || 'resource';
const dataUrlToBuffer = (value) => {
  const match = /^data:[^,]*,([\s\S]*)$/i.exec(value);
  if (!match) throw new Error('El paquete contiene una fuente multimedia que no es data URL.');
  return /;base64/i.test(value.slice(0, value.indexOf(','))) ? Buffer.from(match[1], 'base64') : Buffer.from(decodeURIComponent(match[1]), 'utf8');
};
const materializeList = (assets, directory, prefix) => {
  for (const [index, asset] of assets.entries()) {
    if (typeof asset.dataUrl === 'string' && !asset.dataUrl.startsWith('media://')) continue;
    const file = transferFiles.get(asset.storageKey);
    if (!file?.dataUrl) continue;
    const filename = `${prefix}-${index}-${safeFilePart(file.name)}`;
    const target = join(directory, filename);
    writeFileSync(target, dataUrlToBuffer(file.dataUrl));
    materializedFiles.push(target);
    // Remotion's staticFile() accepts paths relative to public/ without a
    // leading './'. Keeping the materialized path in that form also makes
    // media:// snapshots renderable instead of silently falling back to the
    // scene backdrop.
    asset.dataUrl = `render-media/${filename}`;
    if ('status' in asset) asset.status = 'ready';
  }
};

const renderDirectory = resolve(process.cwd(), 'public', 'render-media');
mkdirSync(renderDirectory, { recursive: true });
const cleanup = () => { for (const file of materializedFiles) rmSync(file, { force: true }); rmSync(renderDirectory, { recursive: true, force: true }); };
materializeList(project.mediaAssets ?? [], renderDirectory, 'media');
materializeList(project.audioAssets ?? [], renderDirectory, 'audio');
const audioAssets = new Map((project.audioAssets ?? []).map((asset) => [asset.id, asset]));
project.audioTracks = (project.audioTracks ?? []).map((track) => {
  const asset = track.assetId ? audioAssets.get(track.assetId) : undefined;
  if (asset?.dataUrl && !asset.dataUrl.startsWith('media://') && (!track.source || track.source.startsWith('media://'))) {
    return { ...track, source: asset.dataUrl };
  }
  return track;
});
const propsFile = snapshot.project || materializedFiles.length ? resolve(renderDirectory, 'props.json') : input;
if (propsFile !== input) writeFileSync(propsFile, JSON.stringify({ ...snapshot, project }, null, 2));
const mediaAssets = new Map((project.mediaAssets ?? []).map((asset) => [asset.id, asset]));
const mediaElements = (project.scenes ?? []).flatMap((scene) => scene.elements ?? []).filter((element) => element.kind === 'media');
for (const element of mediaElements) {
  const asset = mediaAssets.get(element.assetId);
  if (!asset) { cleanup(); throw new Error(`El medio ${element.assetId} de la capa ${element.name ?? element.id} no existe en el snapshot.`); }
  const source = asset.dataUrl;
  if (asset.status === 'missing' || typeof source !== 'string' || source.startsWith('media://')) {
    cleanup();
    throw new Error(`El medio ${asset.name} requiere materialización para Remotion. Exporta el paquete o proporciona dataUrl/ruta pública antes de renderizar.`);
  }
}

const remotionBin = join(process.cwd(), 'node_modules', '.bin', process.platform === 'win32' ? 'remotion.cmd' : 'remotion');
const readiness = validateProjectRenderReadiness(project, { rendererAvailable: existsSync(remotionBin) });
if (!readiness.ok) {
  console.error(JSON.stringify({ ok: false, phase: 'render-readiness', errors: readiness.errors, warnings: readiness.warnings }, null, 2));
  cleanup();
  process.exit(1);
}
if (readiness.warnings.length) console.warn(JSON.stringify({ phase: 'render-readiness', warnings: readiness.warnings }, null, 2));
const renderArgs = ['render', 'src/video/Root.tsx', 'PolihumanosComposition', resolve(outputFile), `--props=${propsFile}`];
if (process.env.POLIHUMANOS_RENDER_CONCURRENCY) renderArgs.push(`--concurrency=${process.env.POLIHUMANOS_RENDER_CONCURRENCY}`);
const result = spawnSync(remotionBin, renderArgs, { stdio: 'inherit', shell: process.platform === 'win32' });
if (result.error) {
  console.error(`No se pudo iniciar Remotion: ${result.error.message}`);
}
cleanup();
process.exit(result.status ?? 1);
