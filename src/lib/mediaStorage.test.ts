import { describe, expect, it } from 'vitest';
import { dataUrlToBlob, isMediaReference, mediaReference, mediaStorageKey } from './mediaStorage';

describe('local media storage references', () => {
  it('creates stable references without embedding the blob', () => {
    const key = mediaStorageKey('project one', 'asset/1');
    expect(key).toBe('project/project%20one/asset/asset%2F1');
    expect(mediaReference(key)).toBe(`media://${key}`);
    expect(isMediaReference(`media://${key}`)).toBe(true);
    expect(isMediaReference('data:image/png;base64,AA==')).toBe(false);
  });

  it('decodes portable data URLs into blobs with their MIME type', () => {
    const blob = dataUrlToBlob('data:text/plain;base64,SG9sYQ==');
    expect(blob.type).toBe('text/plain');
    expect(blob.size).toBe(4);
  });
});
