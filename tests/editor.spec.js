import { test, expect } from './fixtures.js';
import { mkdir, writeFile } from 'node:fs/promises';

const preview = (page) => page.frameLocator('#resume-preview');
test.beforeEach(async ({ page }) => { await page.addInitScript(() => sessionStorage.setItem('lapiscv.pane', '1')); });

test('renders the original template and persists edits and layout', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(preview(page).locator('h1')).toHaveText('八爪猫');
  await expect(preview(page).locator('.entry-title')).not.toHaveCount(0);
  await expect(preview(page).locator('[data-section="experience"]')).toHaveCount(1);
  await expect(preview(page).locator('[data-section="projects"]')).toHaveCount(1);
  await page.locator('#markdown-editor').fill('# 测试简历\n\n## 工作经历\n\n- **完成项目** [项目链接](https://example.com)');
  await expect(preview(page).locator('h1')).toHaveText('测试简历');
  await expect(preview(page).locator('strong')).toHaveText('完成项目');
  await page.locator('.settings summary').click();
  await page.getByRole('button', { name: '经典 Classic' }).click();
  await page.locator('#font-size').selectOption('11');
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#markdown-editor')).toHaveValue(/测试简历/);
  await page.locator('.settings summary').click();
  await expect(page.getByRole('button', { name: '经典 Classic' })).toHaveAttribute('aria-pressed', 'true');
  await expect(preview(page).locator('li').first()).toHaveCSS('font-size', '14.6667px');
  expect(errors).toEqual([]);
});

test('imports and downloads Markdown without losing source', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const source = '# 张三\n\n<div class="entry-title"><h3>工程师</h3><p>2024—2026</p></div>\n\n- 熟悉 JavaScript\n';
  await page.locator('#markdown-file').setInputFiles({ name: 'resume.md', mimeType: 'text/markdown', buffer: Buffer.from(source) });
  await page.getByRole('button', { name: '替换', exact: true }).click();
  await expect(page.locator('#markdown-editor')).toHaveValue(source);
  await expect(preview(page).locator('h1')).toHaveText('张三');
  await expect(preview(page).locator('h3')).toHaveText('工程师');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: '保存 .md' }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe('张三.md');
  const stream = await download.createReadStream();
  let contents = '';
  for await (const chunk of stream) contents += chunk.toString('utf8');
  expect(contents).toBe(source);
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: '取消', exact: true }).click();
  await expect(page.locator('#markdown-editor')).toHaveValue(source);
});

test('keeps resume HTML but removes executable imported content', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#markdown-editor').fill('# 安全预览\n\n<script>parent.document.body.dataset.compromised="yes"</script>\n<img src="x" onerror="parent.document.body.dataset.compromised=\'yes\'">\n<a href="javascript:alert(1)">链接</a>\n<iframe src="https://example.com"></iframe>\n<style>body{display:none}</style>\n<div class="entry-title"><h3>保留标题</h3></div>');
  await expect(preview(page).locator('h1')).toHaveText('安全预览');
  await expect(preview(page).locator('h3')).toHaveText('保留标题');
  expect(await page.locator('body').getAttribute('data-compromised')).toBeNull();
  await expect(preview(page).locator('script, iframe, [onerror], a[href^="javascript:"]')).toHaveCount(0);
  await expect(preview(page).locator('body > style')).toHaveCount(0);
});

test('exports the latest draft with loaded fonts, A4 layout, and page breaks', async ({ page, context }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#markdown-editor').fill('# 导出测试\n\n这是第一页的中文内容。\n\n---\n\n## 第二页\n\n[保留链接](https://example.com)\n\n- 第二页内容');
  await expect(preview(page).locator('h1')).toHaveText('导出测试');
  await page.evaluate(() => {
    window.printedResume = null;
    const iframe = document.querySelector('#resume-preview');
    const stubPrint = () => {
      iframe.contentWindow.print = () => { window.printedResume = iframe.contentDocument.documentElement.outerHTML; };
    };
    iframe.addEventListener('load', stubPrint);
    stubPrint();
  });
  await page.getByRole('button', { name: '导出 PDF' }).click();
  await expect.poll(() => page.evaluate(() => window.printedResume)).toContain('这是第一页的中文内容');
  const html = await page.evaluate(() => window.printedResume);
  const printPage = await context.newPage();
  await printPage.goto('/', { waitUntil: 'domcontentloaded' });
  await printPage.setContent(html);
  await printPage.evaluate(() => document.fonts.ready);
  await expect(printPage.locator('body')).toHaveCSS('width', '793.688px');
  await mkdir('test-results', { recursive: true });
  await printPage.pdf({ path: 'test-results/resume-export.pdf', preferCSSPageSize: true, printBackground: true });
  await writeFile('test-results/print-preview.html', html);
  await printPage.close();
});

test('supports mobile editing and keeps the preview inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#markdown-editor').fill('# 手机编辑\n\n## 教育经历\n\n- 实时预览');
  await page.getByRole('button', { name: '预览', exact: true }).click();
  await expect(page.locator('.preview-panel')).toBeVisible();
  await expect(preview(page).locator('h1')).toHaveText('手机编辑');
  await page.waitForFunction(() => document.querySelector('#resume-preview').contentDocument.fonts.status === 'loaded');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'test-results/mobile.png', fullPage: true });
  await page.getByRole('button', { name: '编辑', exact: true }).click();
  await expect(page.locator('#markdown-editor')).toBeVisible();
});

test('shows the desktop layout and shrinks the paper after replacing long content', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(preview(page).locator('h1')).toHaveText('八爪猫');
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(1000);
  await page.waitForFunction(() => document.querySelector('#resume-preview').contentDocument.fonts.status === 'loaded');
  await page.screenshot({ path: 'test-results/desktop.png', fullPage: true });
  await page.locator('#markdown-editor').fill('# 长简历\n\n' + '- 工作经历描述\n'.repeat(100));
  await expect.poll(() => page.locator('#resume-preview').evaluate((el) => parseFloat(el.style.height))).toBeGreaterThan(2000);
  await page.locator('#markdown-editor').fill('# 短简历');
  await expect.poll(() => page.locator('#resume-preview').evaluate((el) => parseFloat(el.style.height))).toBe(1123);
});
