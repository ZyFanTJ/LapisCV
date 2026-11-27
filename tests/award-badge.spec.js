import { test, expect } from './fixtures.js';
const preview = (page) => page.frameLocator('#resume-preview');

test('honor badge hides issuer, aligns with certificates, preserves facts in backups and can revert to text', async ({ page, context }) => {
  await page.goto('/'); await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.locator('#nav-library').click(); await page.locator('[data-category="awards"]').click(); await page.locator('#add-entry').click();
  await page.getByLabel('奖项 / 证书名称', { exact: true }).fill('博士国家奖学金');
  await page.getByLabel('颁发单位', { exact: true }).fill('中华人民共和国教育部');
  await page.getByLabel('获得时间', { exact: true }).fill('2024.9');
  await page.getByLabel('奖项展示方式', { exact: true }).selectOption('badge');
  await page.locator('#entry-form').getByRole('button', { name: '保存条目' }).click();
  await expect(page.locator('.honor-title')).toHaveText('博士国家奖学金');
  for (const level of [4, 6]) {
    await page.locator('#add-entry').click();
    await page.getByLabel('奖项 / 证书名称', { exact: true }).fill(`CET-${level}`);
    await page.locator('#entry-form').getByRole('button', { name: '保存条目' }).click();
  }
  await page.locator('#nav-compose').click(); await page.locator('#new-resume').click();
  await page.locator('#resume-name-input').fill('荣誉版'); await page.locator('#name-form').getByRole('button', { name: '保存', exact: true }).click();
  const badge = preview(page).locator('.award-badge-entry');
  await expect(badge).not.toContainText('中华人民共和国教育部'); await expect(badge).toContainText('2024.9');
  await expect(preview(page).locator('.honor-seal')).toHaveCount(0);
  const rows = await preview(page).locator('.credential-badge').evaluateAll((badges) => badges.map((badge) => ({ top: badge.getBoundingClientRect().top, height: badge.getBoundingClientRect().height })));
  expect(rows).toHaveLength(3);
  for (const row of rows) { expect(Math.abs(row.top - rows[0].top)).toBeLessThan(1); expect(Math.abs(row.height - rows[0].height)).toBeLessThan(1); }
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件'); await page.reload();
  await expect(preview(page).locator('.honor-title')).toHaveText('博士国家奖学金');
  const html = await preview(page).locator('html').evaluate((root) => root.outerHTML);
  const print = await context.newPage(); await print.setContent(html); await print.emulateMedia({ media: 'print' });
  await expect(print.locator('.honor-badge')).toHaveCSS('print-color-adjust', 'exact');
  await print.pdf({ path: 'test-results/honor-badge.pdf', preferCSSPageSize: true, printBackground: true }); await print.close();
  await page.locator('#nav-library').click(); await page.locator('[data-category="awards"]').click();
  const downloading = page.waitForEvent('download'); await page.locator('#backup-download-button').click();
  const stream = await (await downloading).createReadStream(); let text = ''; for await (const chunk of stream) text += chunk.toString('utf8');
  expect(JSON.parse(text).library.entries.awards[0]).toMatchObject({ awardStyle: 'badge', issuer: '中华人民共和国教育部', date: '2024.9' });
  await page.locator('.entry-card').first().getByRole('button', { name: '编辑', exact: true }).click();
  await expect(page.getByLabel('奖项展示方式', { exact: true })).toHaveValue('badge');
  await page.getByLabel('奖项展示方式', { exact: true }).selectOption('');
  await page.locator('#entry-form').getByRole('button', { name: '保存条目' }).click();
  await page.locator('#nav-compose').click(); await page.locator('#compose-button').click();
  await expect(preview(page).locator('.honor-badge')).toHaveCount(0);
  await expect(preview(page).locator('.award-entry')).toContainText('博士国家奖学金');
  await expect(preview(page).locator('.award-entry')).toContainText('中华人民共和国教育部');
});
