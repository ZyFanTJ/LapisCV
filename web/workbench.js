import './workbench.css';
import { SECTIONS, emptyLibrary, createResume, makeId, escapeHTML, validateBackup, saveRevision, orderedEntries, reorderDraftSection } from './domain.js';
import { TEMPLATES, getTemplate } from './templates.js';
import { openWorkbenchStorage } from './storage.js';
import { initLibrary } from './library.js';
import { normalizeLayout } from './layout.js';
import { openAvatarCropper } from './avatar-cropper.js';

export function initWorkbench({ initialState, applyResume, notify }) {
  const $ = (selector) => document.querySelector(selector);
  let model;
  let storage;
  let saveTimer;
  let applying = false;
  let library;
  let nameAction;
  let adjustContext;
  let actionResolver;
  let aiContext;
  let aiRevision = 0;
  let aiAbort;
  let pendingMarkdown;
  let unsavedChanges = false;
  let changeRevision = 0;
  let lastSaveError = '';
  const active = () => model?.resumes.find((resume) => resume.id === model.activeResumeId);
  const avatarTag = /<img\b(?=[^>]*(?:class=["']avatar["']|alt=["']avatar["']))[^>]*>/i;
  function currentAvatar(resume = active()) {
    const tag = resume?.markdown.match(avatarTag)?.[0];
    const src = tag?.match(/\bsrc=["']([^"']*)["']/i)?.[1]?.replaceAll('&amp;', '&');
    return src ? { tag, src } : null;
  }
  function syncAvatarControls() { $('#adjust-resume-avatar').disabled = !currentAvatar(); }
  async function adjustAvatar(uploadedSource) {
    const resume = active();
    if (!resume) return;
    const existing = currentAvatar(resume);
    if (!uploadedSource && !existing) { notify('请先上传头像照片。'); return; }
    const basic = model.library.basic;
    const saved = !uploadedSource && resume.avatarOverride?.image === existing.src ? resume.avatarOverride : !uploadedSource && basic.avatar === existing.src ? { source: basic.avatarSource || basic.avatar, crop: basic.avatarCrop } : null;
    try {
      const result = await openAvatarCropper(uploadedSource || saved?.source || existing.src, uploadedSource ? null : saved?.crop);
      if (!result) return;
      // Update only the photo, preserving manual edits in the rest of the draft.
      saveRevision(resume);
      resume.avatarOverride = { image: result.avatar, source: result.source, crop: result.crop };
      const image = `<img class="avatar" alt="avatar" src="${escapeHTML(result.avatar)}">`;
      const latest = currentAvatar(resume);
      if (latest) resume.markdown = resume.markdown.replace(latest.tag, image);
      else if (/^#\s+.+$/m.test(resume.markdown)) resume.markdown = resume.markdown.replace(/^#\s+.+$/m, (heading) => `${heading}\n\n${image}`);
      else resume.markdown = `${image}\n\n${resume.markdown}`;
      resume.showAvatar = true;
      if (active().id === resume.id) loadActive();
      changed();
      notify('头像显示区域已更新，原图与位置已保存到当前简历。');
    } catch { notify('照片无法读取，请上传本地 PNG、JPG 或 WebP 图片。'); }
  }
  $('#adjust-resume-avatar').addEventListener('click', () => adjustAvatar());
  $('#replace-resume-avatar').addEventListener('click', () => $('#avatar-file').click());

  function confirmAction(title, message) {
    $('#action-title').textContent = title;
    $('#action-message').textContent = message;
    $('#action-dialog').showModal();
    return new Promise((resolve) => { actionResolver = resolve; });
  }
  function endAction(result) { actionResolver?.(result); actionResolver = undefined; $('#action-dialog').close(); }
  $('#cancel-action').addEventListener('click', () => endAction(false));
  $('#confirm-action').addEventListener('click', () => endAction(true));
  $('#action-dialog').addEventListener('cancel', () => endAction(false));
  document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => $(`#${button.dataset.close}`).close()));

  async function persist() {
    clearTimeout(saveTimer);
    if (!model || !storage) return;
    if (!unsavedChanges) return;
    const savingRevision = changeRevision;
    try {
      await storage.write(model);
      if (savingRevision !== changeRevision) return;
      unsavedChanges = false;
      lastSaveError = '';
      $('#workbench-save').textContent = storage.mode === 'file' ? '已保存到本机文件 · 跨浏览器共享' : '已保存到此浏览器 · 暂不跨浏览器共享';
      $('#save-status').textContent = storage.mode === 'file' ? '已保存到本机文件' : '已保存到此浏览器';
    } catch (error) {
      $('#workbench-save').textContent = error.code === 'revision_conflict' ? '有保存冲突 · 请先备份当前稿' : '本机保存失败 · 请导出资料备份';
      $('#save-status').textContent = '保存未完成 · 请备份';
      if (lastSaveError !== error.message) notify(error.message);
      lastSaveError = error.message;
    }
  }
  function changed() {
    if (!model) return;
    active().updatedAt = Date.now();
    unsavedChanges = true;
    changeRevision++;
    $('#workbench-save').textContent = '正在保存资料与简历…';
    $('#save-status').textContent = storage?.mode === 'file' ? '正在保存到本机文件…' : '正在保存…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 300);
  }
  function navigate(section) {
    document.body.dataset.section = section;
    $('#library-view').hidden = section !== 'library';
    $('#compose-view').hidden = section === 'library';
    $('.header-actions').hidden = section === 'library';
    $('.library-header-actions').hidden = section !== 'library';
    $('#nav-library').toggleAttribute('aria-current', section === 'library');
    $('#nav-compose').toggleAttribute('aria-current', section !== 'library');
    (section === 'library' ? $('#nav-library') : $('#nav-compose')).setAttribute('aria-current', 'page');
    if (section === 'library') library?.refresh();
    else requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }

  function loadActive() {
    applying = true;
    applyResume(active());
    applying = false;
    renderSources();
    $('#target-job').value = active().targetJob;
  }
  function notice() {
    const resume = active();
    const stale = resume.needsCompose || resume.sourceRevision !== model.library.revision;
    $('#compose-notice').hidden = !stale && !resume.manualDirty;
    $('#compose-notice').textContent = stale ? '资料或选材已有变化。点击“从选中资料生成”更新编辑稿；当前稿会先保存到编辑历史。' : '当前包含人工或 AI 编辑。重新生成前会保存编辑稿，并请你确认。';
  }
  function renderSources() {
    const resume = active();
    if (!resume) return;
    syncAvatarControls();
    $('#resume-select').innerHTML = model.resumes.map((item) => `<option value="${item.id}" ${item.id === resume.id ? 'selected' : ''}>${escapeHTML(item.name)}</option>`).join('');
    $('#resume-template').innerHTML = TEMPLATES.map((template) => `<option value="${template.id}" ${template.id === resume.templateId ? 'selected' : ''}>${template.name}</option>`).join('');
    $('#template-description').textContent = getTemplate(resume.templateId).description;
    for (const [selector, property] of [['#include-contact', 'showContact'], ['#include-avatar', 'showAvatar'], ['#include-summary', 'showSummary'], ['#include-github', 'showGithub'], ['#include-ai-profile', 'showAIProfile']]) $(selector).checked = resume[property];
    $('#selection-list').innerHTML = resume.sectionOrder.map((sectionId, index) => {
      const section = SECTIONS.find((s) => s.id === sectionId);
      const entries = orderedEntries(model.library, resume, sectionId);
      return `<section class="selection-group" data-section="${sectionId}"><div class="selection-heading"><strong>${section.title}</strong><small>${resume.selected[sectionId].length} / ${entries.length}</small><button data-move="${sectionId}" data-direction="-1" aria-label="上移${section.title}" ${index === 0 ? 'disabled' : ''}>↑</button><button data-move="${sectionId}" data-direction="1" aria-label="下移${section.title}" ${index === resume.sectionOrder.length - 1 ? 'disabled' : ''}>↓</button></div>${entries.length ? entries.map((entry, position) => renderSelectionEntry(entry, section, resume, position, entries.length)).join('') : `<p class="selection-empty">暂无资料<button data-open-library="${sectionId}">去添加</button></p>`}</section>`;
    }).join('');
    notice();
  }
  function renderSelectionEntry(entry, section, resume, position, count) {
    const title = escapeHTML(section.titleOf(entry));
    const sortable = section.id !== 'education';
    return `<div class="selection-item" data-entry-id="${entry.id}" data-section="${section.id}">${sortable ? `<button type="button" class="entry-drag-handle" draggable="true" aria-label="拖动排序${title}" title="拖动排序，也可用方向键上下移动">⠿</button>` : ''}<label><input type="checkbox" data-select-entry="${entry.id}" data-section="${section.id}" ${resume.selected[section.id].includes(entry.id) ? 'checked' : ''}><span>${title}${Object.hasOwn(resume.overrides, entry.id) ? '<small class="override-mark">本简历已调整</small>' : ''}</span></label><div class="entry-actions">${sortable ? `<button type="button" data-entry-direction="-1" aria-label="上移条目${title}" ${position === 0 ? 'disabled' : ''}>↑</button><button type="button" data-entry-direction="1" aria-label="下移条目${title}" ${position === count - 1 ? 'disabled' : ''}>↓</button>` : ''}<button data-adjust="${entry.id}" data-section="${section.id}" aria-label="调整${title}">调整</button></div></div>`;
  }
  function setEntryOrder(sectionId, order) {
    const resume = active();
    resume.entryOrder[sectionId] = order;
    const selected = new Set(resume.selected[sectionId]);
    const entries = orderedEntries(model.library, resume, sectionId).filter((entry) => selected.has(entry.id));
    resume.selected[sectionId] = entries.map((entry) => entry.id);
    const reordered = reorderDraftSection(resume.markdown, sectionId, entries);
    if (reordered === null) resume.needsCompose = true;
    else if (reordered !== resume.markdown) { saveRevision(resume); resume.markdown = reordered; }
    loadActive(); changed();
    if (reordered === null) notify('条目顺序已保存，点击“从选中资料生成”更新当前编辑稿。');
  }
  function moveEntry(sectionId, id, direction) {
    const order = orderedEntries(model.library, active(), sectionId).map((entry) => entry.id);
    const index = order.indexOf(id); const next = index + direction;
    if (index < 0 || next < 0 || next >= order.length) return;
    [order[index], order[next]] = [order[next], order[index]];
    setEntryOrder(sectionId, order);
    $('#selection-list').querySelector(`[data-entry-id="${id}"] .entry-drag-handle`)?.focus({ preventScroll: true });
  }
  function libraryChanged() {
    model.library.revision++;
    for (const resume of model.resumes) resume.needsCompose = true;
    changed();
    renderSources();
  }
  function materialChanged() {
    active().needsCompose = true;
    changed();
    renderSources();
  }

  async function compose() {
    const resume = active();
    if (resume.manualDirty && !await confirmAction('重新生成简历？', '当前编辑稿会保存到编辑历史。新稿会使用资料库中选中的条目，以及本简历保存的描述调整。')) return;
    saveRevision(resume);
    resume.markdown = getTemplate(resume.templateId).render(model.library, resume);
    resume.sourceRevision = model.library.revision;
    resume.manualDirty = false;
    resume.needsCompose = false;
    loadActive();
    changed();
    notify('已根据所选资料生成简历，可以继续人工编辑。');
  }

  function openNameDialog(action) {
    nameAction = action;
    $('#name-dialog-title').textContent = { new: '新建简历', duplicate: '复制当前简历', rename: '重命名简历' }[action];
    $('#resume-name-input').value = action === 'new' ? '' : active().name + (action === 'duplicate' ? ' · 副本' : '');
    $('#name-dialog').showModal();
  }

  async function api(path, options = {}) {
    const response = await fetch(`./api/ai/${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
    let data;
    try { data = await response.json(); } catch { throw new Error('当前服务器未提供 AI 接口，请使用 npm run dev 或 npm run serve。'); }
    if (!response.ok) throw new Error(data.error || 'AI 请求失败。');
    return data;
  }
  async function openAiSettings() {
    try {
      const settings = await api('settings');
      $('#ai-base-url').value = settings.baseUrl;
      $('#ai-model').value = settings.model;
      $('#ai-key').value = '';
      $('#ai-clear-key').checked = false;
      $('#ai-key').placeholder = settings.hasApiKey ? '已保存密钥，留空保留' : '本地模型可留空';
      $('#ai-config-status').textContent = settings.environmentManaged ? '当前使用环境变量配置，请修改 .env.local 或环境变量并重启服务。' : '配置只保存在本地服务端，密钥不会返回浏览器，也不会进入资料备份。';
      for (const selector of ['#ai-base-url', '#ai-model', '#ai-key', '#ai-clear-key', '#ai-save-settings']) $(selector).disabled = settings.environmentManaged;
      $('#ai-settings-dialog').showModal();
    } catch (error) { notify(error.message); }
  }
  function aiScopes() {
    const scopes = [{ id: 'whole', title: '当前简历全文' }];
    for (const section of SECTIONS) {
      for (const entry of model.library.entries[section.id]) {
        if (active().selected[section.id].includes(entry.id) && (active().overrides[entry.id] ?? entry.description)?.trim()) scopes.push({ id: entry.id, sectionId: section.id, title: section.titleOf(entry) });
      }
    }
    return scopes;
  }
  function resetAiSource() {
    aiAbort?.abort();
    aiRevision++;
    const scope = aiScopes().find((s) => s.id === $('#ai-scope').value);
    const resume = active();
    const entry = scope.id === 'whole' ? null : model.library.entries[scope.sectionId].find((e) => e.id === scope.id);
    const text = entry ? resume.overrides[entry.id] ?? entry.description : resume.markdown;
    aiContext = { resumeId: resume.id, scope, original: text, images: [] };
    $('#ai-original').value = text;
    $('#ai-suggestion').value = '';
    $('#ai-result-status').textContent = '';
    $('#ai-apply').disabled = true;
    $('#ai-generate').disabled = false;
    $('#ai-generate').textContent = '生成建议';
  }
  async function openAi() {
    try {
      const settings = await api('settings');
      if (!settings.configured) { notify('请先配置 AI 接口地址和模型。'); await openAiSettings(); return; }
      $('#ai-scope').innerHTML = aiScopes().map((scope) => `<option value="${scope.id}">${escapeHTML(scope.title)}</option>`).join('');
      resetAiSource();
      $('#ai-dialog').showModal();
    } catch (error) { notify(error.message); }
  }
  async function generateAi() {
    const revision = ++aiRevision;
    aiAbort = new AbortController();
    const context = aiContext;
    const images = [];
    const text = context.original.replace(/<img\b[^>]*>|!\[[^\]]*\]\([^\n]*?\)/gi, (image) => {
      const token = `__LAPIS_IMAGE_${images.length}__`;
      images.push({ token, image });
      return token;
    });
    context.images = images;
    $('#ai-generate').disabled = true;
    $('#ai-generate').textContent = '正在润色…';
    $('#ai-apply').disabled = true;
    $('#ai-result-status').textContent = '正在等待 AI 建议，原稿保持完整。';
    try {
      const data = await api('polish', { method: 'POST', signal: aiAbort.signal, body: JSON.stringify({ text, targetJob: active().targetJob, style: $('#ai-style').value }) });
      if (revision !== aiRevision) return;
      let result = data.text;
      for (const { token, image } of images) {
        if (!result.includes(token)) throw new Error('AI 建议遗漏了图片位置，请重新生成或缩小润色范围。');
        result = result.replaceAll(token, image);
      }
      $('#ai-suggestion').value = result;
      $('#ai-apply').disabled = false;
      $('#ai-result-status').textContent = `建议来自 ${data.model}。请核对事实，也可以直接修改右侧文字后采用。`;
    } catch (error) {
      if (revision !== aiRevision) return;
      $('#ai-result-status').textContent = error.name === 'AbortError' ? '请求已取消。' : error.message;
    } finally {
      if (revision === aiRevision) { $('#ai-generate').disabled = false; $('#ai-generate').textContent = '生成建议'; }
    }
  }

  async function boot() {
    let stored;
    try {
      storage = await openWorkbenchStorage();
      stored = await storage.read();
      if (stored) model = validateBackup(stored);
    } catch (error) { notify(`无法读取资料库：${error.message}`); }
    if (!model) {
      const initialLibrary = emptyLibrary();
      const resume = createResume(initialLibrary, '已有编辑稿');
      resume.markdown = initialState.markdown;
      resume.manualDirty = true;
      resume.templateId = initialState.theme;
      resume.layout = normalizeLayout(initialState);
      model = { version: 1, library: initialLibrary, resumes: [resume], activeResumeId: resume.id };
    }
    if (pendingMarkdown !== undefined) { active().markdown = pendingMarkdown; active().manualDirty = true; }
    library = initLibrary({ getModel: () => model, libraryChanged, notify, confirmAction, navigate });
    $('#recover-draft-button').hidden = !storage?.recoverySnapshot;
    $('#recover-draft-button').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(storage.recoverySnapshot, null, 2)], { type: 'application/json;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'LapisCV-未同步编辑稿.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    $('#nav-library').addEventListener('click', () => navigate('library'));
    $('#nav-compose').addEventListener('click', () => navigate('compose'));
    $('#resume-select').addEventListener('change', () => { model.activeResumeId = $('#resume-select').value; loadActive(); changed(); });
    $('#target-job').addEventListener('input', () => { active().targetJob = $('#target-job').value.slice(0, 12000); changed(); });
    $('#resume-template').addEventListener('change', () => { active().templateId = $('#resume-template').value; loadActive(); changed(); });
    $('#compose-button').addEventListener('click', compose);
    for (const [selector, property] of [['#include-contact', 'showContact'], ['#include-avatar', 'showAvatar'], ['#include-summary', 'showSummary'], ['#include-github', 'showGithub'], ['#include-ai-profile', 'showAIProfile']]) $(selector).addEventListener('change', () => { active()[property] = $(selector).checked; materialChanged(); });
    $('#selection-list').addEventListener('change', (event) => {
      const input = event.target.closest('[data-select-entry]');
      if (!input) return;
      const selected = active().selected[input.dataset.section];
      if (input.checked && !selected.includes(input.dataset.selectEntry)) selected.push(input.dataset.selectEntry);
      else if (!input.checked) active().selected[input.dataset.section] = selected.filter((id) => id !== input.dataset.selectEntry);
      materialChanged();
    });
    let dragging;
    const selectionList = $('#selection-list');
    const clearDrag = () => { dragging = null; selectionList.querySelectorAll('.entry-dragging, .entry-drop-before, .entry-drop-after').forEach((row) => row.classList.remove('entry-dragging', 'entry-drop-before', 'entry-drop-after')); };
    selectionList.addEventListener('dragstart', (event) => {
      const handle = event.target.closest('.entry-drag-handle');
      if (!handle) { event.preventDefault(); return; }
      const row = handle.closest('.selection-item');
      dragging = { id: row.dataset.entryId, sectionId: row.dataset.section };
      event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', dragging.id); row.classList.add('entry-dragging');
    });
    selectionList.addEventListener('dragover', (event) => {
      const row = event.target.closest('.selection-item');
      selectionList.querySelectorAll('.entry-drop-before, .entry-drop-after').forEach((item) => item.classList.remove('entry-drop-before', 'entry-drop-after'));
      if (!dragging || !row || row.dataset.section !== dragging.sectionId || row.dataset.entryId === dragging.id) return;
      event.preventDefault(); event.dataTransfer.dropEffect = 'move';
      const rect = row.getBoundingClientRect();
      row.classList.add(event.clientY < rect.top + rect.height / 2 ? 'entry-drop-before' : 'entry-drop-after');
    });
    selectionList.addEventListener('drop', (event) => {
      const row = event.target.closest('.selection-item');
      if (!dragging || !row || row.dataset.section !== dragging.sectionId || row.dataset.entryId === dragging.id) { clearDrag(); return; }
      event.preventDefault();
      const { id, sectionId } = dragging;
      const order = orderedEntries(model.library, active(), sectionId).map((entry) => entry.id).filter((entryId) => entryId !== id);
      const rect = row.getBoundingClientRect();
      order.splice(order.indexOf(row.dataset.entryId) + (event.clientY >= rect.top + rect.height / 2 ? 1 : 0), 0, id);
      clearDrag(); setEntryOrder(sectionId, order);
    });
    selectionList.addEventListener('dragend', clearDrag);
    selectionList.addEventListener('keydown', (event) => {
      if (!event.target.closest('.entry-drag-handle') || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault(); const row = event.target.closest('.selection-item'); moveEntry(row.dataset.section, row.dataset.entryId, event.key === 'ArrowUp' ? -1 : 1);
    });
    $('#selection-list').addEventListener('click', (event) => {
      const entryMove = event.target.closest('[data-entry-direction]');
      if (entryMove) { const row = entryMove.closest('.selection-item'); moveEntry(row.dataset.section, row.dataset.entryId, Number(entryMove.dataset.entryDirection)); return; }
      const open = event.target.closest('[data-open-library]');
      if (open) { library.open(open.dataset.openLibrary); return; }
      const move = event.target.closest('[data-move]');
      if (move) {
        const order = active().sectionOrder;
        const index = order.indexOf(move.dataset.move);
        const next = index + Number(move.dataset.direction);
        if (next >= 0 && next < order.length) { [order[index], order[next]] = [order[next], order[index]]; materialChanged(); }
        return;
      }
      const adjust = event.target.closest('[data-adjust]');
      if (adjust) {
        const entry = model.library.entries[adjust.dataset.section].find((e) => e.id === adjust.dataset.adjust);
        adjustContext = { entry, resume: active() };
        $('#adjust-title').textContent = SECTIONS.find((s) => s.id === adjust.dataset.section).titleOf(entry);
        $('#adjust-description').value = active().overrides[entry.id] ?? entry.description;
        $('#adjust-dialog').showModal();
      }
    });
    $('#save-adjust').addEventListener('click', () => { adjustContext.resume.overrides[adjustContext.entry.id] = $('#adjust-description').value; $('#adjust-dialog').close(); materialChanged(); notify('已保存本简历的描述调整，点击生成更新编辑稿。'); });
    $('#reset-adjust').addEventListener('click', () => { delete adjustContext.resume.overrides[adjustContext.entry.id]; $('#adjust-description').value = adjustContext.entry.description; materialChanged(); });
    for (const [selector, action] of [['#new-resume', 'new'], ['#duplicate-resume', 'duplicate'], ['#rename-resume', 'rename']]) $(selector).addEventListener('click', () => openNameDialog(action));
    $('#delete-resume').addEventListener('click', async () => {
      if (model.resumes.length === 1) { notify('请至少保留一份简历。'); return; }
      if (!await confirmAction('删除当前简历？', `将删除“${active().name}”及其编辑历史，资料库中的原始信息会保留。`)) return;
      model.resumes = model.resumes.filter((resume) => resume.id !== model.activeResumeId);
      model.activeResumeId = model.resumes[0].id;
      loadActive();
      changed();
    });
    $('#name-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const name = $('#resume-name-input').value.trim();
      if (!name) return;
      if (nameAction === 'rename') active().name = name;
      else {
        if (model.resumes.length >= 100) { notify('最多保存 100 份简历。'); return; }
        const resume = nameAction === 'duplicate' ? { ...structuredClone(active()), id: makeId(), name, history: [] } : createResume(model.library, name);
        if (nameAction === 'new') resume.markdown = getTemplate(resume.templateId).render(model.library, resume);
        model.resumes.push(resume);
        model.activeResumeId = resume.id;
      }
      $('#name-dialog').close();
      loadActive();
      changed();
    });
    $('#history-button').addEventListener('click', () => {
      $('#history-list').innerHTML = active().history.length ? [...active().history].reverse().map((item, index) => `<article class="history-item"><div class="history-item-header"><span>${new Date(item.at).toLocaleString('zh-CN')}</span><button class="button secondary" data-restore-history="${active().history.length - index - 1}">恢复此稿</button></div><pre>${escapeHTML(item.markdown.slice(0, 500))}</pre></article>`).join('') : '<p class="source-hint">尚无编辑历史，重新生成或采用 AI 建议前会自动保留当前稿。</p>';
      $('#history-dialog').showModal();
    });
    $('#history-list').addEventListener('click', (event) => {
      const button = event.target.closest('[data-restore-history]');
      if (!button) return;
      const markdown = active().history[Number(button.dataset.restoreHistory)]?.markdown;
      if (markdown === undefined) return;
      saveRevision(active());
      active().markdown = markdown;
      active().manualDirty = true;
      $('#history-dialog').close();
      loadActive();
      changed();
    });
    $('#backup-download-button').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(model, null, 2)], { type: 'application/json;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `LapisCV-资料备份-${new Date().toLocaleDateString('sv-SE')}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    $('#backup-import-button').addEventListener('click', () => $('#backup-file').click());
    $('#backup-file').addEventListener('change', async (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (!file) return;
      if (file.size > 64 * 1024 * 1024) { notify('备份文件需要小于 64 MB。'); return; }
      try {
        const backup = validateBackup(JSON.parse(await file.text()));
        if (!await confirmAction('导入资料备份？', '当前资料库和所有简历将被备份内容替换。建议先导出当前资料备份。')) return;
        model = backup;
        library.refresh();
        loadActive();
        changed();
        notify('资料库与简历备份已恢复。');
      } catch (error) { notify(`导入失败：${error.message}`); }
    });
    $('#ai-settings-button').addEventListener('click', openAiSettings);
    $('#ai-open-button').addEventListener('click', openAi);
    $('#ai-settings-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      $('#ai-save-settings').disabled = true;
      try {
        await api('settings', { method: 'POST', body: JSON.stringify({ baseUrl: $('#ai-base-url').value.trim(), model: $('#ai-model').value.trim(), apiKey: $('#ai-key').value, clearKey: $('#ai-clear-key').checked }) });
        $('#ai-key').value = '';
        $('#ai-settings-dialog').close();
        notify('AI 设置已保存在本地服务端。');
      } catch (error) { $('#ai-config-status').textContent = error.message; }
      finally { $('#ai-save-settings').disabled = false; }
    });
    $('#ai-scope').addEventListener('change', resetAiSource);
    $('#ai-generate').addEventListener('click', generateAi);
    $('#ai-dialog').addEventListener('close', () => { aiRevision++; aiAbort?.abort(); });
    $('#ai-apply').addEventListener('click', () => {
      const resume = model.resumes.find((r) => r.id === aiContext.resumeId);
      const suggestion = $('#ai-suggestion').value.trim();
      if (!suggestion) return;
      saveRevision(resume);
      if (aiContext.scope.id === 'whole') { resume.markdown = suggestion; resume.manualDirty = true; }
      else {
        resume.overrides[aiContext.scope.id] = suggestion;
        resume.needsCompose = true;
        if (!resume.manualDirty) {
          resume.markdown = getTemplate(resume.templateId).render(model.library, resume);
          resume.needsCompose = false;
          resume.sourceRevision = model.library.revision;
        }
      }
      $('#ai-dialog').close();
      loadActive();
      changed();
      notify(aiContext.scope.id === 'whole' || !resume.needsCompose ? '已采用建议，资料库保留原文。' : '建议已保存到本简历，点击生成更新编辑稿。');
    });
    loadActive();
    library.refresh();
    document.body.dataset.workbenchReady = 'true';
    $('#workbench-save').textContent = storage?.mode === 'file' ? '本机文件存储 · 跨浏览器共享' : storage?.mode === 'unavailable' ? '本机服务不可用 · 当前显示浏览器缓存' : '此浏览器存储 · 暂不跨浏览器共享';
    $('#save-status').textContent = storage?.mode === 'file' ? '已读取本机资料' : storage?.mode === 'unavailable' ? '本机服务不可用' : '浏览器本地资料';
    if (!stored || storage?.needsInitialization || pendingMarkdown !== undefined) changed();
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  }
  boot();
  return {
    adjustAvatar,
    get handlesPersistence() { return Boolean(storage); },
    get hasUnsavedChanges() { return unsavedChanges; },
    onMarkdownChanged(markdown) {
      if (!active()) { pendingMarkdown = markdown; return; }
      if (applying) return;
      active().markdown = markdown;
      active().manualDirty = true;
      changed();
      notice();
      syncAvatarControls();
    },
    onLayoutChanged(state) {
      if (!active() || applying) return;
      active().templateId = state.theme;
      active().layout = normalizeLayout(state);
      changed();
      renderSources();
    },
  };
}
