import { expect, test } from '@playwright/test';

const storageKey = 'polihumanos-studio-state-v0.4';

const proposal = {
  contractVersion: '1.0.0',
  id: 'proposal-preview-readiness-e2e',
  brief: { id: 'brief-preview-readiness-e2e', title: 'Preview renderizable E2E', language: 'es-CO', topic: 'Validación audiovisual', sourceText: 'POLI: Una escena editable y verificable.', sourceKind: 'external-proposal', targetDurationSeconds: 6 },
  output: { format: 'vertical', resolution: { width: 1080, height: 1920 }, fps: 30, targetDurationSeconds: 6 },
  scenes: [{ id: 'scene-preview-readiness-e2e', sequence: 1, title: 'Escena de validación', setting: 'office', start: 0, end: 6, narrationSegmentIds: ['line-preview-readiness-e2e'], assetRequirementIds: ['image-preview-readiness-e2e', 'voice-preview-readiness-e2e'] }],
  narration: [{ id: 'line-preview-readiness-e2e', sceneId: 'scene-preview-readiness-e2e', order: 0, speaker: 'POLI', text: 'Una escena editable y verificable.' }],
  assetRequirements: [
    { id: 'image-preview-readiness-e2e', label: 'Imagen de validación', role: 'visual', kind: 'image', required: true, requestedSource: 'existing-local', requestedAssetId: 'image-preview-readiness-e2e', resolvedAssetId: 'image-preview-readiness-e2e', status: 'available', sceneId: 'scene-preview-readiness-e2e' },
    { id: 'voice-preview-readiness-e2e', label: 'Audio de validación', role: 'voice', kind: 'voice', required: true, requestedSource: 'existing-local', requestedAssetId: 'voice-preview-readiness-e2e', resolvedAssetId: 'voice-preview-readiness-e2e', status: 'available', sceneId: 'scene-preview-readiness-e2e' },
  ],
  subtitleRequirement: { id: 'subtitle-preview-readiness-e2e', mode: 'phrase-duration', sourceNarrationIds: ['line-preview-readiness-e2e'], maxLines: 2, style: 'dark-box', position: 'bottom' },
  transitions: [{ id: 'transition-preview-readiness-e2e', sceneId: 'scene-preview-readiness-e2e', type: 'cut', duration: 0 }],
  providers: [],
  provenance: [{ id: 'provenance-preview-readiness-e2e', origin: 'deterministic', source: 'e2e/ai-director-preview-readiness.spec.ts', inputHash: 'e2e-preview-readiness' }],
};

async function seedAssets(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.evaluate(({ key }) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) throw new Error('No se encontró el estado persistido de la demo.');
    const state = JSON.parse(raw) as { projects: Array<Record<string, unknown>>; currentProjectId: string; theme: string; savedAt?: string; origin?: string };
    const project = state.projects[0];
    const now = new Date().toISOString();
    project.assets = [...((project.assets as unknown[]) ?? []), {
      id: 'image-preview-readiness-e2e', name: 'Imagen de validación', category: 'image', mimeType: 'image/svg+xml', dataUrl: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221080%22 height=%221920%22%3E%3Crect width=%22100%%22 height=%22100%%22 fill=%22%230d9488%22/%3E%3C/svg%3E', sizeBytes: 120, width: 1080, height: 1920, originalFileName: 'preview-readiness.svg', createdAt: now,
    }];
    project.audioAssets = [...((project.audioAssets as unknown[]) ?? []), {
      id: 'voice-preview-readiness-e2e', name: 'Audio de validación', kind: 'voice', mimeType: 'audio/wav', dataUrl: 'data:audio/wav;base64,AA==', duration: 6, sizeBytes: 1, originalFileName: 'preview-readiness.wav', source: 'imported', silent: false, sampleRate: 48000, createdAt: now,
    }];
    window.localStorage.setItem(key, JSON.stringify({ ...state, savedAt: now, origin: window.location.origin, projects: [project], currentProjectId: project.id }));
  }, { key: storageKey });
  await page.reload();
}

test('materializa el proyecto y refleja formato, subtítulo y preview nativo', async ({ page }) => {
  await seedAssets(page);
  await page.getByRole('button', { name: /^Director IA/ }).first().click();
  const panel = page.getByTestId('director-planning-panel');
  await panel.getByTestId('planning-mode-external-proposal').click();
  await panel.getByRole('textbox', { name: 'JSON de propuesta externa' }).fill(JSON.stringify(proposal));
  await panel.getByTestId('director-plan-button').click();
  const materialization = page.getByTestId('director-materialization-panel');
  await expect(materialization.getByTestId('materialization-status')).toContainText('Listo para aprobación');
  await materialization.getByTestId('director-create-editable-project').click();

  await expect(page.getByRole('button', { name: /^Editor audiovisual/ }).first()).toBeVisible();
  await page.getByRole('button', { name: /^Editor audiovisual/ }).first().click();
  await expect(page.locator('.editor-project-meta')).toContainText('1080×1920');
  await expect(page.locator('.canvas-overlay-label')).toContainText('1080 × 1920');
  await expect(page.locator('.canvas-stage')).toBeVisible();
  await expect(page.locator('.canvas-stage')).toContainText('Una escena editable y verificable.');

  const persisted = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? '{}') as { projects: Array<{ scenes: Array<{ subtitles: Array<{ text: string }> }> }> }, storageKey);
  const created = persisted.projects[persisted.projects.length - 1];
  expect(created.scenes[0].subtitles.map((cue) => cue.text)).toContain('Una escena editable y verificable.');
});
