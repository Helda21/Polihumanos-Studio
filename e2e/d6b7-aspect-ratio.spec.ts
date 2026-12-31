import { expect, test } from '@playwright/test';

const storageKey = 'polihumanos-studio-state-v0.4';
const cases = [
  { name: 'vertical', format: 'vertical', width: 1080, height: 1920 },
  { name: 'landscape', format: 'horizontal', width: 1920, height: 1080 },
  { name: 'square', format: 'square', width: 1080, height: 1080 },
] as const;

async function openProject(page: import('@playwright/test').Page, currentCase: typeof cases[number]) {
  await page.goto('/');
  await page.evaluate(({ key, currentCase }) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) throw new Error('No se encontró el estado persistido de la demo.');
    const state = JSON.parse(raw) as { projects: Array<Record<string, unknown>>; currentProjectId?: string; savedAt?: string; origin?: string };
    const project = state.projects[0];
    const now = new Date().toISOString();
    project.format = currentCase.format;
    project.resolution = { width: currentCase.width, height: currentCase.height };
    window.localStorage.setItem(key, JSON.stringify({ ...state, savedAt: now, origin: window.location.origin, projects: [project], currentProjectId: project.id }));
  }, { key: storageKey, currentCase });
  await page.reload();
  await page.getByRole('button', { name: 'Editor audiovisual' }).click();
  await expect(page.locator('.canvas-stage')).toBeVisible();
  await expect(page.locator('svg.scene-art')).toBeVisible();
}

for (const currentCase of cases) {
  test(`mantiene geometría ${currentCase.name} en preview e interacción`, async ({ page }) => {
    await openProject(page, currentCase);
    const stage = page.locator('.canvas-stage');
    const box = await stage.boundingBox();
    if (!box) throw new Error('No se obtuvo el viewport del canvas.');
    expect(box.width / box.height).toBeCloseTo(currentCase.width / currentCase.height, 2);
    await expect(stage).toHaveAttribute('data-canvas-resolution', `${currentCase.width}x${currentCase.height}`);
    await expect(page.locator('svg.scene-art')).toHaveAttribute('viewBox', `0 0 ${currentCase.width} ${currentCase.height}`);

    const element = page.locator('[data-element-id]').first();
    await expect(element).toBeVisible();
    await element.click();
    await expect(element).toHaveClass(/selected-outline/);
    const elementId = await element.getAttribute('data-element-id');
    if (!elementId) throw new Error('El elemento no tiene identificador.');
    const beforeX = await page.evaluate(({ key, elementId }) => {
      const state = JSON.parse(window.localStorage.getItem(key) ?? '{}') as { projects?: Array<{ scenes?: Array<{ elements?: Array<{ id: string; x: number }> }> }> };
      return state.projects?.[0]?.scenes?.flatMap((scene) => scene.elements ?? []).find((item) => item.id === elementId)?.x ?? 0;
    }, { key: storageKey, elementId });
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => page.evaluate(({ key, elementId }) => {
      const state = JSON.parse(window.localStorage.getItem(key) ?? '{}') as { projects?: Array<{ scenes?: Array<{ elements?: Array<{ id: string; x: number }> }> }> };
      return state.projects?.[0]?.scenes?.flatMap((scene) => scene.elements ?? []).find((item) => item.id === elementId)?.x ?? 0;
    }, { key: storageKey, elementId })).toBeGreaterThan(beforeX);
  });
}
