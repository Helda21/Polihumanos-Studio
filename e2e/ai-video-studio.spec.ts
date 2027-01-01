import { expect, test } from '@playwright/test';

test('prepara un video editable desde prompt y modo manual sin pedir permisos fisicos', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'AI Video Studio' }).click();
  await expect(page.getByRole('heading', { name: 'AI Video Studio.' })).toBeVisible();
  await expect(page.getByText(/No se solicitan permisos de c\u00e1mara/)).toBeVisible();
  await expect(page.locator('.ai-video-preview .scene-art')).toBeVisible();

  await page.getByRole('textbox', { name: 'Prompt de video' }).fill('Genera un video horizontal de 12 segundos sobre el derecho de peticion con Poli en una oficina.');
  await page.getByRole('button', { name: /Aplicar prompt/ }).click();
  await expect(page.getByRole('combobox', { name: 'Formato del video' })).toHaveValue('horizontal');
  await expect(page.locator('.ai-video-plan-strip')).toContainText('12s');
  await expect(page.locator('.ai-video-plan-strip')).toContainText('1920\u00d71080');

  await page.getByRole('tab', { name: /Modo manual/ }).click();
  await page.getByRole('combobox', { name: 'Formato del video' }).selectOption('square');
  await page.getByRole('textbox', { name: 'Guion del video' }).fill('Una explicacion breve y editable para participar mejor.');
  await expect(page.locator('.ai-video-plan-strip')).toContainText('1080\u00d71080');
  await expect(page.getByRole('combobox', { name: 'Intensidad de movimiento' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Gestos de Poli' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Movimiento de c\u00e1mara' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Estilo de subt\u00edtulos' })).toBeVisible();
  await expect(page.locator('[data-subtitle-cue]')).toHaveCount(1);
  await page.getByRole('slider', { name: 'Tiempo de preview' }).fill('4');
  await expect(page.locator('.ai-video-preview-footer')).toContainText('4.00 s');
  await page.getByRole('button', { name: 'Abrir Hybrid Editor' }).click();
  await expect(page.getByText(/tiempo/)).toBeVisible();
});

test('expone las tres voces espanolas, ritmo configurable y preescucha local', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'AI Video Studio' }).click();
  const voice = page.getByRole('combobox', { name: 'Voz local del video' });
  await expect(voice.locator('option')).toHaveCount(3);
  await expect(page.getByRole('slider', { name: 'Ritmo de voz' })).toBeVisible();
  const santa = voice.locator('option').filter({ hasText: 'em_santa' });
  const santaValue = await santa.getAttribute('value');
  expect(santaValue).toBeTruthy();
  await voice.selectOption(santaValue!);
  const previewButton = page.getByRole('button', { name: /Preescuchar voz/ });
  await expect(previewButton).toBeVisible();
  await expect(previewButton).toBeEnabled({ timeout: 30000 });
  await previewButton.click();
  await expect(page.locator('audio[aria-label="Preescucha de voz local"]')).toHaveAttribute('src', /^blob:/, { timeout: 120000 });
  await expect(page.getByText(/Kokoro-82M ONNX local/)).toBeVisible();
});

test('convierte un brief historico en una receta visual reutilizable', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'AI Video Studio' }).click();
  await page.getByRole('textbox', { name: 'Prompt de video' }).fill('Crea un video vertical sobre la historia constitucional de Colombia. NARRACION EXACTA: La Provincia de Cundinamarca sanciono su Constitucion en 1811. Antioquia y Cartagena aprobaron textos en 1812. En 1815 hubo constituciones en Neiva y Mariquita. La Constitucion de Cucuta llego en 1821. SUBTITULOS: Incluye todo.');
  await page.getByRole('button', { name: /Aplicar prompt/ }).click();
  await expect(page.getByRole('textbox', { name: 'Guion del video' })).toHaveValue(/Cundinamarca/);
  await expect(page.locator('.ai-video-page')).toHaveAttribute('data-direction-profile', 'historical-constitution-ep1');
  await expect(page.locator('.ai-video-plan-strip')).toContainText('1080\u00d71920');
});
