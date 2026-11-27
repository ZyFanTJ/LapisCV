import { BASIC_FIELDS, SECTIONS, makeId, escapeHTML, renderAuthorsHTML, researchAnnotations, sortEducation, isCertificate, renderAwardHTML, RESEARCH_STATUSES, normalizeResearchStatus, formatTokenBillions } from './domain.js';
import { schoolLogo } from './school-logos.js';
import { openAvatarCropper } from './avatar-cropper.js';

export function initLibrary({ getModel, libraryChanged, notify, confirmAction, navigate }) {
  const $ = (selector) => document.querySelector(selector);
  let category = 'basic';
  let editingId;
  const titleFor = (entry) => SECTIONS.find((s) => s.id === category).titleOf(entry);
  function entryMeta(entry) {
    return [entry.date || [entry.start, entry.end].filter(Boolean).join(' - '), entry.kind, entry.venue, category === 'research' ? '' : entry.authors, entry.issuer, entry.organization].filter(Boolean).map((part) => category === 'research' && entry.venueBold && part === entry.venue ? `<strong>${escapeHTML(part)}</strong>` : escapeHTML(part)).join(' · ');
  }
  function basicField([key, label], basic) {
    const placeholders = { github: 'https://github.com/用户名', tokenUsage: '例如 20.66 B（B 表示十亿）', tokenPeriod: '例如近 30 天 / 2026.01–2026.10', codexPlan: '例如 Pro20x', claudePlan: '例如 5x', geminiPlan: '例如 Pro 5x' };
    return `<label class="form-label">${label}<input data-basic="${key}" value="${escapeHTML(key === 'tokenUsage' ? formatTokenBillions(basic[key]) : basic[key] || '')}" maxlength="500" ${key === 'email' ? 'type="email"' : ['github', 'website'].includes(key) ? 'type="url"' : ''} ${placeholders[key] ? `placeholder="${escapeHTML(placeholders[key])}"` : ''}></label>`;
  }

  function updateNav() {
    $('#library-nav').innerHTML = [{ id: 'basic', title: '基本信息' }, ...SECTIONS].map((section) => `<button data-category="${section.id}" ${category === section.id ? 'aria-current="page"' : ''}>${section.title}${section.id !== 'basic' ? `<small>${getModel().library.entries[section.id].length}</small>` : ''}</button>`).join('');
  }

  function renderBasic() {
    const basic = getModel().library.basic;
    $('#library-section-content').innerHTML = `<div class="profile-card"><div class="profile-avatar-row"><div class="profile-avatar">${basic.avatar ? `<img src="${escapeHTML(basic.avatar)}" alt="资料库头像">` : '<span>＋</span>'}</div><div><p>头像会按需选入各份简历</p><button id="upload-library-avatar" class="button secondary">上传头像</button> <button id="remove-library-avatar" class="button subtle">移除</button></div></div><div class="form-grid">${BASIC_FIELDS.map((field) => basicField(field, basic)).join('')}<label class="form-label full-width">个人简介 / 研究方向<textarea data-basic="summary" rows="5" placeholder="介绍你的研究方向、关注的问题、应用场景与已有经验，支持 Markdown。">${escapeHTML(basic.summary)}</textarea></label></div><p class="source-hint">本机服务运行时，资料会保存到本机文件，供不同浏览器共用。左侧状态会显示实际保存位置。导出资料备份可以同时保存原始资料和所有简历版本。</p></div>`;
    $('#upload-library-avatar').addEventListener('click', () => $('#library-avatar-file').click());
    if (basic.avatar) {
      const cropButton = document.createElement('button');
      cropButton.id = 'adjust-library-avatar'; cropButton.className = 'button secondary'; cropButton.textContent = '调整区域';
      $('#upload-library-avatar').after(cropButton);
      cropButton.addEventListener('click', () => cropAvatar(basic.avatarSource || basic.avatar, basic.avatarCrop));
    }
    $('#remove-library-avatar').addEventListener('click', () => { basic.avatar = ''; basic.avatarSource = ''; basic.avatarCrop = null; libraryChanged(); renderBasic(); });
    $('#library-section-content').querySelectorAll('[data-basic]').forEach((input) => input.addEventListener('input', () => {
      basic[input.dataset.basic] = input.value;
      libraryChanged();
    }));
  }

  function renderCategory() {
    const entries = category === 'education' ? sortEducation(getModel().library.entries[category]) : getModel().library.entries[category];
    $('#library-section-content').innerHTML = entries.length ? entries.map((entry) => `<article class="entry-card" data-entry-id="${entry.id}"><div class="entry-card-header"><div><h3>${escapeHTML(titleFor(entry))}</h3><span class="entry-meta">${entryMeta(entry)}</span></div><div class="entry-card-actions"><button data-edit="${entry.id}">编辑</button><button data-delete="${entry.id}" class="delete-entry">删除</button></div></div>${category === 'research' ? `<div class="research-author-line">${renderAuthorsHTML(entry.authors)}</div>${entry.identifier ? `<div class="entry-meta">申请号 / 专利号：${escapeHTML(entry.identifier)}</div>` : ''}<div class="research-tags">${researchAnnotations(entry, { includePublished: true }).map((tag) => `<span>${escapeHTML(tag)}</span>`).join('')}</div>` : ''}${entry.description ? `<p>${escapeHTML(entry.description.slice(0, 350))}${entry.description.length > 350 ? '…' : ''}</p>` : ''}</article>`).join('') : `<div class="empty-library"><h3>还没有${SECTIONS.find((s) => s.id === category).title}</h3><p>先保存完整的经历，制作简历时再选择适用条目。</p><button id="empty-add-entry" class="button primary">＋ 添加第一条</button></div>`;
    if (category === 'awards') {
      for (const entry of entries.filter((entry) => isCertificate(entry) || entry.awardStyle === 'badge')) {
        const card = $('#library-section-content').querySelector(`[data-entry-id="${entry.id}"]`);
        card.querySelector('.entry-card-header').insertAdjacentHTML('afterend', renderAwardHTML(entry));
      }
    }
    $('#empty-add-entry')?.addEventListener('click', () => editEntry());
  }

  function showCategory(nextCategory) {
    category = nextCategory;
    updateNav();
    const basic = category === 'basic';
    $('#library-section-title').textContent = basic ? '基本信息' : SECTIONS.find((s) => s.id === category).title;
    $('#library-section-description').textContent = basic ? '维护姓名、联系方式、简介和头像。' : '保存原始经历，同一条资料可以用于多份简历。';
    $('#add-entry').hidden = basic;
    if (basic) renderBasic(); else renderCategory();
  }

  function editEntry(id) {
    editingId = id;
    const section = SECTIONS.find((s) => s.id === category);
    const entry = getModel().library.entries[category].find((e) => e.id === id) || {};
    $('#entry-dialog-title').textContent = `${id ? '编辑' : '添加'}${section.title}`;
    $('#entry-fields').innerHTML = section.fields.filter(([key]) => !['status', 'venueBold'].includes(key)).map(([key, label, required]) => key === 'logo' ? `<div class="form-label">学校 Logo<input name="logo" type="hidden" value="${escapeHTML(entry.logo || '')}"><div class="school-logo-controls">${schoolLogo(entry.school, entry.logo) ? `<img class="library-school-logo" src="${escapeHTML(schoolLogo(entry.school, entry.logo))}" alt="学校校标">` : ''}<button type="button" id="upload-school-logo" class="button secondary">上传学校 Logo</button><button type="button" id="reset-school-logo" class="button subtle">使用默认</button><input id="entry-logo-file" type="file" accept="image/png,image/jpeg,image/webp" hidden></div><small>同济大学自动使用官方校标。</small></div>` : key === 'kind' && category === 'awards' ? `<label class="form-label">${label}<select name="kind"><option value="奖项" ${entry.kind !== '证书' ? 'selected' : ''}>荣誉奖项</option><option value="证书" ${entry.kind === '证书' ? 'selected' : ''}>证书徽章</option></select></label>` : `<label class="form-label">${label}<input name="${key}" value="${escapeHTML(entry[key] || '')}" ${required ? 'required' : ''} maxlength="500" ${['start', 'end', 'date'].includes(key) ? 'placeholder="例如 2024.09 / 至今"' : ''}></label>`).join('');
    if (category === 'awards') {
      const styleField = $('#entry-fields [name="awardStyle"]').parentElement;
      styleField.innerHTML = `奖项展示方式<select name="awardStyle" aria-label="奖项展示方式"><option value="" ${entry.awardStyle !== 'badge' ? 'selected' : ''}>文字行</option><option value="badge" ${entry.awardStyle === 'badge' ? 'selected' : ''}>荣誉徽章（金色文字）</option></select><small>徽章显示名称与时间，隐藏颁发单位，与证书并排。</small>`;
    }
    if (category === 'research') {
      const status = normalizeResearchStatus(entry.status);
      const choices = RESEARCH_STATUSES.some(([value]) => value === status) ? RESEARCH_STATUSES : [...RESEARCH_STATUSES, [status, `原有状态：${status}`]];
      $('#entry-fields').insertAdjacentHTML('beforeend', `<label class="form-label">成果进度<select name="status" aria-label="成果进度">${choices.map(([value, title]) => `<option value="${escapeHTML(value)}" ${value === status ? 'selected' : ''}>${escapeHTML(title)}</option>`).join('')}</select></label><label class="research-format-option"><input name="venueBold" type="checkbox" ${entry.venueBold ? 'checked' : ''}><span>期刊 / 会议名称加粗</span></label><p class="source-hint full-width research-status-hint">已发表状态会保存在资料库中，简历仅显示等级、影响因子和署名信息。其他进度按所选状态显示。</p>`);
    }
    $('#upload-school-logo')?.addEventListener('click', () => $('#entry-logo-file').click());
    $('#reset-school-logo')?.addEventListener('click', () => { $('#entry-fields [name="logo"]').value = ''; $('#entry-fields .library-school-logo')?.remove(); });
    $('#entry-logo-file')?.addEventListener('change', (event) => {
      const file = event.target.files[0]; event.target.value = '';
      if (!file) return;
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) { notify('请选择 1 MB 以内的 PNG、JPG 或 WebP。'); return; }
      const reader = new FileReader(); reader.onload = () => {
        $('#entry-fields [name="logo"]').value = reader.result;
        let image = $('#entry-fields .library-school-logo');
        if (!image) { image = document.createElement('img'); image.className = 'library-school-logo'; image.alt = '学校校标'; $('#upload-school-logo').before(image); }
        image.src = reader.result;
      }; reader.readAsDataURL(file);
    });
    $('#entry-description').value = entry.description || '';
    $('#entry-dialog').showModal();
  }

  $('#library-nav').addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (button) showCategory(button.dataset.category);
  });
  $('#add-entry').addEventListener('click', () => editEntry());
  $('#library-section-content').addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit]');
    if (edit) { editEntry(edit.dataset.edit); return; }
    const remove = event.target.closest('[data-delete]');
    if (remove && await confirmAction('删除原始资料？', '这条资料将从资料库中移除。已生成的编辑稿会保留，重新组合简历时将不再包含此条目。')) {
      const model = getModel();
      model.library.entries[category] = model.library.entries[category].filter((e) => e.id !== remove.dataset.delete);
      for (const resume of model.resumes) {
        resume.selected[category] = resume.selected[category].filter((id) => id !== remove.dataset.delete);
        delete resume.overrides[remove.dataset.delete];
      }
      libraryChanged();
      renderCategory();
      updateNav();
    }
  });
  $('#entry-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const section = SECTIONS.find((s) => s.id === category);
    const entries = getModel().library.entries[category];
    const existing = entries.find((entry) => entry.id === editingId);
    if (!existing && entries.length >= 200) { notify('此分类最多保存 200 条经历。'); return; }
    const entry = existing || { id: makeId() };
    const form = new FormData(event.target);
    for (const [key] of section.fields) entry[key] = key === 'venueBold' ? form.get(key) === 'on' : String(form.get(key) || '').trim();
    entry.description = $('#entry-description').value.trim().slice(0, 50000);
    if (!existing) entries.push(entry);
    libraryChanged();
    $('#entry-dialog').close();
    renderCategory();
    updateNav();
    notify('原始资料已保存。');
  });
  async function cropAvatar(source, crop) {
    try {
      const result = await openAvatarCropper(source, crop);
      if (!result) return;
      Object.assign(getModel().library.basic, { avatar: result.avatar, avatarSource: result.source, avatarCrop: result.crop });
      libraryChanged();
      if (category === 'basic') renderBasic();
      notify('头像区域已保存。重新生成简历后会使用新头像。');
    } catch { notify('头像无法读取，请上传本地照片重试。'); }
  }
  $('#library-avatar-file').addEventListener('change', (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) { notify('请选择 3 MB 以内的 PNG、JPG 或 WebP 图片。'); return; }
    const reader = new FileReader();
    reader.onload = () => cropAvatar(reader.result);
    reader.onerror = () => notify('头像读取失败，请重试。');
    reader.readAsDataURL(file);
  });
  return {
    refresh: () => showCategory(category),
    open: (nextCategory = 'basic') => { navigate('library'); showCategory(nextCategory); },
  };
}
