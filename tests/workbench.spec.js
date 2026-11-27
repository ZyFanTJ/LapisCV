import { test, expect } from './fixtures.js';

const preview = (page) => page.frameLocator('#resume-preview');
async function start(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
}
async function addEntry(page, category, fields, description) {
  await page.locator(`#library-nav [data-category="${category}"]`).click();
  await page.locator('#add-entry').click();
  for (const [key, value] of Object.entries(fields)) {
    const input = page.locator(`#entry-fields [name="${key}"]`);
    if (key === 'status') await input.selectOption(value); else await input.fill(value);
  }
  await page.locator('#entry-description').fill(description);
  await page.locator('#entry-form').getByRole('button', { name: '保存条目' }).click();
}
async function newResume(page, name) {
  await page.locator('#nav-compose').click();
  await page.getByRole('tab', { name: '选材与设置' }).click();
  await page.locator('#new-resume').click();
  await page.locator('#resume-name-input').fill(name);
  await page.locator('#name-form').getByRole('button', { name: '保存', exact: true }).click();
}

test('maintains independent structured material, selected drafts, and history', async ({ page }) => {
  await start(page);
  await page.locator('#nav-library').click();
  await page.locator('[data-basic="name"]').fill('林晓');
  await page.locator('[data-basic="title"]').fill('后端工程师');
  await page.locator('[data-basic="email"]').fill('lin@example.com');
  await addEntry(page, 'education', { school: '示例大学', degree: '硕士', major: '计算机', start: '2021.09', end: '2024.06' }, '- 研究信息检索');
  await addEntry(page, 'projects', { name: '检索项目', role: '开发负责人' }, '- 延迟从 200 ms 降至 100 ms');
  await addEntry(page, 'projects', { name: '校园活动', role: '志愿者' }, '- 组织校园活动');
  await addEntry(page, 'research', { title: '检索论文', venue: '示例期刊', authors: '第一作者', date: '2024.06' }, '- 研究检索性能');
  await page.screenshot({ path: 'test-results/library.png' });
  await newResume(page, '后端岗位');
  await expect(preview(page).locator('h1')).toHaveText('林晓');
  await expect(preview(page).locator('body')).toContainText('检索论文');
  await page.locator('.selection-item label').filter({ hasText: '校园活动' }).getByRole('checkbox').uncheck();
  await page.locator('#compose-button').click();
  await expect(preview(page).locator('body')).not.toContainText('校园活动');
  await page.getByRole('button', { name: '调整检索项目 · 开发负责人' }).click();
  await page.locator('#adjust-description').fill('- 独立简历描述，延迟从 200 ms 降至 100 ms');
  await page.locator('#save-adjust').click();
  await page.locator('#compose-button').click();
  await expect(preview(page).locator('body')).toContainText('独立简历描述');
  await page.locator('#nav-library').click();
  await page.locator('#library-nav [data-category="projects"]').click();
  await expect(page.locator('.entry-card').first()).toContainText('- 延迟从 200 ms 降至 100 ms');
  await expect(page.locator('.entry-card').first()).not.toContainText('独立简历描述');
  await page.locator('#nav-compose').click();
  await page.getByRole('tab', { name: '源码编辑' }).click();
  await page.locator('#markdown-editor').fill('# 人工调整的简历\n\n保留这段文字');
  await page.getByRole('tab', { name: '选材与设置' }).click();
  await page.locator('#compose-button').click();
  await page.locator('#confirm-action').click();
  await page.locator('#history-button').click();
  await expect(page.locator('#history-list')).toContainText('保留这段文字');
  await page.locator('#history-list .history-item').first().getByRole('button', { name: '恢复此稿' }).click();
  await expect(page.locator('#markdown-editor')).toHaveValue(/保留这段文字/);
  await expect(page.locator('#workbench-save')).toHaveText('已保存到本机文件 · 跨浏览器共享');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await expect(page.locator('#markdown-editor')).toHaveValue(/保留这段文字/);
  await page.screenshot({ path: 'test-results/workbench.png' });
});

test('AI suggestions are reviewed and applied only to the selected resume', async ({ page }) => {
  await page.route('**/api/ai/settings', (route) => route.fulfill({ json: { baseUrl: 'https://example.com/v1', model: 'test-model', configured: true, hasApiKey: true } }));
  let sent;
  await page.route('**/api/ai/polish', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { text: '- 优化原有检索流程，延迟从 200 ms 降至 100 ms', model: 'test-model' } });
  });
  await start(page);
  await page.locator('#nav-library').click();
  await page.locator('[data-basic="name"]').fill('林晓');
  await addEntry(page, 'projects', { name: '检索项目' }, '- 延迟从 200 ms 降至 100 ms');
  await newResume(page, '技术岗位');
  await page.locator('#target-job').fill('后端工程师');
  await page.locator('#ai-open-button').click();
  await page.locator('#ai-scope').selectOption({ label: '检索项目' });
  await page.locator('#ai-generate').click();
  await expect(page.locator('#ai-suggestion')).toHaveValue(/优化原有检索流程/);
  expect(sent.text).toBe('- 延迟从 200 ms 降至 100 ms');
  expect(sent.targetJob).toBe('后端工程师');
  await expect(preview(page).locator('body')).not.toContainText('优化原有检索流程');
  await page.locator('#ai-suggestion').fill('- 人工复核后的描述，延迟从 200 ms 降至 100 ms');
  await page.screenshot({ path: 'test-results/ai-review.png' });
  await page.locator('#ai-apply').click();
  await expect(preview(page).locator('body')).toContainText('人工复核后的描述');
  await page.locator('#nav-library').click();
  await page.locator('#library-nav [data-category="projects"]').click();
  await expect(page.locator('.entry-card')).not.toContainText('人工复核后的描述');
  await newResume(page, '科研岗位');
  await expect(preview(page).locator('body')).not.toContainText('人工复核后的描述');
});

test('backups contain the material library and independent resumes, without AI credentials', async ({ page }) => {
  await start(page);
  await page.locator('#nav-library').click();
  await page.locator('[data-basic="name"]').fill('备份测试');
  await addEntry(page, 'research', { title: '研究成果' }, '- 原始科研描述');
  await newResume(page, '科研简历');
  await page.locator('#nav-library').click();
  const downloaded = page.waitForEvent('download');
  await page.locator('#backup-download-button').click();
  const download = await downloaded;
  const stream = await download.createReadStream();
  let text = '';
  for await (const chunk of stream) text += chunk.toString('utf8');
  const backup = JSON.parse(text);
  expect(backup.library.basic.name).toBe('备份测试');
  expect(backup.library.entries.research[0].title).toBe('研究成果');
  expect(backup.resumes).toHaveLength(2);
  expect(text).not.toContain('apiKey');
  await page.locator('#library-nav [data-category="basic"]').click();
  await page.locator('[data-basic="name"]').fill('后来的修改');
  await page.locator('#backup-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.locator('#confirm-action').click();
  await expect(page.locator('[data-basic="name"]')).toHaveValue('备份测试');
  await page.locator('#nav-compose').click();
  await expect(preview(page).locator('h1')).toHaveText('备份测试');
});

test('mobile users can maintain the library and select material', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await page.locator('#nav-library').click();
  await page.locator('[data-basic="name"]').fill('手机资料');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'test-results/mobile-library.png', fullPage: true });
  await page.locator('#nav-compose').click();
  await page.getByRole('tab', { name: '选材与设置' }).click();
  await expect(page.locator('.source-panel')).toBeVisible();
  await page.getByRole('tab', { name: '源码编辑' }).click();
  await expect(page.locator('#markdown-editor')).toBeVisible();
});

test('research author emphasis and achievement annotations survive editing, preview, and reload', async ({ page }) => {
  await start(page);
  await page.locator('#nav-library').click();
  await addEntry(page, 'research', { title: '信号识别论文', kind: '论文', authors: '**Z. Fan**, Z. Fan, Y. Lin, Q. Shi, et al.', venue: 'IEEE 期刊', date: '2023', grade: 'IF=8.6', status: 'Accept' }, '');
  await expect(page.locator('.entry-card strong')).toHaveText('Z. Fan');
  await expect(page.locator('.entry-card')).toContainText('IF=8.6');
  await addEntry(page, 'research', { title: '信号识别增量学习方法', kind: '专利', authors: '**范兆宇**，涂涯，史清江', date: '2023', status: '已公开', identifier: '202310801169.6' }, '');
  await newResume(page, '科研成果版');
  const citations = preview(page).locator('.research-citation');
  await expect(citations).toHaveCount(2);
  await expect(citations.first().locator('strong')).toHaveText('Z. Fan');
  await expect(citations.first()).toHaveText(/Z\. Fan, Z\. Fan.*\(IF=8\.6 · Accept\)$/);
  await expect(citations.last().locator('strong')).toHaveText('范兆宇');
  await expect(citations.last()).toContainText('202310801169.6');
  await expect(page.locator('#workbench-save')).toHaveText('已保存到本机文件 · 跨浏览器共享');
  await page.reload();
  await expect(citations.first().locator('strong')).toHaveText('Z. Fan');
  await expect(citations.last()).toHaveText(/\(已公开\)$/);
});

test('library avatars can be selected independently and copied resumes retain separate edits', async ({ page }) => {
  await start(page);
  await page.locator('#nav-library').click();
  await page.locator('[data-basic="name"]').fill('头像测试');
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
  await page.locator('#library-avatar-file').setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: image });
  await page.locator('#crop-apply').click();
  await expect(page.locator('.profile-avatar img')).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
  await newResume(page, '含头像版本');
  await expect(preview(page).locator('img.avatar')).toHaveCount(1);
  await page.locator('#duplicate-resume').click();
  await page.locator('#resume-name-input').fill('无头像版本');
  await page.locator('#name-form').getByRole('button', { name: '保存', exact: true }).click();
  await page.locator('#include-avatar').uncheck();
  await page.locator('#compose-button').click();
  await expect(preview(page).locator('img.avatar')).toHaveCount(0);
  await page.locator('#resume-select').selectOption({ label: '含头像版本' });
  await expect(preview(page).locator('img.avatar')).toHaveCount(1);
  await page.locator('#delete-resume').click();
  await page.locator('#confirm-action').click();
  await expect(page.locator('#resume-select option')).toHaveCount(2);
  await page.locator('#nav-library').click();
  await expect(page.locator('.profile-avatar img')).toHaveCount(1);
});
