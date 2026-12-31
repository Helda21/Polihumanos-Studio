import { describe, expect, it } from 'vitest';
import { mediaArtifactUrl } from './mediaProcessing';

describe('media processing client', () => {
  it('builds encoded artifact URLs without leaking path separators', () => {
    expect(mediaArtifactUrl('job/demo', 'mosaic.svg')).toBe('http://127.0.0.1:8765/media/artifacts/job%2Fdemo/mosaic.svg');
  });

  it('keeps artifact names URL-safe when they contain spaces', () => {
    expect(mediaArtifactUrl('abc', 'frame final.png')).toContain('frame%20final.png');
  });
});
