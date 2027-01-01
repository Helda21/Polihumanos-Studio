import { describe, expect, it } from 'vitest';
import { classifyMediaFile, formatBytes, sanitizeFileName } from './mediaMetadata';

describe('multimedia metadata helpers', () => {
  it('classifies supported formats by MIME and extension', () => {
    expect(classifyMediaFile({ name: 'camera.MP4', type: '' })).toMatchObject({ kind: 'video', mimeType: 'video/mp4', directlyPlayable: true });
    expect(classifyMediaFile({ name: 'voice.m4a', type: '' })).toMatchObject({ kind: 'audio', mimeType: 'audio/mp4' });
    expect(classifyMediaFile({ name: 'poster.svg', type: 'image/svg+xml' })).toMatchObject({ kind: 'image', mimeType: 'image/svg+xml' });
    expect(classifyMediaFile({ name: 'archive.exe', type: 'application/octet-stream' })).toBeNull();
  });

  it('sanitizes file names without changing their identity field', () => {
    expect(sanitizeFileName('video:<private>?.mp4')).toBe('video__private__.mp4');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
  });
});
