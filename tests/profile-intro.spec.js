import { test, expect } from './fixtures.js';
const preview = (page) => page.frameLocator('#resume-preview');

test('research introduction and GitHub / AI profile appear at the top, persist, export and can be selected independently', async ({ page, context }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' }); await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.locator('#nav-library').click();
  for (const [key, value] of Object.entries({ name: '范兆宇', phone: '123456', github: 'https://github.com/ZyFanTJ', website: 'https://zyfan.zone/', tokenUsage: '206.6 亿', codexPlan: 'Pro20x', claudePlan: '5x', geminiPlan: 'Pro 5x', summary: '研究 Agentic AI 与多智能体协同。参与医疗大模型和分子建模。' })) await page.locator(`[data-basic="${key}"]`).fill(value);
  await page.locator('#nav-compose').click(); await page.locator('#new-resume').click();
  await page.locator('#resume-name-input').fill('研究方向版'); await page.locator('#name-form').getByRole('button', { name: '保存', exact: true }).click();
  const links = preview(page).locator('.cv-contact-item').filter({ hasText: 'https://github.com/ZyFanTJ' }).locator('a');
  await expect(links).toHaveText(['https://github.com/ZyFanTJ', 'https://zyfan.zone']);
  await expect(links.nth(0)).toHaveAttribute('href', 'https://github.com/ZyFanTJ');
  await expect(links.nth(1)).toHaveAttribute('href', 'https://zyfan.zone/');
  const homepageLabel = preview(page).locator('.cv-contact-item > a + .cv-website-label');
  await expect(homepageLabel).toHaveText('主页');
  await expect(homepageLabel).toHaveCSS('border-inline-start-width', '1px');
  await expect(preview(page).locator('.cv-ai-profile')).toHaveText('累计 Token 消耗量20.66 B CodexPro20x Claude5x GeminiPro 5x');
  await expect(preview(page).locator('img.cv-brand-icon')).toHaveCount(3);
  const icons = await preview(page).locator('img.cv-brand-icon').evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
    return images.map((image) => ({ source: /^data:image\/(?:png|svg\+xml);base64,/.test(image.src), width: image.naturalWidth, height: image.naturalHeight }));
  });
  for (const icon of icons) { expect(icon.source).toBe(true); expect(icon.width).toBeGreaterThan(0); expect(icon.height).toBe(icon.width); }
  await expect(preview(page).locator('.cv-intro')).toContainText('研究 Agentic AI');
  await expect(preview(page).locator('.cv-intro h2')).toHaveCount(0);
  const introPosition = await preview(page).locator('.cv-intro').evaluate((intro) => ({ afterHeader: intro.previousElementSibling.classList.contains('cv-header'), top: intro.getBoundingClientRect().top, headerBottom: intro.previousElementSibling.getBoundingClientRect().bottom }));
  expect(introPosition.afterHeader).toBe(true); expect(introPosition.top).toBeGreaterThanOrEqual(introPosition.headerBottom);
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件'); await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(preview(page).locator('.cv-ai-profile')).toContainText('20.66 B');
  await expect(preview(page).locator('.cv-claude-badge')).toContainText('5x');
  await expect(preview(page).locator('.cv-gemini-badge')).toContainText('Pro 5x');
  await expect(preview(page).locator('.cv-intro')).toContainText('医疗大模型');
  const html = await preview(page).locator('html').evaluate((root) => root.outerHTML);
  const print = await context.newPage(); await print.setContent(html); await print.evaluate(() => document.fonts.ready);
  await print.pdf({ path: 'test-results/profile-introduction.pdf', preferCSSPageSize: true, printBackground: true }); await print.close();
  await page.locator('#include-contact').uncheck(); await page.locator('#compose-button').click();
  await expect(preview(page).locator('.cv-header')).not.toContainText('123456');
  await expect(preview(page).locator('.cv-header')).not.toContainText('https://zyfan.zone');
  await expect(preview(page).locator('.cv-header')).toContainText('https://github.com/ZyFanTJ');
  await page.locator('#include-github').uncheck(); await page.locator('#include-ai-profile').uncheck(); await page.locator('#include-summary').uncheck(); await page.locator('#compose-button').click();
  await expect(preview(page).locator('.cv-ai-profile, .cv-intro')).toHaveCount(0);
  await expect(preview(page).locator('.cv-header')).not.toContainText('GitHub');
  await page.locator('#nav-library').click();
  await expect(page.locator('[data-basic="tokenUsage"]')).toHaveValue('20.66 B');
  await expect(page.locator('[data-basic="claudePlan"]')).toHaveValue('5x');
  await expect(page.locator('[data-basic="geminiPlan"]')).toHaveValue('Pro 5x');
  await expect(page.locator('[data-basic="summary"]')).toHaveValue(/研究 Agentic AI/);
});
