import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { article23 } from '../src/data/constitution';
import { demoProject } from '../src/data/demoProject';
import { serializeSrt, serializeVtt } from '../src/lib/srt';

const outputDir = path.resolve('output');
const toAbsoluteCues = demoProject.scenes.flatMap((scene, sceneIndex) => {
  const offset = demoProject.scenes.slice(0, sceneIndex).reduce((sum, item) => sum + item.duration, 0);
  return scene.subtitles.map((cue) => ({ ...cue, start: cue.start + offset, end: cue.end + offset }));
});
const script = demoProject.scenes.map((scene) => {
  const text = scene.elements.filter((element) => element.kind === 'text').map((element) => element.text).filter(Boolean).join('\n');
  return `ESCENA ${scene.number} · ${scene.title}\n${scene.narration ?? ''}${text ? `\n${text}` : ''}`;
}).join('\n\n');

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, 'polihumanos-episode-001.json'), JSON.stringify(demoProject, null, 2), 'utf8');
await writeFile(path.join(outputDir, 'polihumanos-episode-001.srt'), serializeSrt(toAbsoluteCues), 'utf8');
await writeFile(path.join(outputDir, 'polihumanos-episode-001.vtt'), serializeVtt(toAbsoluteCues), 'utf8');
await writeFile(path.join(outputDir, 'polihumanos-episode-001.txt'), script, 'utf8');
await writeFile(path.join(outputDir, 'constitution-article-23.json'), JSON.stringify(article23, null, 2), 'utf8');
console.log(`Exported JSON/SRT/VTT/TXT assets to ${outputDir}`);
