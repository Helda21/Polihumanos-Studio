import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const ffprobe = path.resolve('node_modules/@remotion/compositor-win32-x64-msvc/ffprobe.exe');
const files = ['output/polihumanos-episode-001-clean.mp4', 'output/polihumanos-episode-001-full.mp4'];
if (!existsSync(ffprobe)) {
  console.error('ffprobe no está disponible en la instalación local de Remotion.');
  process.exit(1);
}
for (const file of files) {
  if (!existsSync(file)) { console.error(`Falta el archivo ${file}. Ejecuta npm run render:all.`); process.exit(1); }
  const result = spawnSync(ffprobe, ['-v', 'error', '-show_entries', 'format=format_name,duration,size', '-show_entries', 'stream=codec_name,width,height', '-of', 'json', file], { encoding: 'utf8' });
  if (result.status !== 0) { console.error(result.stderr); process.exit(result.status ?? 1); }
  const metadata = JSON.parse(result.stdout);
  const stream = metadata.streams?.find((item) => item.codec_name === 'h264') ?? metadata.streams?.[0];
  const duration = Number(metadata.format?.duration ?? 0);
  if (!stream || duration < 50 || stream.width !== 1080 || stream.height !== 1920) {
    console.error(`Metadatos inesperados en ${file}`, metadata);
    process.exit(1);
  }
  console.log(JSON.stringify({ file, durationSeconds: duration, width: stream.width, height: stream.height, codec: stream.codec_name, sizeBytes: Number(metadata.format?.size ?? 0) }));
}
