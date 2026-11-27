import { test, expect } from './fixtures.js';
const preview = (page) => page.frameLocator('#resume-preview');
async function start(page) { await page.goto('/'); await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true'); }
async function add(page, category, fields) {
  await page.locator(`#library-nav [data-category="${category}"]`).click(); await page.locator('#add-entry').click();
  for (const [key, value] of Object.entries(fields)) {
    const input = page.locator(`#entry-fields [name="${key}"]`);
    if (key === 'kind') await input.selectOption(value); else await input.fill(value);
  }
  await page.locator('#entry-form').getByRole('button', { name: '保存条目' }).click();
}

test('left workspace tabs show one panel and retain edits, cursor and scroll across switching', async ({ page }) => {
  await start(page);
  await expect(page.locator('.source-panel')).toBeVisible(); await expect(page.locator('.editor-panel')).toBeHidden();
  await page.getByRole('tab', { name: '源码编辑' }).click();
  await expect(page.locator('.source-panel')).toBeHidden(); await expect(page.locator('.editor-panel')).toBeVisible();
  const text = '# 页签测试\n\n' + '- 经历内容\n'.repeat(80);
  await page.locator('#markdown-editor').fill(text);
  await page.locator('#markdown-editor').evaluate((editor) => { editor.setSelectionRange(20, 24); editor.scrollTop = 200; });
  await page.getByRole('tab', { name: '选材与设置' }).click();
  await expect(preview(page).locator('h1')).toHaveText('页签测试');
  await page.getByRole('tab', { name: '源码编辑' }).click();
  await expect(page.locator('#markdown-editor')).toHaveValue(text);
  expect(await page.locator('#markdown-editor').evaluate((editor) => editor.selectionStart)).toBe(20);
  expect(await page.locator('#markdown-editor').evaluate((editor) => editor.scrollTop)).toBe(200);
  await page.getByRole('tab', { name: '源码编辑' }).press('ArrowLeft');
  await expect(page.getByRole('tab', { name: '选材与设置' })).toHaveAttribute('aria-selected', 'true');
});

test('education is degree-first, doctoral-first with embedded school logos; awards share a row and certificates use badges', async ({ page, context }) => {
  await start(page); await page.locator('#nav-library').click();
  await add(page, 'education', { school: '同济大学', degree: '本科', college: '软件学院', major: '软件工程', start: '2015', end: '2019' });
  await add(page, 'education', { school: '同济大学', degree: '博士', college: '计算机科学与技术学院', major: '软件工程', start: '2024', end: '至今' });
  await add(page, 'education', { school: '同济大学', degree: '硕士', major: '软件工程', start: '2021', end: '2024' });
  await add(page, 'awards', { title: '优秀毕业生', issuer: '同济大学', date: '2024', kind: '奖项' });
  await add(page, 'awards', { title: '大学英语四级（CET-4）', kind: '证书', badge: 'CET-4' });
  await add(page, 'awards', { title: '大学英语六级（CET-6）', kind: '证书', badge: 'CET-6' });
  await expect(page.locator('.credential-badge')).toHaveCount(2);
  await page.locator('#nav-compose').click(); await page.locator('#new-resume').click();
  await page.locator('#resume-name-input').fill('教育证书版'); await page.locator('#name-form').getByRole('button', { name: '保存', exact: true }).click();
  await expect(preview(page).locator('.education-degree')).toHaveText(['博士', '硕士', '本科']);
  await expect(preview(page).locator('.school-logo')).toHaveCount(3);
  await expect(preview(page).locator('.school-logo').first()).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(preview(page).locator('.award-entry h3')).toHaveText('优秀毕业生同济大学');
  await expect(preview(page).locator('.credential-label')).toHaveText(['CET-4', 'CET-6']);
  const geometry = await preview(page).locator('.award-entry').evaluate((row) => [...row.querySelectorAll('h3 span')].map((el) => el.getBoundingClientRect().top));
  expect(Math.abs(geometry[0] - geometry[1])).toBeLessThan(4);
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件'); await page.reload();
  await expect(preview(page).locator('.credential-label')).toHaveText(['CET-4', 'CET-6']);
  const html = await preview(page).locator('html').evaluate((element) => element.outerHTML);
  const print = await context.newPage(); await print.setContent(html); await print.evaluate(() => document.fonts.ready);
  await print.emulateMedia({ media: 'print' });
  await expect(print.locator('.credential-value').first()).toHaveCSS('background-color', 'rgb(8, 127, 192)');
  await print.pdf({ path: 'test-results/education-certificates.pdf', preferCSSPageSize: true, printBackground: true }); await print.close();
});

test('legacy education drafts are reordered with their descriptions and remain editable', async ({ page }) => {
  await start(page); await page.getByRole('tab', { name: '源码编辑' }).click();
  const text = '# 姓名\n\n## 教育经历\n\n<div class="entry-title"><h3>同济大学 · 软件学院 · 本科 · 软件工程</h3><p>2015–2019</p></div>\n\n本科描述\n\n<div class="entry-title"><h3>同济大学 · 计算机学院 · 博士 · 软件工程</h3><p>2024–至今</p></div>\n\n博士描述\n';
  await page.locator('#markdown-editor').fill(text);
  await expect(preview(page).locator('.education-degree')).toHaveText(['博士', '本科']);
  await expect(preview(page).locator('[data-section="education"]')).toHaveText(/博士.*博士描述.*本科.*本科描述/s);
  await expect(page.locator('#markdown-editor')).toHaveValue(text);
});
