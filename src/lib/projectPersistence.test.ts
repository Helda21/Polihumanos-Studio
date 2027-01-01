import { describe, expect, it } from 'vitest';
import { demoProject } from '../data/demoProject';
import { parseProjectTransfer } from './projectPersistence';

describe('portable project transfer', () => {
  it('accepts a versioned bundle and migrates its project schema', () => {
    const bundle = parseProjectTransfer({ format: 'polihumanos-project', version: 1, origin: 'http://localhost:5173', exportedAt: new Date().toISOString(), project: { ...demoProject, schemaVersion: '0.3.3' }, files: [] });
    expect(bundle.project.schemaVersion).toBe('0.4.0');
    expect(bundle.origin).toBe('http://localhost:5173');
  });

  it('rejects an unrecognized transfer envelope', () => {
    expect(() => parseProjectTransfer({ format: 'other-project', version: 1, project: demoProject, files: [] })).toThrow(/transferencia Polihumanos/);
  });
});
