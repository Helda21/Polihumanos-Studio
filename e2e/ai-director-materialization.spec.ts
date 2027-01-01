import { expect, test } from '@playwright/test';

const storageKey = 'polihumanos-studio-state-v0.4';

const readyProposal = {
  contractVersion: '1.0.0',
  id: 'proposal-materialization-e2e',
  brief: { id: 'brief-materialization-e2e', title: 'Proyecto editable E2E', language: 'es-CO', topic: 'Materialización', sourceText: 'POLI: Una prueba editable.', sourceKind: 'external-proposal', targetDurationSeconds: 6 },
  output: { format: 'vertical', resolution: { width: 1080, height: 1920 }, fps: 30, targetDurationSeconds: 6 },
  scenes: [{ id: 'scene-materialization-e2e', sequence: 1, title: 'Escena materializada', setting: 'office', start: 0, end: 6, narrationSegmentIds: ['line-materialization-e2e'], assetRequirementIds: ['image-materialization-e2e', 'voice-materialization-e2e'] }],
  narration: [{ id: 'line-materialization-e2e', sceneId: 'scene-materialization-e2e', order: 0, speaker: 'POLI', text: 'Una prueba editable para el timeline.' }],
  assetRequirements: [
    { id: 'image-materialization-e2e', label: 'Imagen local de prueba', role: 'visual', kind: 'image', required: true, requestedSource: 'existing-local', requestedAssetId: 'image-materialization-e2e', resolvedAssetId: 'image-materialization-e2e', status: 'available', sceneId: 'scene-materialization-e2e' },
    { id: 'voice-materialization-e2e', label: 'Voz local de prueba', role: 'voice', kind: 'voice', required: true, requestedSource: 'existing-local', requestedAssetId: 'voice-materialization-e2e', resolvedAssetId: 'voice-materialization-e2e', status: 'available', sceneId: 'scene-materialization-e2e' },
  ],
  subtitleRequirement: { id: 'subtitle-materialization-e2e', mode: 'phrase-duration', sourceNarrationIds: ['line-materialization-e2e'], maxLines: 2, style: 'dark-box', position: 'bottom' },
  transitions: [{ id: 'transition-materialization-e2e', sceneId: 'scene-materialization-e2e', type: 'cut', duration: 0 }],
  providers: [],
  provenance: [{ id: 'provenance-materialization-e2e', origin: 'imported', source: 'e2e/ai-director-materialization.spec.ts', inputHash: 'e2e-materialization' }],
};

async function seedLocalAssets(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.evaluate(({ key }) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) throw new Error('No se encontró el estado persistido de la demo.');
    const state = JSON.parse(raw) as { projects: Array<Record<string, unknown>>; currentProjectId: string; theme: string; savedAt?: string; origin?: string };
    const project = state.projects[0];
    const now = new Date().toISOString();
    project.assets = [...((project.assets as unknown[]) ?? []), {
      id: 'image-materialization-e2e', name: 'Imagen local de prueba', category: 'image', mimeType: 'image/png', dataUrl: 'data:image/png;base64,AA==', sizeBytes: 1, width: 1080, height: 1080, originalFileName: 'materialization.png', createdAt: now,
    }];
    project.audioAssets = [...((project.audioAssets as unknown[]) ?? []), {
      id: 'voice-materialization-e2e', name: 'Voz local de prueba', kind: 'voice', mimeType: 'audio/wav', dataUrl: 'data:audio/wav;base64,AA==', duration: 6, sizeBytes: 1, originalFileName: 'materialization.wav', source: 'imported', silent: false, sampleRate: 48000, createdAt: now,
    }];
    window.localStorage.setItem(key, JSON.stringify({ ...state, savedAt: now, origin: window.location.origin, projects: [project], currentProjectId: project.id }));
  }, { key: storageKey });
  await page.reload();
}

test('previsualiza sin mutar y crea un proyecto editable solo tras aprobación explícita', async ({ page }) => {
  await seedLocalAssets(page);
  await page.getByRole('button', { name: /^Director IA/ }).first().click();
  const panel = page.getByTestId('director-planning-panel');
  await panel.getByTestId('planning-mode-external-proposal').click();
  await panel.getByRole('textbox', { name: 'JSON de propuesta externa' }).fill(JSON.stringify(readyProposal));
  await panel.getByTestId('director-plan-button').click();

  const materialization = page.getByTestId('director-materialization-panel');
  await expect(materialization).toBeVisible();
  await expect(materialization.getByTestId('materialization-status')).toContainText('Listo para aprobación');
  const createButton = materialization.getByTestId('director-create-editable-project');
  await expect(createButton).toBeEnabled();
  await expect(materialization).toContainText('No modifica el proyecto actual');

  const before = await page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? '{}').projects.length, storageKey);
  expect(before).toBe(1);
  await createButton.click();
  await expect.poll(() => page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? '{}').projects.length, storageKey)).toBe(2);
  await expect(page.getByRole('button', { name: /^Editor audiovisual/ }).first()).toBeVisible();
});

test('mantiene bloqueada la creación cuando faltan recursos requeridos', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Director IA/ }).first().click();
  const panel = page.getByTestId('director-planning-panel');
  const blockedProposal = { ...readyProposal, id: 'proposal-materialization-blocked-e2e', assetRequirements: readyProposal.assetRequirements.map((item) => ({ ...item, requestedAssetId: 'missing-local-asset', resolvedAssetId: 'missing-local-asset' })) };
  await panel.getByTestId('planning-mode-external-proposal').click();
  await panel.getByRole('textbox', { name: 'JSON de propuesta externa' }).fill(JSON.stringify(blockedProposal));
  await panel.getByTestId('director-plan-button').click();
  const materialization = page.getByTestId('director-materialization-panel');
  await expect(materialization.getByTestId('materialization-status')).toContainText('Bloqueado');
  await expect(materialization.getByTestId('director-create-editable-project')).toBeDisabled();
  await expect(materialization).toContainText('REQUIRED_RESOURCE_NOT_READY');
});
