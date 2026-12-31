import { expect, test } from '@playwright/test';

const externalProposal = {
  contractVersion: '1.0.0',
  id: 'proposal-assets-e2e',
  brief: { id: 'brief-assets-e2e', title: 'Recursos E2E', language: 'es-CO', topic: 'Prueba', sourceText: 'POLI: Una prueba.', sourceKind: 'external-proposal', targetDurationSeconds: 6 },
  output: { format: 'vertical', resolution: { width: 1080, height: 1920 }, fps: 30, targetDurationSeconds: 6 },
  scenes: [{ id: 'scene-assets-e2e', sequence: 1, title: 'Inicio', setting: 'office', start: 0, end: 6, narrationSegmentIds: ['line-assets-e2e'], assetRequirementIds: ['asset-voice-e2e'] }],
  narration: [{ id: 'line-assets-e2e', sceneId: 'scene-assets-e2e', order: 0, speaker: 'POLI', text: 'Una prueba de asignación local.' }],
  assetRequirements: [{ id: 'asset-voice-e2e', label: 'Voz de prueba', role: 'voice', kind: 'voice', required: false, requestedSource: 'user-import', status: 'pending', sceneId: 'scene-assets-e2e' }],
  subtitleRequirement: { id: 'subtitle-assets-e2e', mode: 'phrase-duration', sourceNarrationIds: ['line-assets-e2e'], maxLines: 2, style: 'dark-box', position: 'bottom' },
  transitions: [{ id: 'transition-assets-e2e', sceneId: 'scene-assets-e2e', type: 'cut', duration: 0 }],
  providers: [],
  provenance: [{ id: 'provenance-assets-e2e', origin: 'imported', source: 'e2e/ai-director-assets.spec.ts', inputHash: 'e2e-assets' }],
};

test('muestra el manifiesto multimedia sin mutar timeline ni proyecto', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Director IA/ }).first().click();
  const panel = page.getByTestId('director-planning-panel');
  const before = await page.evaluate(() => window.localStorage.getItem('polihumanos-studio-state-v0.4'));
  await panel.getByTestId('director-plan-button').click();
  const multimedia = page.getByTestId('director-multimedia-panel');
  await expect(multimedia).toBeVisible();
  await expect(multimedia.getByTestId('multimedia-readiness')).toContainText('0 listos');
  await expect(multimedia).toContainText('Subtítulos');
  await expect(multimedia).toContainText('no alineados contra un WAV real');
  expect(await page.evaluate(() => window.localStorage.getItem('polihumanos-studio-state-v0.4'))).toBe(before);
});

test('permite seleccionar un recurso compatible con un clic y conserva el límite de revisión', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Director IA/ }).first().click();
  const panel = page.getByTestId('director-planning-panel');
  await panel.getByTestId('planning-mode-external-proposal').click();
  await panel.getByRole('textbox', { name: 'JSON de propuesta externa' }).fill(JSON.stringify(externalProposal));
  await panel.getByTestId('director-plan-button').click();
  const multimedia = page.getByTestId('director-multimedia-panel');
  await expect(multimedia.getByTestId('multimedia-asset-row')).toBeVisible();
  const assignment = multimedia.getByRole('combobox', { name: 'Asignación de Voz de prueba' });
  await expect(assignment).toContainText('Poli');
  await assignment.selectOption('voice-poli-local');
  await expect(multimedia.getByTestId('multimedia-readiness')).toContainText('1 listos');
  await expect(page.getByText('La propuesta sigue sin modificar el timeline')).toBeVisible();
  await expect(panel).toContainText('no modifica escenas');
});
