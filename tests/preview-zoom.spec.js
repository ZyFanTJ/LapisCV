import { test, expect } from './fixtures.js';
const preview = (page) => page.frameLocator('#resume-preview');
const scale = (page) => page.locator('#resume-preview').evaluate((frame) => Number(frame.style.transform.match(/scale\(([^)]+)\)/)[1]));

test('whole page fits the full preview height; Ctrl-wheel over the iframe scales only the preview and survives rerenders', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.getByRole('tab', { name: '源码编辑' }).click();
  const source = '# 测试简历\n\n## 项目经验\n\n正文保持不变。';
  await page.locator('#markdown-editor').fill(source);
  await expect(preview(page).locator('h1')).toHaveText('测试简历');
  await expect.poll(() => page.locator('#resume-preview').evaluate((frame) => parseFloat(frame.style.height))).toBe(1123);
  await expect(page.locator('#zoom')).toHaveValue('page');
  const panel = await page.locator('.preview-panel').boundingBox(); const canvas = await page.locator('#preview-scroll').boundingBox(); const paper = await page.locator('#paper-wrap').boundingBox();
  expect(Math.abs(panel.height - canvas.height)).toBeLessThan(2);
  expect(paper.y).toBeGreaterThanOrEqual(canvas.y); expect(paper.y + paper.height).toBeLessThanOrEqual(canvas.y + canvas.height);
  const browser = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio }));
  const headingSize = await preview(page).locator('h1').evaluate((heading) => getComputedStyle(heading).fontSize);
  const original = await scale(page);
  await page.mouse.move(paper.x + paper.width / 2, paper.y + paper.height / 2);
  await page.keyboard.down('Control'); await page.mouse.wheel(0, -120); await page.keyboard.up('Control');
  await expect.poll(() => scale(page)).toBeGreaterThan(original);
  expect(await page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio }))).toEqual(browser);
  await expect(page.locator('#markdown-editor')).toHaveValue(source);
  expect(await preview(page).locator('h1').evaluate((heading) => getComputedStyle(heading).fontSize)).toBe(headingSize);
  await page.locator('#zoom').selectOption('1');
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2); await page.mouse.wheel(0, 200);
  await expect.poll(() => page.locator('#preview-scroll').evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await page.locator('#markdown-editor').fill(source + '\n\n新段落'); await expect(preview(page).locator('body')).toContainText('新段落');
  await page.keyboard.down('Control'); await page.mouse.wheel(0, 120); await page.keyboard.up('Control');
  await expect.poll(() => scale(page)).toBeLessThan(1);
  await page.locator('#zoom').selectOption('page');
  await expect(page.locator('#preview-scroll')).toHaveJSProperty('scrollTop', 0);
});

test('floating layout controls stay inside the mobile viewport without reducing preview height', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.getByRole('button', { name: '预览', exact: true }).click();
  await page.locator('.settings summary').click();
  const controls = await page.locator('.settings-popover').boundingBox();
  expect(controls.x).toBeGreaterThanOrEqual(0); expect(controls.x + controls.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
