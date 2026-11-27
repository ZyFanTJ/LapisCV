import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtemp, readFile, writeFile, unlink, rmdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createWorkspaceMiddleware } from '../server/workspace.mjs';
import { emptyLibrary, createResume } from '../web/domain.js';

const makeModel = (name) => {
  const library = emptyLibrary();
  library.basic.name = name;
  const resume = createResume(library);
  return { version: 1, library, resumes: [resume], activeResumeId: resume.id };
};
async function request(middleware, method, input, headers = {}) {
  const req = Readable.from(input ? [Buffer.from(JSON.stringify(input))] : []);
  Object.assign(req, { url: '/api/workspace', method, headers: { host: '127.0.0.1:5173', 'content-type': 'application/json', ...headers } });
  let result;
  const res = { writeHead(status) { this.status = status; }, end(body) { result = { status: this.status, body: JSON.parse(body) }; } };
  await middleware(req, res);
  return result;
}
async function withWorkspace(run) {
  const directory = await mkdtemp(join(tmpdir(), 'lapiscv-workspace-test-'));
  try { await run(join(directory, 'workspace.json')); }
  finally { for (const file of await readdir(directory)) await unlink(join(directory, file)); await rmdir(directory); }
}

test('workspaces survive middleware restarts and retain the previous file', async () => withWorkspace(async (filePath) => {
  const first = createWorkspaceMiddleware({ filePath });
  const initial = await request(first, 'GET');
  assert.equal(initial.body.model, null);
  assert.equal(initial.body.revision, 0);
  const saved = await request(first, 'PUT', { revision: 0, model: makeModel('持久化资料') });
  assert.equal(saved.status, 200);
  const restarted = createWorkspaceMiddleware({ filePath });
  const loaded = await request(restarted, 'GET');
  assert.equal(loaded.body.model.library.basic.name, '持久化资料');
  assert.equal(loaded.body.revision, 1);
  assert.equal((await request(restarted, 'PUT', { revision: 1, model: makeModel('第二版') })).status, 200);
  assert.equal(JSON.parse(await readFile(`${filePath}.bak`, 'utf8')).model.library.basic.name, '持久化资料');
  assert.equal(JSON.parse(await readFile(filePath, 'utf8')).model.library.basic.name, '第二版');
}));

test('stale and concurrent browser saves cannot overwrite a newer workspace', async () => withWorkspace(async (filePath) => {
  const middleware = createWorkspaceMiddleware({ filePath });
  const results = await Promise.all([
    request(middleware, 'PUT', { revision: 0, model: makeModel('浏览器 A') }),
    request(middleware, 'PUT', { revision: 0, model: makeModel('浏览器 B') }),
  ]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  assert.equal((await request(middleware, 'GET')).body.revision, 1);
  const stale = await request(middleware, 'PUT', { revision: 0, model: makeModel('旧页面') });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.code, 'revision_conflict');
  assert.notEqual(JSON.parse(await readFile(filePath, 'utf8')).model.library.basic.name, '旧页面');
}));

test('invalid inputs and cross-site requests leave stored data intact', async () => withWorkspace(async (filePath) => {
  const middleware = createWorkspaceMiddleware({ filePath });
  await request(middleware, 'PUT', { revision: 0, model: makeModel('原资料') });
  assert.equal((await request(middleware, 'PUT', { revision: 1, model: {} })).status, 400);
  assert.equal((await request(middleware, 'PUT', { revision: 1, model: makeModel('其他站点') }, { origin: 'https://example.com' })).status, 403);
  assert.equal((await request(middleware, 'GET', undefined, { host: 'evil.example:5173' })).status, 403);
  assert.equal((await request(middleware, 'GET', undefined, { host: 'localhost:5173', origin: 'http://localhost:5173' })).status, 200);
  assert.equal(JSON.parse(await readFile(filePath, 'utf8')).model.library.basic.name, '原资料');
}));

test('a corrupt workspace is reported and is never silently replaced', async () => withWorkspace(async (filePath) => {
  await writeFile(filePath, 'incomplete JSON');
  const middleware = createWorkspaceMiddleware({ filePath });
  assert.equal((await request(middleware, 'GET')).status, 503);
  assert.equal((await request(middleware, 'PUT', { revision: 0, model: makeModel('空白替代') })).status, 503);
  assert.equal(await readFile(filePath, 'utf8'), 'incomplete JSON');
}));
