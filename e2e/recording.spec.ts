import { expect, test } from '@playwright/test';

test.use({
  launchOptions: {
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--auto-select-desktop-capture-source=Entire screen',
      '--allow-http-screen-capture',
      '--enable-usermedia-screen-capturing',
    ],
  },
});

test('captures synthetic screen and camera frames before recording', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Recording Studio' }).click();
  await page.getByRole('button', { name: /Probar fuentes/ }).click();

  await expect(page.locator('.recording-composition-status.ready')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.recording-diagnostic-row').filter({ hasText: 'Pantalla' })).toContainText(/frames [1-9]/);
  await expect(page.locator('.recording-diagnostic-row').filter({ hasText: 'Cámara' })).toContainText(/frames [1-9]/);

  const canvasStats = await page.locator('.recording-stage canvas').evaluate((canvas) => {
    const context = canvas.getContext('2d');
    if (!context) return { width: canvas.width, height: canvas.height, colors: 0, brightPixels: 0 };
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set<string>();
    let brightPixels = 0;
    for (let index = 0; index < pixels.length; index += Math.max(4, Math.floor(pixels.length / 12000))) {
      const red = pixels[index] ?? 0;
      const green = pixels[index + 1] ?? 0;
      const blue = pixels[index + 2] ?? 0;
      colors.add(`${red},${green},${blue}`);
      if (red + green + blue > 120) brightPixels += 1;
    }
    return { width: canvas.width, height: canvas.height, colors: colors.size, brightPixels };
  });
  expect(canvasStats.width).toBeGreaterThan(0);
  expect(canvasStats.height).toBeGreaterThan(0);
  expect(canvasStats.colors).toBeGreaterThan(4);
  expect(canvasStats.brightPixels).toBeGreaterThan(0);
  await page.screenshot({ path: 'output/recording-hotfix-preview.png', fullPage: false });

  await page.getByRole('button', { name: /Grabar/ }).click();
  await expect(page.getByText('Grabando', { exact: true })).toBeVisible({ timeout: 5000 });
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: 'Finalizar' }).click();
  await expect(page.getByText(/Guardada en Media Vault/)).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.recording-library-item')).toHaveCount(1);
  await expect(page.locator('.recording-library-item')).toContainText(/IndexedDB local/);

  await page.locator('.recording-library-item').click();
  await page.locator('.recording-library-actions').getByRole('button', { name: 'Reproducir' }).click();
  const preview = page.locator('.recording-inline-player video');
  await expect(preview).toBeVisible();
  await expect.poll(async () => preview.evaluate((video) => video.videoWidth), { timeout: 10000 }).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Abrir en Hybrid Editor' }).click();
  await expect(page.getByText('Línea de tiempo')).toBeVisible();
});

test('applies recording presets in one click without requesting capture permissions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Recording Studio' }).click();

  await page.getByRole('button', { name: /Monólogo vertical/ }).click();
  await expect(page.locator('.recording-template.active')).toContainText('Monólogo vertical');
  await expect(page.getByRole('combobox', { name: 'Formato de composición' })).toHaveValue('vertical');
  await expect(page.locator('.recording-source-placeholder-note')).toContainText('Fuentes pendientes');
  await expect(page.locator('.recording-source-toggle').filter({ hasText: 'Pantalla, ventana o pestaña' }).locator('input')).not.toBeChecked();
  await expect(page.locator('.recording-source-toggle').filter({ hasText: 'Cámara' }).locator('input')).toBeChecked();
  await expect(page.locator('.recording-diagnostic-row').filter({ hasText: 'Cámara' })).toContainText('permiso no solicitado');
  await expect(page.getByText('Grabando', { exact: true })).not.toBeVisible();

  await page.getByRole('button', { name: /Tutorial profesional/ }).click();
  await expect(page.locator('.recording-template.active')).toContainText('Tutorial profesional');
  await expect(page.getByRole('combobox', { name: 'Formato de composición' })).toHaveValue('horizontal');
  await expect(page.locator('.recording-source-toggle').filter({ hasText: 'Pantalla, ventana o pestaña' }).locator('input')).toBeChecked();
  await expect(page.getByText('Grabando', { exact: true })).not.toBeVisible();

  await page.getByRole('button', { name: /Documental/ }).click();
  await expect(page.locator('.recording-template.active')).toContainText('Documental');
  await expect(page.getByText('Grabando', { exact: true })).not.toBeVisible();
});

test('applies Monólogo vertical to the canvas and preserves editable camera geometry', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Recording Studio' }).click();
  await page.getByRole('button', { name: /Monólogo vertical/ }).click();

  await expect(page.getByRole('combobox', { name: 'Formato de composición' })).toHaveValue('vertical');
  await expect(page.getByText(/Canvas final 1080×1920/)).toBeVisible();
  await expect.poll(async () => page.locator('.recording-canvas-wrap canvas').evaluate((canvas) => ({ width: canvas.width, height: canvas.height }))).toEqual({ width: 1080, height: 1920 });
  await expect(page.locator('.recording-camera-controls select[aria-label="Encuadre de cámara"]')).toHaveValue('cover');

  const resizeHandle = page.getByRole('button', { name: 'Redimensionar cámara' });
  const handleBox = await resizeHandle.boundingBox();
  expect(handleBox).not.toBeNull();
  if (handleBox) {
    await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(handleBox.x - 45, handleBox.y - 45);
    await page.mouse.up();
  }
  await expect(page.locator('.recording-field-grid.four output').nth(2)).not.toHaveText('1.00×');

  const cameraFrameLocator = page.locator('.recording-camera-interaction');
  await cameraFrameLocator.scrollIntoViewIfNeeded();
  const cameraFrame = await cameraFrameLocator.boundingBox();
  expect(cameraFrame).not.toBeNull();
  if (cameraFrame) {
    await page.mouse.move(cameraFrame.x + cameraFrame.width / 2, cameraFrame.y + cameraFrame.height / 2);
    await page.mouse.down();
    await page.mouse.move(cameraFrame.x + cameraFrame.width / 2 + 24, cameraFrame.y + cameraFrame.height / 2 + 24);
    await page.mouse.up();
  }
  await expect(page.locator('.recording-field-grid.four output').nth(0)).not.toHaveText('50%');
  await expect(page.locator('.recording-field-grid.four output').nth(1)).not.toHaveText('50%');

  await page.locator('.recording-camera-controls select[aria-label="Encuadre de cámara"]').selectOption('contain');
  await expect(page.locator('.recording-camera-controls select[aria-label="Encuadre de cámara"]')).toHaveValue('contain');
  await page.getByRole('button', { name: 'Guardar escena' }).click();
  await expect(page.getByRole('button', { name: /Escena personalizada/ })).toBeVisible();
  await page.getByRole('button', { name: /Escena personalizada/ }).last().click();
  await expect(page.getByRole('combobox', { name: 'Formato de composición' })).toHaveValue('vertical');
  await expect(page.locator('.recording-camera-controls select[aria-label="Encuadre de cámara"]')).toHaveValue('contain');
  await expect.poll(async () => page.locator('.recording-canvas-wrap canvas').evaluate((canvas) => `${canvas.width}×${canvas.height}`)).toBe('1080×1920');

  await page.getByRole('button', { name: /Probar fuentes/ }).click();
  await expect(page.locator('.recording-composition-status.ready')).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: /^Grabar$/ }).click();
  await expect(page.getByText('Grabando', { exact: true })).toBeVisible({ timeout: 5000 });
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Finalizar' }).click();
  await expect(page.getByText(/Guardada en Media Vault/)).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.recording-library-item')).toContainText('1080×1920');
});

const configureSources = async (page: import('@playwright/test').Page, { screen, camera, microphone }: { screen: boolean; camera: boolean; microphone: boolean }) => {
  for (const [label, enabled] of [['Pantalla, ventana o pestaña', screen], ['Cámara', camera], ['Micrófono', microphone]] as const) {
    const input = page.locator('.recording-source-toggle').filter({ hasText: label }).locator('input');
    await input.setChecked(enabled);
  }
  if (screen) {
    const systemAudio = page.locator('label.recording-check').filter({ hasText: 'Incluir audio de pantalla' }).locator('input');
    await systemAudio.setChecked(false);
  }
  if (!screen && !camera && microphone) await page.locator('.recording-audio-only-confirm input').check();
};

for (const scenario of [
  { name: 'micrófono solamente', screen: false, camera: false, microphone: true },
  { name: 'pantalla + micrófono', screen: true, camera: false, microphone: true },
  { name: 'pantalla + cámara + micrófono', screen: true, camera: true, microphone: true },
]) {
  test(`verifica la mezcla RMS en ${scenario.name}`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Recording Studio' }).click();
    await configureSources(page, scenario);
    await page.getByRole('button', { name: /Probar fuentes/ }).click();
    await expect(page.locator('.recording-composition-status.ready')).toBeVisible({ timeout: 15000 });
    await page.getByRole('button', { name: /^Grabar$/ }).click();
    await expect(page.getByText('Grabando', { exact: true })).toBeVisible({ timeout: 5000 });
    await expect(page.locator('.recording-audio-diagnostics')).toContainText(/AudioContext: running/);
    await expect(page.locator('.recording-audio-diagnostics')).toContainText(/destino: 1 track live/);
    await expect(page.locator('.recording-audio-meter').filter({ hasText: 'Micrófono' })).toBeVisible();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Finalizar' }).click();
    await expect(page.getByText(/Guardada en Media Vault/)).toContainText(/Audio verificado/, { timeout: 15000 });
    await expect(page.locator('.recording-library-item')).toHaveCount(1);
  });
}
