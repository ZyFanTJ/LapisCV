import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtemp, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAiMiddleware } from '../server/ai.mjs';

async function request(middleware, method, path, body, headers = {}) {
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  req.method = method;
  req.url = path;
  req.headers = { host: '127.0.0.1:5173', 'content-type': 'application/json', ...headers };
  let result;
  const res = { writeHead(status) { this.status = status; }, end(text) { result = { status: this.status, data: JSON.parse(text) }; } };
  await middleware(req, res);
  return result;
}

test('compatible AI endpoint uses server credentials and never returns them', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lapiscv-ai-test-'));
  const settingsPath = join(directory, 'settings.json');
  try {
    let upstream;
    const middleware = createAiMiddleware({ settingsPath, env: {}, fetchImpl: async (url, options) => {
      upstream = { url, options, body: JSON.parse(options.body) };
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '- 优化检索流程，保留原有事实。' } }] });
    } });
    const settings = await request(middleware, 'POST', '/api/ai/settings', { baseUrl: 'https://example.com/v1/', model: 'compatible-model', apiKey: 'fake-test-key' });
    assert.equal(settings.status, 200);
    assert.equal(settings.data.hasApiKey, true);
    assert.equal(settings.data.apiKey, undefined);
    const polished = await request(middleware, 'POST', '/api/ai/polish', { text: '- 优化检索流程', targetJob: '后端工程师', style: 'concise' });
    assert.equal(polished.status, 200);
    assert.equal(upstream.url, 'https://example.com/v1/chat/completions');
    assert.equal(upstream.options.headers.Authorization, 'Bearer fake-test-key');
    assert.equal(upstream.body.model, 'compatible-model');
    assert.match(upstream.body.messages[0].content, /不得虚构/);
    assert.equal(JSON.parse(upstream.body.messages[1].content).source, '- 优化检索流程');
    assert.equal(JSON.stringify(polished).includes('fake-test-key'), false);
    const kept = await request(middleware, 'POST', '/api/ai/settings', { baseUrl: 'https://example.com/v1', model: 'other-model', apiKey: '' });
    assert.equal(kept.data.hasApiKey, true);
    const cleared = await request(middleware, 'POST', '/api/ai/settings', { baseUrl: 'http://127.0.0.1:11434/v1', model: 'local-model', apiKey: '', clearKey: true });
    assert.equal(cleared.data.hasApiKey, false);
  } finally { await unlink(settingsPath).catch(() => {}); await rmdir(directory); }
});

test('unconfigured and invalid requests produce clear errors without calling a provider', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lapiscv-ai-test-'));
  try {
    const middleware = createAiMiddleware({ settingsPath: join(directory, 'settings.json'), env: {}, fetchImpl: () => { throw new Error('Unexpected upstream request'); } });
    assert.equal((await request(middleware, 'POST', '/api/ai/polish', { text: '经历', targetJob: '', style: 'professional' })).status, 503);
    assert.equal((await request(middleware, 'POST', '/api/ai/polish', { text: 'x'.repeat(30001), targetJob: '' })).status, 400);
    assert.equal((await request(middleware, 'POST', '/api/ai/settings', { baseUrl: 'javascript:alert(1)', model: 'm', apiKey: '' })).status, 400);
    assert.equal((await request(middleware, 'GET', '/api/ai/settings', undefined, { origin: 'https://evil.example' })).status, 403);
  } finally { await rmdir(directory); }
});

test('provider failures and truncated output never become an accepted suggestion', async () => {
  const env = { AI_BASE_URL: 'https://example.com/v1', AI_MODEL: 'm', AI_API_KEY: 'fake-test-key' };
  const middleware = createAiMiddleware({ env, settingsPath: join(tmpdir(), 'lapiscv-nonexistent-ai-test.json'), fetchImpl: async () => Response.json({ choices: [{ finish_reason: 'length', message: { content: '不完整' } }] }) });
  assert.equal((await request(middleware, 'POST', '/api/ai/polish', { text: '经历', targetJob: '' })).status, 502);
  const failed = createAiMiddleware({ env, settingsPath: join(tmpdir(), 'lapiscv-nonexistent-ai-test.json'), fetchImpl: async () => new Response('fake-test-key must stay hidden', { status: 401 }) });
  const response = await request(failed, 'POST', '/api/ai/polish', { text: '经历', targetJob: '' });
  assert.equal(response.status, 502);
  assert.equal(JSON.stringify(response).includes('fake-test-key'), false);
});
