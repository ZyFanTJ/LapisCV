import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { validateBackup } from '../web/domain.js';

export const workspaceFile = fileURLToPath(new URL('../.local/workspace.json', import.meta.url));
const maxBytes = 64 * 1024 * 1024;

export function createWorkspaceMiddleware({ filePath = workspaceFile } = {}) {
  let queue = Promise.resolve();
  async function readWorkspace() {
    let text;
    try { text = await readFile(filePath, 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') return { revision: 0, model: null }; throw error; }
    const stored = JSON.parse(text);
    if (!Number.isSafeInteger(stored.revision) || stored.revision < 1) throw new Error('Invalid workspace revision.');
    return { ...stored, model: validateBackup(stored.model) };
  }
  async function writeAtomic(path, data) {
    const temporary = `${path}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify(data), { mode: 0o600 });
      await rename(temporary, path);
    } finally { await unlink(temporary).catch(() => {}); }
  }
  function send(res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(JSON.stringify(data));
  }
  async function parseRequest(req) {
    if (!req.headers['content-type']?.startsWith('application/json')) throw Object.assign(new Error('需要 JSON 请求。'), { status: 415 });
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > maxBytes) throw Object.assign(new Error('资料超过 64 MB，请减少嵌入图片或编辑历史。'), { status: 413 });
      chunks.push(Buffer.from(chunk));
    }
    let input;
    try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw Object.assign(new Error('JSON 格式不正确。'), { status: 400 }); }
    if (!Number.isSafeInteger(input.revision) || input.revision < 0) throw Object.assign(new Error('缺少有效的资料版本。'), { status: 400 });
    let model;
    try { model = validateBackup(input.model); } catch (error) { throw Object.assign(error, { status: 400 }); }
    return { revision: input.revision, model };
  }
  return async function workspaceMiddleware(req, res, next = () => send(res, 404, { error: '接口不存在。' })) {
    const path = req.url.split('?')[0];
    if (path !== '/api/workspace') { next(); return; }
    try {
      const host = req.headers.host;
      let hostname;
      try { hostname = new URL(`http://${host}`).hostname; } catch { hostname = ''; }
      if (!['127.0.0.1', 'localhost', '[::1]'].includes(hostname) || (req.headers.origin && ![`http://${host}`, `https://${host}`].includes(req.headers.origin)) || req.headers['sec-fetch-site'] === 'cross-site') {
        send(res, 403, { error: '只允许本机网站访问资料。' }); return;
      }
      if (req.method === 'GET') { send(res, 200, { ...await readWorkspace(), storage: 'file' }); return; }
      if (req.method !== 'PUT') { send(res, 405, { error: '只支持读取和保存资料。' }); return; }
      const input = await parseRequest(req);
      const mutation = queue.then(async () => {
        const current = await readWorkspace();
        if (current.revision !== input.revision) {
          send(res, 409, { code: 'revision_conflict', revision: current.revision, error: '其他浏览器已更新资料。当前编辑稿已保留，请重新加载本机资料后再编辑。' }); return;
        }
        await mkdir(dirname(filePath), { recursive: true });
        // Retain the preceding complete workspace and atomically replace the file.
        if (current.model) await writeAtomic(`${filePath}.bak`, current);
        const saved = { revision: current.revision + 1, updatedAt: new Date().toISOString(), model: input.model };
        await writeAtomic(filePath, saved);
        send(res, 200, { revision: saved.revision, updatedAt: saved.updatedAt, storage: 'file' });
      });
      queue = mutation.catch(() => {});
      await mutation;
    } catch (error) {
      send(res, error.status || 503, { error: error.status ? error.message : '本机资料文件无法读取或保存。原文件仍保留，请检查文件权限或备份后重试。' });
    }
  };
}
