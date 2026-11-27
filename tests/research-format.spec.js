import { test, expect } from './fixtures.js';
const preview = (page) => page.frameLocator('#resume-preview');

test('research progress is selectable and published progress is hidden; venue emphasis survives backup and reload', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.locator('#nav-library').click(); await page.locator('[data-category="research"]').click(); await page.locator('#add-entry').click();
  await page.getByLabel('成果 / 论文名称', { exact: true }).fill('格式测试论文');
  await page.getByLabel('期刊 / 会议 / 机构', { exact: true }).fill('Nature Communications');
  await page.getByLabel('作者（用 **姓名** 标记本人）', { exact: true }).fill('**Fan Z.**, Han B.');
  await page.getByLabel('成果等级 / 影响因子', { exact: true }).fill('IF=8.6');
  await page.getByLabel('成果进度', { exact: true }).selectOption('Published');
  await page.getByLabel('期刊 / 会议名称加粗', { exact: true }).check();
  await page.locator('#entry-form').getByRole('button', { name: '保存条目' }).click();
  await expect(page.locator('.research-tags')).toContainText('Published');
  await expect(page.locator('.entry-meta strong')).toHaveText('Nature Communications');
  await page.locator('#nav-compose').click(); await page.locator('#new-resume').click();
  await page.locator('#resume-name-input').fill('成果排版'); await page.locator('#name-form').getByRole('button', { name: '保存', exact: true }).click();
  await expect(preview(page).locator('.research-venue')).toHaveText('Nature Communications');
  await expect(preview(page).locator('.research-annotations')).toHaveText('(IF=8.6)');
  await expect(preview(page).locator('body')).not.toContainText('Published');
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件'); await page.reload();
  await expect(preview(page).locator('.research-venue')).toHaveText('Nature Communications');
  await page.locator('#nav-library').click(); await page.locator('[data-category="research"]').click();
  const downloading = page.waitForEvent('download'); await page.locator('#backup-download-button').click();
  const stream = await (await downloading).createReadStream(); let text = ''; for await (const chunk of stream) text += chunk.toString('utf8');
  expect(JSON.parse(text).library.entries.research[0]).toMatchObject({ status: 'Published', venueBold: true });
  await page.locator('.entry-card').getByRole('button', { name: '编辑', exact: true }).click();
  await expect(page.getByLabel('成果进度', { exact: true })).toHaveValue('Published');
  await expect(page.getByLabel('期刊 / 会议名称加粗', { exact: true })).toBeChecked();
  await page.getByLabel('成果进度', { exact: true }).selectOption('under review');
  await page.getByLabel('期刊 / 会议名称加粗', { exact: true }).uncheck();
  await page.locator('#entry-form').getByRole('button', { name: '保存条目' }).click();
  await page.locator('#nav-compose').click(); await page.locator('#compose-button').click();
  await expect(preview(page).locator('.research-venue')).toHaveCount(0);
  await expect(preview(page).locator('.research-annotations')).toHaveText('(IF=8.6 · under review)');
});

test('older generated drafts hide published annotations without losing other achievement details', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.getByRole('tab', { name: '源码编辑' }).click();
  await page.locator('#markdown-editor').fill('# 姓名\n\n## 科研成果\n\n<p class="research-citation">论文 A. <span class="research-annotations">(IF=8.6 · Published)</span></p>\n\n<p class="research-citation">论文 B. <span class="research-annotations">(published)</span></p>');
  await expect(preview(page).locator('.research-annotations')).toHaveText('(IF=8.6)');
  await expect(preview(page).locator('body')).not.toContainText('Published');
});
