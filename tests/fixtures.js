import { test as base, expect } from '@playwright/test';

// Browser tests must never read or overwrite the user's shared workspace file.
export function createWorkspaceMock(initialModel = null) {
  let state = { revision: initialModel ? 1 : 0, model: initialModel, storage: 'file' };
  return async (route) => {
    const request = route.request();
    if (request.method() === 'GET') { await route.fulfill({ json: state }); return; }
    const input = request.postDataJSON();
    if (input.revision !== state.revision) { await route.fulfill({ status: 409, json: { code: 'revision_conflict', error: '其他浏览器已更新资料。当前编辑稿已保留，请导出备份后刷新。' } }); return; }
    state = { revision: state.revision + 1, model: input.model, storage: 'file' };
    await route.fulfill({ json: { revision: state.revision, storage: 'file' } });
  };
}

export const test = base.extend({
  isolateWorkspace: [async ({ context }, use) => {
    await context.route('**/api/workspace', createWorkspaceMock());
    await use();
  }, { auto: true }],
});
export { expect };
