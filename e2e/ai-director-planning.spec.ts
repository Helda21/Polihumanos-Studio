import { expect, test } from '@playwright/test';

test('revisa un prompt determinista sin mutar el proyecto persistido', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Director IA/ }).first().click();
  const panel = page.getByTestId('director-planning-panel');
  await expect(panel).toBeVisible();

  const before = await page.evaluate(() => window.localStorage.getItem('polihumanos-studio-state-v0.4'));
  await panel.getByTestId('planning-mode-ai-video-prompt').click();
  await panel.getByRole('textbox', { name: 'Prompt del Director IA' }).fill('Genera un video horizontal de 12 segundos sobre participación ciudadana con Poli en una oficina.');
  await panel.getByRole('combobox', { name: 'Formato de propuesta' }).selectOption('horizontal');
  await panel.getByTestId('director-plan-button').click();

  await expect(panel.getByTestId('director-planning-status')).toContainText('Esperando revisión humana');
  await expect(panel.getByTestId('director-proposal-review')).toContainText('1920×1080');
  await expect(panel.getByTestId('director-proposal-review')).toContainText('no modifica escenas');
  expect(await page.evaluate(() => window.localStorage.getItem('polihumanos-studio-state-v0.4'))).toBe(before);
});

test('deja un brief natural en espera cuando no hay proveedor generativo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Director IA/ }).first().click();
  const panel = page.getByTestId('director-planning-panel');
  await panel.getByTestId('planning-mode-creative-brief').click();
  await panel.getByRole('textbox', { name: 'Brief creativo' }).fill('Un documental sobre participación ciudadana y memoria comunitaria.');
  await panel.getByTestId('director-plan-button').click();
  await expect(panel.getByTestId('director-planning-status')).toContainText('Esperando proveedor');
  await expect(panel.getByTestId('director-proposal-review')).toContainText('No se inventarán');
  await expect(panel.getByTestId('director-proposal-review')).not.toContainText('Escenas ·');
});
