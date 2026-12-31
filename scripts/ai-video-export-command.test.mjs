import { describe, expect, it } from 'vitest';
import { buildRenderProjectArgs } from './ai-video-export-command.mjs';

describe('AI Video Studio Remotion invocation', () => {
  it('loads tsx/esm before render-project and preserves Windows paths as arguments', () => {
    const renderProjectPath = 'D:\\Polihumanos Studio\\scripts\\render-project.mjs';
    const snapshotPath = 'D:\\Polihumanos Studio\\output\\snapshot with spaces.json';
    const outputPath = 'D:\\Polihumanos Studio\\output\\video with spaces.mp4';

    expect(buildRenderProjectArgs(renderProjectPath, snapshotPath, outputPath)).toEqual([
      '--import',
      'tsx/esm',
      renderProjectPath,
      snapshotPath,
      outputPath,
    ]);
  });
});
