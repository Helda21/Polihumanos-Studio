import { expect, test, type Page } from '@playwright/test';

async function openEditor(page: Page) {
  await page.goto('/');
  await expect(page).toHaveTitle('Polihumanos Studio');
  await expect(page.getByText('Buenos días, David')).toBeVisible();
  await page.getByRole('button', { name: 'Editor audiovisual' }).click();
  await expect(page.getByText('Línea de tiempo')).toBeVisible();
}

test('opens the studio dashboard and navigates to the editor', async ({ page }) => {
  await openEditor(page);
  await expect(page.locator('.editor-project-name')).toHaveText('El derecho de petición');
});

test('supports canvas selection, inline text editing, fullscreen and timeline clips', async ({ page }) => {
  await openEditor(page);
  const canvasPanel = page.locator('.canvas-panel');
  const element = page.locator('[data-element-id="s1-question"]');
  await expect(element).toBeVisible();
  await element.click({ button: 'right' });
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Expandir visor' }).click();
  await expect(canvasPanel).toHaveClass(/expanded/);
  await page.keyboard.press('Escape');
  await expect(canvasPanel).not.toHaveClass(/expanded/);

  await element.dblclick();
  const inlineEditor = page.locator('.canvas-inline-editor textarea');
  await expect(inlineEditor).toBeVisible();
  await inlineEditor.fill('Pregunta editada en canvas');
  await inlineEditor.press('Control+Enter');
  await expect(page.locator('[data-element-id="s1-question"]')).toContainText('editada');

  const clip = page.locator('.editable-clip').filter({ hasText: 'Diálogo ciudadano' });
  await expect(clip).toBeVisible();
  await clip.scrollIntoViewIfNeeded();
  const before = await clip.getAttribute('style');
  const box = await clip.boundingBox();
  if (!box) throw new Error('No se encontró el clip editable.');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 24, box.y + box.height / 2);
  await page.mouse.up();
  await expect(clip).not.toHaveAttribute('style', before ?? '');

  await page.getByRole('button', { name: 'Textos', exact: true }).click();
  await expect(page.getByText('Capas editoriales')).toBeVisible();
});

test('opens Voice Studio and exposes honest local audio state', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Voice Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Voice Studio.' })).toBeVisible();
  await expect(page.locator('.voice-summary').getByText('modelos instalados')).toBeVisible();
  await page.getByRole('button', { name: /Perfiles de voz/ }).click();
  await expect(page.getByText('Poli · voz local', { exact: true })).toBeVisible();
});

test('opens Recording Studio without requesting capture permissions on navigation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Recording Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Recording Studio.' })).toBeVisible();
  await expect(page.getByText('Los permisos se solicitan sólo desde tus botones.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Grabar/ })).toBeVisible();
  await expect(page.getByText('Fuentes autorizadas')).toBeVisible();
});

test('shows the precision debug overlay only in the editor', async ({ page }) => {
  await openEditor(page);
  await page.getByTitle('Mostrar cajas, pivotes y coordenadas').click();
  await expect(page.locator('.precision-debug').first()).toBeVisible();
  await page.getByTitle('Mostrar cajas, pivotes y coordenadas').click();
  await expect(page.locator('.precision-debug')).toHaveCount(0);
});

test('supports timeline multi-selection, magnetic snapping and editable keyframe easing', async ({ page }) => {
  await openEditor(page);
  const citizen = page.locator('[data-timeline-element-id="s1-citizen"]');
  const clock = page.locator('[data-timeline-element-id="s1-clock"]');
  await citizen.click();
  await clock.click({ modifiers: ['Shift'] });
  await expect(page.locator('.editable-clip.selected[data-timeline-element-id]')).toHaveCount(2);

  const snapToggle = page.getByRole('button', { name: 'Desactivar ajuste magnético' });
  await expect(snapToggle).toBeVisible();
  await snapToggle.click();
  await expect(page.getByRole('button', { name: 'Activar ajuste magnético' })).toBeVisible();

  await citizen.click();
  await page.locator('.keyframe-grid .keyframe-add').first().click();
  const easing = page.getByRole('combobox', { name: 'Interpolación X' });
  await expect(easing).toHaveValue('linear');
  await easing.selectOption('ease-in');
  await expect(easing).toHaveValue('ease-in');
});

test('edita subtítulos, fundidos y conserva el estado de la timeline', async ({ page }) => {
  await openEditor(page);

  await page.getByRole('button', { name: 'Añadir subtítulo' }).click();
  const subtitleEditor = page.locator('.timeline-subtitle-editor');
  await expect(subtitleEditor).toBeVisible();
  await subtitleEditor.getByRole('textbox', { name: 'Texto del subtítulo' }).fill('Una frase de prueba completa.');
  await expect(page.locator('.subtitle-block.selected')).toContainText('Una frase de prueba completa.');
  const subtitleStart = subtitleEditor.locator('input[type="number"]').first();
  await subtitleStart.fill('1.200');
  await subtitleStart.blur();
  await expect(subtitleStart).toHaveValue('1.200');

  const transitions = page.locator('.inspector-section').filter({ hasText: 'Transición y fundidos' });
  await expect(transitions).toBeVisible();
  await transitions.locator('select').selectOption('fade-from-black');
  await expect(transitions.locator('select')).toHaveValue('fade-from-black');
  await expect(page.locator('.canvas-stage .scene-art')).toHaveCSS('opacity', '0');
  await transitions.locator('select').selectOption('cut');
  await expect(page.locator('.canvas-stage .scene-art')).toHaveCSS('opacity', '1');
});

test('importa audio local y edita volumen y fundidos desde la timeline', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Media', exact: true }).click();
  const sampleRate = 8000;
  const samples = sampleRate;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples * 2, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples * 2, 40);
  for (let index = 0; index < samples; index += 1) wav.writeInt16LE(Math.round(Math.sin(index / 10) * 12000), 44 + index * 2);

  await page.locator('input[type="file"][accept*=".mp4"]').setInputFiles({ name: 'fase3-tone.wav', mimeType: 'audio/wav', buffer: wav });
  const card = page.locator('.media-library-card').filter({ hasText: 'fase3-tone' });
  await expect(card).toBeVisible({ timeout: 15000 });
  await card.getByRole('button', { name: /Añadir/ }).click();
  const audioClip = page.locator('.audio-block').filter({ hasText: 'fase3-tone' });
  await expect(audioClip).toBeVisible();
  await audioClip.click();
  const controls = page.locator('.timeline-audio-editor');
  await expect(controls).toBeVisible();
  await controls.locator('input[type="range"]').fill('0.6');
  const fadeInputs = controls.locator('input[type="number"]');
  await fadeInputs.nth(0).fill('0.2');
  await fadeInputs.nth(1).fill('0.3');
  await expect(fadeInputs.nth(0)).toHaveValue('0.2');
  await expect(fadeInputs.nth(1)).toHaveValue('0.3');
  await expect(audioClip.locator('.audio-fade-in')).toBeVisible();
  await expect(audioClip.locator('.audio-fade-out')).toBeVisible();
  await expect.poll(async () => page.evaluate(() => window.localStorage.getItem('polihumanos-studio-state-v0.4') ?? '')).toContain('fase3-tone');
  await page.reload();
  await openEditor(page);
  const restoredClip = page.locator('.audio-block').filter({ hasText: 'fase3-tone' });
  await expect(restoredClip).toBeVisible();
  await restoredClip.click();
  await expect(page.locator('.timeline-audio-editor').locator('input[type="number"]').nth(0)).toHaveValue('0.2');
});

test('imports an image into the local multimedia vault without keeping its bytes in localStorage', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Biblioteca' }).click();
  await page.getByRole('button', { name: 'Multimedia' }).click();
  await expect(page.getByText('Hito D.2 · Multimedia Engine')).toBeVisible();

  const onePixelPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  await page.locator('input[type="file"]').setInputFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: onePixelPng });
  await expect(page.locator('.media-vault-card')).toContainText('pixel');
  await expect.poll(async () => page.evaluate(() => window.localStorage.getItem('polihumanos-studio-state-v0.4') ?? '')).toContain('media://');
  await expect(page.locator('.media-vault-card')).toContainText('IndexedDB local');
});

test('aplica una disolución entre dos clips visuales independientes y la conserva', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Media', exact: true }).click();
  const suffix = Date.now().toString();
  const firstName = `fase4-dissolve-a-${suffix}`;
  const secondName = `fase4-dissolve-b-${suffix}`;
  const firstSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#123b52"/><circle cx="50" cy="50" r="30" fill="#10b981"/></svg>`;
  const secondSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#51213f"/><rect x="20" y="20" width="60" height="60" fill="#eab308"/></svg>`;
  await page.locator('input[type="file"][accept*=".mp4"]').setInputFiles([
    { name: `${firstName}.svg`, mimeType: 'image/svg+xml', buffer: Buffer.from(firstSvg) },
    { name: `${secondName}.svg`, mimeType: 'image/svg+xml', buffer: Buffer.from(secondSvg) },
  ]);
  const firstCard = page.locator('.media-library-card').filter({ hasText: firstName });
  const secondCard = page.locator('.media-library-card').filter({ hasText: secondName });
  await expect(firstCard).toBeVisible({ timeout: 15000 });
  await expect(secondCard).toBeVisible({ timeout: 15000 });
  await firstCard.locator('button.layer-action').first().click();

  const ruler = page.locator('.timeline-ruler');
  const rulerBox = await ruler.boundingBox();
  if (!rulerBox) throw new Error('No se encontrÃ³ la regla de la timeline.');
  await page.mouse.click(rulerBox.x + rulerBox.width * (5 / 56), rulerBox.y + rulerBox.height / 2);
  await secondCard.locator('button.layer-action').first().click();
  const secondClip = page.locator('.media-clip').filter({ hasText: secondName });
  await expect(secondClip).toBeVisible();
  const dissolveButton = page.getByRole('button', { name: 'Aplicar disolución al clip' });
  await expect(dissolveButton).toBeVisible();
  await dissolveButton.click();
  await expect(page.getByRole('button', { name: 'Quitar disolución del clip' })).toBeVisible();
  await expect.poll(async () => page.evaluate(() => window.localStorage.getItem('polihumanos-studio-state-v0.4') ?? '')).toContain('transitionIn');

  const secondId = await page.evaluate((name) => {
    const raw = window.localStorage.getItem('polihumanos-studio-state-v0.4');
    const state = raw ? JSON.parse(raw) as { projects?: Array<{ scenes?: Array<{ elements?: Array<{ id: string; name: string }> }> }> } : {};
    return state.projects?.flatMap((project) => project.scenes?.flatMap((scene) => scene.elements?.filter((element) => element.name === name).map((element) => element.id) ?? []) ?? [])[0] ?? '';
  }, secondName);
  await page.mouse.click(rulerBox.x + rulerBox.width * (5.18 / 56), rulerBox.y + rulerBox.height / 2);
  const incomingLayer = page.locator(`[data-element-id="${secondId}"]`);
  await expect(incomingLayer).toBeVisible();
  const crossfadeOpacity = Number(await incomingLayer.getAttribute('opacity'));
  expect(crossfadeOpacity).toBeGreaterThan(0);
  expect(crossfadeOpacity).toBeLessThan(1);
  await page.mouse.click(rulerBox.x + rulerBox.width * (5.8 / 56), rulerBox.y + rulerBox.height / 2);
  expect(Number(await incomingLayer.getAttribute('opacity'))).toBeCloseTo(1, 1);
  await expect(page.locator('.canvas-stage .scene-art')).toBeVisible();
  await page.reload();
  await openEditor(page);
  const restoredClip = page.locator('.media-clip').filter({ hasText: secondName });
  await expect(restoredClip).toBeVisible({ timeout: 15000 });
  await restoredClip.click();
  await expect(page.getByRole('button', { name: 'Quitar disolución del clip' })).toBeVisible();
});
