import { test, expect, createWorkspaceMock } from './fixtures.js';

async function ready(page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.locator('#nav-library').click();
}

test('a separate browser context and localhost address read the same server workspace', async ({ page, context, browser }) => {
  const shared = createWorkspaceMock();
  await context.route('**/api/workspace', shared);
  await ready(page);
  await page.locator('[data-basic="name"]').fill('跨浏览器资料');
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件');
  const second = await browser.newContext({ baseURL: 'http://localhost:5173' });
  try {
    await second.route('**/api/workspace', shared);
    const other = await second.newPage();
    await ready(other);
    await expect(other.locator('[data-basic="name"]')).toHaveValue('跨浏览器资料');
    await expect(other.locator('#workbench-save')).toHaveText('本机文件存储 · 跨浏览器共享');
    // Merely opening another browser must not advance the revision or cause a conflict.
    await page.locator('[data-basic="title"]').fill('同一份持久化资料');
    await expect(page.locator('#save-status')).toHaveText('已保存到本机文件');
    await other.reload({ waitUntil: 'domcontentloaded' });
    await expect(other.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
    await other.locator('#nav-library').click();
    await expect(other.locator('[data-basic="title"]')).toHaveValue('同一份持久化资料');
  } finally { await second.close(); }
});

test('simultaneous browsers preserve a conflicting local draft for recovery after reload', async ({ page, context, browser }) => {
  const shared = createWorkspaceMock();
  await context.route('**/api/workspace', shared);
  await ready(page);
  await page.locator('[data-basic="name"]').fill('原资料');
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件');
  const second = await browser.newContext({ baseURL: 'http://127.0.0.1:5173' });
  try {
    await second.route('**/api/workspace', shared);
    const other = await second.newPage();
    await ready(other);
    await other.locator('[data-basic="title"]').fill('其他浏览器的更新');
    await expect(other.locator('#save-status')).toHaveText('已保存到本机文件');
    await page.locator('[data-basic="phone"]').fill('123456789');
    await expect(page.locator('#workbench-save')).toHaveText('有保存冲突 · 请先备份当前稿');
    page.once('dialog', (dialog) => dialog.accept());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
    await page.locator('#nav-library').click();
    await expect(page.locator('[data-basic="title"]')).toHaveValue('其他浏览器的更新');
    await expect(page.locator('[data-basic="phone"]')).toHaveValue('');
    await expect(page.locator('#recover-draft-button')).toBeVisible();
    const downloaded = page.waitForEvent('download');
    await page.locator('#recover-draft-button').click();
    const download = await downloaded;
    const stream = await download.createReadStream();
    let text = '';
    for await (const chunk of stream) text += chunk.toString('utf8');
    expect(JSON.parse(text).library.basic.phone).toBe('123456789');
  } finally { await second.close(); }
});

test('existing browser-only material is automatically migrated when the file service is added', async ({ page, context }) => {
  await context.route('**/api/workspace', (route) => route.fulfill({ status: 404, json: { error: 'Static site' } }));
  await ready(page);
  await page.locator('[data-basic="name"]').fill('已有浏览器资料');
  await expect(page.locator('#workbench-save')).toHaveText('已保存到此浏览器 · 暂不跨浏览器共享');
  await context.route('**/api/workspace', createWorkspaceMock());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toHaveAttribute('data-workbench-ready', 'true');
  await page.locator('#nav-library').click();
  await expect(page.locator('[data-basic="name"]')).toHaveValue('已有浏览器资料');
  await expect(page.locator('#save-status')).toHaveText('已保存到本机文件');
});
