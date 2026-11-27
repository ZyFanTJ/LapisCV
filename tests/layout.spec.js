import { test, expect } from './fixtures.js';
const preview = (page) => page.frameLocator('#resume-preview');
test.beforeEach(async ({ page }) => { await page.addInitScript(() => sessionStorage.setItem('lapiscv.pane', '1')); });
const source = '# 张三\n\n> 123456\n> zhang@example.com\n> 上海\n\n<img class="avatar" alt="avatar" src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=">\n\n## 教育经历\n\n<div class="entry-title"><h3>示例大学</h3><p>2021–2024</p></div>\n\n## 项目经验\n\n<div class="entry-title"><h3>项目 A</h3><p>2024–至今</p></div>\n\n介绍内容\n\n**个人职责**\n\n- 负责架构设计。\n- 完成部署。\n\n**项目业绩**\n\n- 服务 1000 名用户。\n\n## 科研成果\n\n论文内容\n';
async function start(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.locator('#markdown-editor').fill(source);
  await expect(preview(page).locator('.cv-header')).toHaveCount(1);
}

test('compact header aligns the avatar and contact information, and project labels share a line with content', async ({ page }) => {
  await start(page);
  await expect(preview(page).locator('.cv-header > img')).toHaveCSS('position', 'static');
  await expect(preview(page).locator('.cv-contact-item')).toHaveCount(3);
  await expect(preview(page).locator('.project-detail-row')).toHaveCount(2);
  await expect(preview(page).locator('.project-detail-row li').first()).toHaveCSS('display', 'inline');
  const positions = await preview(page).locator('.project-detail-row').first().evaluate((row) => {
    const label = row.querySelector('strong').getBoundingClientRect();
    const text = row.querySelector('li').getBoundingClientRect();
    return { labelTop: label.top, textTop: text.top };
  });
  expect(Math.abs(positions.labelTop - positions.textTop)).toBeLessThan(2);
  await page.locator('.settings summary').click();
  await page.locator('#compact-projects').uncheck();
  await expect(preview(page).locator('.project-detail-row')).toHaveCount(0);
  await expect(preview(page).locator('[data-section="projects"] > ul')).toHaveCount(2);
  await page.locator('#compact-header').uncheck();
  await expect(preview(page).locator('.cv-header')).toHaveCount(0);
  await expect(page.locator('#markdown-editor')).toHaveValue(source);
});

test('independent section typography persists and reaches the PDF print document', async ({ page }) => {
  await start(page);
  await page.locator('.settings summary').click();
  await page.getByLabel('科研成果正文字号', { exact: true }).selectOption('8');
  await page.getByLabel('项目经验正文字号', { exact: true }).selectOption('10');
  await page.getByLabel('项目经验章节标题字号', { exact: true }).selectOption('14');
  await page.getByLabel('教育经历条目标题字号', { exact: true }).selectOption('12');
  await page.locator('#name-size').selectOption('22');
  await page.locator('#contact-size').selectOption('9');
  await expect(preview(page).locator('[data-section="research"] p')).toHaveCSS('font-size', '10.6667px');
  await expect(preview(page).locator('.project-detail-row').first()).toHaveCSS('font-size', '13.3333px');
  await expect(preview(page).locator('[data-section="projects"] h2')).toHaveCSS('font-size', '18.6667px');
  await expect(preview(page).locator('[data-section="education"] h3')).toHaveCSS('font-size', '16px');
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件');
  await page.reload();
  await expect(preview(page).locator('[data-section="research"] p')).toHaveCSS('font-size', '10.6667px');
  await expect(preview(page).locator('h1')).toHaveCSS('font-size', '29.3333px');
  await page.evaluate(() => {
    const iframe = document.querySelector('#resume-preview');
    const hook = () => { iframe.contentWindow.print = () => { window.printDocument = iframe.contentDocument.documentElement.outerHTML; }; };
    iframe.addEventListener('load', hook); hook();
  });
  await page.locator('#pdf-button').click();
  await expect.poll(() => page.evaluate(() => window.printDocument)).toContain('--text-size: 8pt');
  expect(await page.evaluate(() => window.printDocument)).toContain('class="project-detail-row"');
  await page.locator('.settings summary').click();
  await page.locator('#reset-section-fonts').click();
  await expect(preview(page).locator('[data-section="research"] p')).toHaveCSS('font-size', '12.6667px');
});

test('avatar cropping supports drag, zoom, cancellation and reopening from the original image', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 600; canvas.height = 300;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ff0000'; ctx.fillRect(0, 0, 300, 300); ctx.fillStyle = '#0000ff'; ctx.fillRect(300, 0, 300, 300);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.locator('#nav-library').click();
  await page.locator('#library-avatar-file').setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.locator('#avatar-crop-dialog')).toBeVisible();
  const box = await page.locator('#crop-viewport').boundingBox();
  await page.mouse.move(box.x + 140, box.y + 140); await page.mouse.down(); await page.mouse.move(box.x + 10, box.y + 140); await page.mouse.up();
  await page.locator('#crop-apply').click();
  const cropped = await page.locator('.profile-avatar img').getAttribute('src');
  const pixel = await page.evaluate(async (src) => {
    const image = new Image(); image.src = src; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512; const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0);
    return { width: image.naturalWidth, center: [...ctx.getImageData(256, 256, 1, 1).data] };
  }, cropped);
  expect(pixel.width).toBe(512); expect(pixel.center[2]).toBeGreaterThan(240); expect(pixel.center[0]).toBeLessThan(10);
  await expect(page.locator('#workbench-save')).toHaveText('已保存到本机文件 · 跨浏览器共享');
  await page.reload(); await page.locator('#nav-library').click();
  await page.locator('#adjust-library-avatar').click();
  await expect(page.locator('#crop-image')).toHaveAttribute('src', `data:image/png;base64,${png}`);
  await page.locator('#crop-zoom').fill('2');
  await page.locator('#crop-viewport').press('ArrowRight');
  await page.locator('#crop-cancel').click();
  await expect(page.locator('.profile-avatar img')).toHaveAttribute('src', cropped);
  await page.locator('#adjust-library-avatar').click(); await page.locator('#crop-reset').click(); await page.locator('#crop-apply').click();
  await expect(page.locator('.profile-avatar img')).not.toHaveAttribute('src', cropped);
});

test('layout settings fit the mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page); await page.getByRole('button', { name: '预览', exact: true }).click();
  await page.locator('.settings summary').click();
  const box = await page.locator('.settings-popover').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
