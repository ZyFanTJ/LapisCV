const databaseName = 'lapiscv-workbench';

async function openBrowserStorage() {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('workspace');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('资料库被其他页面占用，请关闭旧页面重试。'));
  });
  database.onversionchange = () => database.close();
  return {
    read: (key = 'current') => new Promise((resolve, reject) => {
      const request = database.transaction('workspace').objectStore('workspace').get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }),
    write: (model, key = 'current') => new Promise((resolve, reject) => {
      const transaction = database.transaction('workspace', 'readwrite');
      transaction.objectStore('workspace').put(structuredClone(model), key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('保存已中断。'));
    }),
    remove: (key) => new Promise((resolve, reject) => {
      const transaction = database.transaction('workspace', 'readwrite');
      transaction.objectStore('workspace').delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    }),
  };
}

export async function openWorkbenchStorage() {
  let cache;
  try { cache = await openBrowserStorage(); } catch { /* File storage works without browser storage. */ }
  let response;
  const recoverySnapshot = cache ? await cache.read('pending').catch(() => null) : null;
  try {
    response = await fetch('./api/workspace', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  } catch { /* Report an unavailable file service below; retain the browser copy. */ }
  if (response?.status === 404) {
    if (!cache) throw new Error('此静态网站没有本机存储接口，浏览器存储也不可用。');
    return { ...cache, mode: 'browser', recoverySnapshot, needsInitialization: false };
  }
  if (!response?.ok) {
    return {
      mode: 'unavailable', recoverySnapshot, needsInitialization: false,
      read: async () => cache ? cache.read() : null,
      write: async (model) => {
        if (cache) { await cache.write(model, 'pending'); await cache.write(model); }
        throw new Error('本机存储服务不可用。当前修改已保留在浏览器中，请导出备份或恢复服务后重试。');
      },
    };
  }
  let current;
  try { current = await response.json(); } catch { throw new Error('本机存储接口返回了无效数据。'); }
  if (!Number.isSafeInteger(current.revision) || current.revision < 0 || current.storage !== 'file') throw new Error('本机存储接口格式不正确。');
  let revision = current.revision;
  let queue = Promise.resolve();
  let conflict = false;
  return {
    mode: 'file', recoverySnapshot, needsInitialization: current.model === null,
    read: async () => {
      if (current.model) {
        if (cache) await cache.write(current.model).catch(() => {});
        return current.model;
      }
      return cache ? cache.read() : null;
    },
    write(model) {
      const snapshot = structuredClone(model);
      const operation = queue.then(async () => {
        // Retain the current draft even if a concurrent browser wins the save.
        if (cache) { await cache.write(snapshot, 'pending').catch(() => {}); await cache.write(snapshot).catch(() => {}); }
        if (conflict) throw Object.assign(new Error('其他浏览器已更新资料。当前编辑稿已保留，请导出备份后刷新。'), { code: 'revision_conflict' });
        let saved;
        try {
          saved = await fetch('./api/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision, model: snapshot }), signal: AbortSignal.timeout(15000) });
        } catch { throw new Error('未能确认本机文件保存成功，当前稿已保留。请检查本地服务或导出资料备份。'); }
        let result;
        try { result = await saved.json(); } catch { throw new Error('本机保存接口返回了无效数据，请导出备份。'); }
        if (!saved.ok) {
          conflict = result.code === 'revision_conflict';
          throw Object.assign(new Error(result.error || '本机文件保存失败。'), { code: result.code });
        }
        revision = result.revision;
        if (cache) await cache.remove('pending').catch(() => {});
      });
      queue = operation.catch(() => {});
      return operation;
    },
  };
}
