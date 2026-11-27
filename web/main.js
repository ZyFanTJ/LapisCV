import './app.css';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import commonCSS from '../styles/main.css?raw';
import { TEMPLATES, getTemplate } from './templates.js';
import { initWorkbench } from './workbench.js';
import chineseTemplate from '../templates/vscode/template-cn.md?raw';
import englishTemplate from '../templates/vscode/template-en.md?raw';
import sansRegular from '../.web-fonts/SourceHanSansCN-Regular.ttf?url';
import sansMedium from '../.web-fonts/SourceHanSansCN-Medium.ttf?url';
import sansBold from '../.web-fonts/SourceHanSansCN-Bold.ttf?url';
import serifBold from '../.web-fonts/SourceHanSerifCN-Bold.ttf?url';
import monoRegular from '../fonts/JetBrainsMono-Regular.ttf?url';
import iconFont from '../fonts/iconfont.ttf?url';
import { FONT_SECTIONS, BODY_SIZES, TITLE_SIZES, normalizeLayout } from './layout.js';
import { arrangeResume, presentationCSS } from './presentation.js';
import { openAvatarCropper } from './avatar-cropper.js';
import { initPaneTabs } from './pane-tabs.js';
import { initPreviewZoom } from './preview-zoom.js';

const $ = (selector) => document.querySelector(selector);
const editor = $('#markdown-editor');
const frame = $('#resume-preview');
const storageKey = 'lapiscv.web.draft.v1';
const fonts = {
  'SourceHanSansCN-Regular.ttf': sansRegular,
  'SourceHanSansCN-Medium.ttf': sansMedium,
  'SourceHanSansCN-Bold.ttf': sansBold,
  'SourceHanSerifCN-Bold.ttf': serifBold,
  'JetBrainsMono-Regular.ttf': monoRegular,
  'iconfont.ttf': iconFont,
};
const defaults = { markdown: chineseTemplate, theme: 'serif', ...normalizeLayout() };
let state = { ...defaults };
let renderTimer;
let saveTimer;
let toastTimer;
let frameObserver;
let paperHeight = 1123;
let replacementResolver;
let storageAvailable = true;
let rendering = Promise.resolve();
let renderRevision = 0;
let workbench;
const maxMarkdownBytes = 12 * 1024 * 1024;
const previewZoom = initPreviewZoom({ viewport: $('#preview-scroll'), wrapper: $('#paper-wrap'), frame, select: $('#zoom'), getPaperHeight: () => paperHeight });

function notify(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4500);
}

function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(storageKey));
    if (!draft || typeof draft.markdown !== 'string') return;
    state.markdown = draft.markdown;
    if (TEMPLATES.some((template) => template.id === draft.theme)) state.theme = draft.theme;
    if (['9', '9.5', '10', '10.5', '11', '12'].includes(draft.fontSize)) state.fontSize = draft.fontSize;
    if (['1.5', '1.6', '1.8', '2'].includes(draft.lineHeight)) state.lineHeight = draft.lineHeight;
    if (['10', '15', '20'].includes(draft.margin)) state.margin = draft.margin;
    if (/^#[\da-f]{6}$/i.test(draft.accent)) state.accent = draft.accent;
    $('#save-status').textContent = '已恢复本地草稿';
  } catch {
    $('#save-status').textContent = '暂未保存 · 可下载 .md';
  }
}

function saveDraft() {
  clearTimeout(saveTimer);
  if (workbench?.handlesPersistence) return;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    $('#save-status').textContent = '已保存到本地';
    storageAvailable = true;
  } catch {
    $('#save-status').textContent = '保存失败 · 请下载 .md';
    if (storageAvailable) notify('浏览器存储不可用或已满，请保存 .md 文件备份。');
    storageAvailable = false;
  }
}

function scheduleSave() {
  if (workbench?.handlesPersistence) return;
  $('#save-status').textContent = '正在保存…';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveDraft, 450);
}

function documentName() {
  const heading = state.markdown.match(/^#\s+(.+)$/m)?.[1] || '我的简历';
  return heading.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/[.*_`]/g, '').trim().slice(0, 60) || '我的简历';
}

function updateEditorInfo() {
  const lines = state.markdown.split('\n').length;
  $('#line-numbers').textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
  $('#word-count').textContent = `${state.markdown.replace(/\s/g, '').length.toLocaleString('zh-CN')} 字`;
  $('#document-name').textContent = `${documentName()}.md`;
  document.title = `${documentName()} · LapisCV`;
}

function themeStyles() {
  const source = getTemplate(state.theme).css;
  // The editor-specific screen rules are replaced by A4 paper rules below.
  return source.replace(/@media screen\s*\{\s*body\s*\{[\s\S]*?\}\s*\}/g, '')
    .replace(/@font-face\s*\{/g, '@font-face { font-display: swap;')
    .replace(/url\(['"]?\.\.\/fonts\/([^)'"?]+)(?:\?[^)'"\s]*)?['"]?\)/g, (_, name) => {
      return `url("${new URL(fonts[name], window.location.href).href}")`;
    });
}

function sanitizedMarkdown() {
  const clean = DOMPurify.sanitize(marked.parse(state.markdown, { breaks: true, gfm: true }), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'link', 'meta', 'base', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'video', 'audio'],
    FORBID_ATTR: ['style', 'srcset'],
    ADD_ATTR: ['alt'],
    RETURN_DOM_FRAGMENT: true,
  });
  const container = document.createElement('div');
  container.append(clean);
  arrangeResume(container, state);
  container.querySelectorAll('img').forEach((image) => {
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
  });
  return container.innerHTML;
}

function previewDocument(revision) {
  const content = sanitizedMarkdown();
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: http: data: blob:; font-src 'self' data:; style-src 'unsafe-inline'"><title>${DOMPurify.sanitize(documentName(), { ALLOWED_TAGS: [] })}</title><style>
    ${themeStyles()}
    ${commonCSS}
    * { box-sizing: border-box; }
    html { background: #fff; }
    body { margin: 0; padding: 13mm ${state.margin}mm; width: 210mm; min-height: 297mm; display: flow-root;
      --text-size: ${state.fontSize}pt; --line-height: ${state.lineHeight}; --color-accent: ${state.accent};
      --text-normal: #353a42; --text-strong: #121418; --background-primary: #fff; overflow-wrap: anywhere; }
    h2 { border-bottom-color: color-mix(in srgb, var(--color-accent), transparent 55%); }
    h3 a, h4 a, h5 a, h6 a { font-size: calc(var(--h3-size) - .5pt); }
    p:empty { display: none; }
    blockquote { margin-left: 0; margin-right: 0; }
    img { max-width: 100%; }
    .entry-title, div[alt="entry-title"] { gap: 3mm; flex-wrap: wrap; }
    .entry-title > p, div[alt="entry-title"] > p { flex-shrink: 0; }
    table { border-collapse: collapse; width: 100%; font-family: var(--text-font); font-size: var(--text-size); margin: 2mm 0; }
    td, th { text-align: left; border: 1px solid #dae3ea; padding: 1mm 2mm; }
    pre { white-space: pre-wrap; padding: 2mm; background: #f5f7fa; }
    a { overflow-wrap: anywhere; }
    .research-citation { margin: 2.2mm 0; break-inside: avoid; }
    .research-annotations { color: var(--color-accent); font-weight: 500; }
    ${state.theme === 'serif' ? 'h1, blockquote p { text-align: left; } blockquote { margin: 0 1mm 6mm; }' : 'h1, blockquote p { text-align: center; } blockquote { margin: 0 0 5mm; }'}
    ${presentationCSS(state)}
    .empty-state { text-align: center; color: #98a3b3; padding-top: 60mm; font-size: 11pt; }
    @page { size: A4; margin: 13mm ${state.margin}mm; }
    @media print {
      html, body { width: auto; min-height: 0; background: #fff; }
      body { padding: 0; margin: 0; box-shadow: none; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .entry-title, div[alt="entry-title"], blockquote, tr { break-inside: avoid; }
      h1, h2, h3, h4, h5, h6 { break-after: avoid; }
      p, li { orphans: 2; widows: 2; }
      hr { break-after: page; page-break-after: always; height: 0; border: 0; margin: 0; visibility: hidden; }
      .empty-state { display: none; }
    }
  </style></head><body data-render-revision="${revision}">${content || '<p class="empty-state">从左侧写下你的第一段经历。</p>'}</body></html>`;
}

function scalePreview() {
  previewZoom.refresh();
}

function measurePaper() {
  if (!frame.contentDocument?.body) return;
  paperHeight = Math.max(1123, frame.contentDocument.body.scrollHeight);
  scalePreview();
}

function render() {
  clearTimeout(renderTimer);
  frameObserver?.disconnect();
  const revision = ++renderRevision;
  // Wait for parsed content rather than window.load, which can wait on remote images.
  // A new edit supersedes an older render immediately.
  rendering = new Promise((resolve) => {
    const ready = async () => {
      if (revision !== renderRevision) { resolve(); return; }
      const doc = frame.contentDocument;
      if (doc?.body?.dataset.renderRevision !== String(revision)) {
        requestAnimationFrame(ready);
        return;
      }
      doc.querySelectorAll('a').forEach((link) => link.addEventListener('click', (event) => event.preventDefault()));
      previewZoom.attachDocument(doc);
      doc.querySelectorAll('img.avatar, img[alt="avatar"]').forEach((avatar) => {
        avatar.title = '点击调整头像显示区域'; avatar.tabIndex = 0; avatar.setAttribute('role', 'button'); avatar.setAttribute('aria-label', '调整头像显示区域');
        avatar.addEventListener('click', () => workbench?.adjustAvatar());
        avatar.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); workbench?.adjustAvatar(); } });
      });
      measurePaper();
      frameObserver = new ResizeObserver(measurePaper);
      frameObserver.observe(doc.body);
      await doc.fonts.ready;
      if (revision === renderRevision) measurePaper();
      resolve();
    };
    frame.srcdoc = previewDocument(revision);
    requestAnimationFrame(ready);
  });
  return rendering;
}

function contentChanged() {
  state.markdown = editor.value;
  workbench?.onMarkdownChanged(state.markdown);
  updateEditorInfo();
  clearTimeout(renderTimer);
  renderTimer = setTimeout(render, 140);
  scheduleSave();
}

function downloadMarkdown() {
  const url = URL.createObjectURL(new Blob([state.markdown], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${documentName()}.md`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('Markdown 文件已保存。');
}

async function exportPDF() {
  const button = $('#pdf-button');
  button.disabled = true;
  button.textContent = '准备 PDF…';
  try {
    await render();
    const doc = frame.contentDocument;
    await doc.fonts.ready;
    for (const image of doc.images) image.loading = 'eager';
    await Promise.all(Array.from(doc.images, (image) => image.complete ? Promise.resolve() : new Promise((resolve) => {
      image.addEventListener('load', resolve, { once: true });
      image.addEventListener('error', resolve, { once: true });
      setTimeout(resolve, 3500);
    })));
    let missingImages = false;
    for (const image of doc.images) {
      if (!image.complete || !image.naturalWidth) {
        image.removeAttribute('src');
        image.hidden = true;
        missingImages = true;
      }
    }
    frame.contentWindow.focus();
    frame.contentWindow.print();
    notify(missingImages ? '部分图片无法加载，已在本次导出中略过。可通过头像按钮插入本地图片。' : '在打印窗口选择“另存为 PDF”，关闭页眉和页脚。');
  } catch (error) {
    console.error('PDF export failed:', error);
    notify('打印窗口未打开，请使用 Edge 或 Chrome 重试。');
  } finally {
    button.disabled = false;
    button.innerHTML = '<span aria-hidden="true">↓</span> 导出 PDF';
  }
}

async function confirmReplacement() {
  if (!state.markdown.trim()) return true;
  $('#replace-dialog').showModal();
  return new Promise((resolve) => { replacementResolver = resolve; });
}

function finishReplacement(confirmed) {
  replacementResolver?.(confirmed);
  replacementResolver = undefined;
  $('#replace-dialog').close();
}

function setMarkdown(markdown) {
  editor.value = markdown;
  editor.scrollTop = 0;
  $('#line-numbers').scrollTop = 0;
  $('#preview-scroll').scrollTop = 0;
  contentChanged();
}

function insertFormat(format, customValue) {
  editor.focus();
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  const selected = editor.value.slice(start, end);
  const prefix = start > 0 && editor.value[start - 1] !== '\n' ? '\n' : '';
  const formats = {
    bold: `**${selected || '重点内容'}**`,
    heading: `${prefix}## ${selected || '章节标题'}\n`,
    list: `${prefix}${(selected || '经历描述').split('\n').map((line) => `- ${line}`).join('\n')}\n`,
    link: `[${selected || '链接文字'}](https://example.com)`,
    break: `${prefix}\n---\n\n`,
    avatar: `${prefix}\n${customValue || ''}\n`,
    indent: '  ',
  };
  // Native insertion preserves the textarea's undo history in Chromium browsers.
  if (!document.execCommand('insertText', false, formats[format])) {
    editor.setRangeText(formats[format], start, end, 'end');
  }
  contentChanged();
}

readDraft();
initPaneTabs();
const sizeOptions = (choices) => choices.map((size) => `<option value="${size}">${size} pt</option>`).join('');
$('#name-size').innerHTML = sizeOptions(['18', '20', '22', '24', '25', '26', '28', '30', '32']);
$('#contact-size').innerHTML = sizeOptions(BODY_SIZES);
$('#section-fonts').innerHTML = `<div class="section-font-heading"><span>各部分字号</span><span>正文</span><span>章节</span><span>条目</span></div>` + FONT_SECTIONS.map(([id, title]) => `<div class="section-font-row"><span>${title}</span>${['body', 'heading', 'entry'].map((key, index) => `<select data-section-font="${id}" data-font-role="${key}" aria-label="${title}${['正文', '章节标题', '条目标题'][index]}字号"><option value="">跟随默认</option>${sizeOptions(key === 'body' ? BODY_SIZES : TITLE_SIZES)}</select>`).join('')}</div>`).join('');
function syncLayoutControls() {
  for (const [selector, key] of [['#name-size', 'nameSize'], ['#contact-size', 'contactSize']]) $(selector).value = state[key];
  $('#compact-header').checked = state.compactHeader;
  $('#compact-projects').checked = state.compactProjects;
  document.querySelectorAll('[data-section-font]').forEach((input) => { input.value = state.sectionSizes[input.dataset.sectionFont]?.[input.dataset.fontRole] || ''; });
}
function layoutChanged() { workbench?.onLayoutChanged(state); render(); scheduleSave(); }
$('#section-fonts').addEventListener('change', (event) => {
  const input = event.target.closest('[data-section-font]');
  if (!input) return;
  state.sectionSizes[input.dataset.sectionFont][input.dataset.fontRole] = input.value;
  layoutChanged();
});
for (const [selector, key] of [['#name-size', 'nameSize'], ['#contact-size', 'contactSize'], ['#compact-header', 'compactHeader'], ['#compact-projects', 'compactProjects']]) $(selector).addEventListener('input', (event) => {
  state[key] = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
  layoutChanged();
});
$('#reset-section-fonts').addEventListener('click', () => { state.sectionSizes = normalizeLayout().sectionSizes; syncLayoutControls(); layoutChanged(); });
syncLayoutControls();
$('.theme-switch').innerHTML = TEMPLATES.map((template) => `<button data-theme="${template.id}" aria-pressed="false">${template.name}</button>`).join('');
editor.value = state.markdown;
$('#font-size').value = state.fontSize;
$('#line-height').value = state.lineHeight;
$('#page-margin').value = state.margin;
$('#accent-color').value = state.accent;
document.querySelectorAll('[data-theme]').forEach((button) => {
  button.setAttribute('aria-pressed', String(button.dataset.theme === state.theme));
  button.addEventListener('click', () => {
    state.theme = button.dataset.theme;
    workbench?.onLayoutChanged(state);
    document.querySelectorAll('[data-theme]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    render();
    scheduleSave();
  });
});
for (const [selector, property] of [['#font-size', 'fontSize'], ['#line-height', 'lineHeight'], ['#page-margin', 'margin'], ['#accent-color', 'accent']]) {
  $(selector).addEventListener('input', (event) => {
    state[property] = event.target.value;
    workbench?.onLayoutChanged(state);
    render();
    scheduleSave();
  });
}
editor.addEventListener('input', contentChanged);
editor.addEventListener('scroll', () => { $('#line-numbers').scrollTop = editor.scrollTop; });
editor.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') { event.preventDefault(); insertFormat('indent'); }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') { event.preventDefault(); insertFormat('bold'); }
});
window.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); downloadMarkdown(); }
});
window.addEventListener('pagehide', saveDraft);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveDraft(); });
window.addEventListener('beforeunload', (event) => {
  saveDraft();
  if (!storageAvailable || workbench?.hasUnsavedChanges) { event.preventDefault(); event.returnValue = ''; }
});
document.querySelectorAll('[data-format]').forEach((button) => button.addEventListener('click', () => insertFormat(button.dataset.format)));
$('#download-button').addEventListener('click', downloadMarkdown);
$('#pdf-button').addEventListener('click', exportPDF);
$('#import-button').addEventListener('click', () => $('#markdown-file').click());
$('#markdown-file').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > maxMarkdownBytes) { notify('Markdown 文件过大，请选择 12 MB 以内的文件。'); return; }
  try {
    const text = await file.text();
    if (await confirmReplacement()) { setMarkdown(text.replace(/^\uFEFF/, '')); notify(`已导入 ${file.name}`); }
  } catch { notify('文件读取失败，请重新选择文件。'); }
});
$('#avatar-button').addEventListener('click', () => $('#avatar-file').click());
$('#avatar-file').addEventListener('change', (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) {
    notify('请选择 3 MB 以内的 PNG、JPG 或 WebP 图片。'); return;
  }
  const reader = new FileReader();
  reader.addEventListener('load', async () => {
    try {
      if (workbench?.handlesPersistence) { await workbench.adjustAvatar(reader.result); return; }
      const cropped = await openAvatarCropper(reader.result);
      if (!cropped) return;
      const existing = /<img\b(?=[^>]*(?:class=["']avatar["']|alt=["']avatar["']))[^>]*>/i;
      const image = `<img class="avatar" alt="avatar" src="${cropped.avatar}">`;
      if (existing.test(state.markdown)) setMarkdown(state.markdown.replace(existing, image));
      else insertFormat('avatar', image);
      notify('裁剪后的头像已嵌入简历。');
    } catch { notify('图片读取失败，请重试。'); }
  });
  reader.addEventListener('error', () => notify('图片读取失败，请重试。'));
  reader.readAsDataURL(file);
});
document.querySelectorAll('[data-template]').forEach((button) => button.addEventListener('click', async () => {
  if (await confirmReplacement()) { setMarkdown(button.dataset.template === 'cn' ? chineseTemplate : englishTemplate); notify('示例已载入，可以开始修改。'); }
}));
$('#cancel-replace').addEventListener('click', () => finishReplacement(false));
$('#confirm-replace').addEventListener('click', () => finishReplacement(true));
$('#backup-replace').addEventListener('click', () => { downloadMarkdown(); finishReplacement(true); });
$('#replace-dialog').addEventListener('cancel', () => finishReplacement(false));
$('#help-button').addEventListener('click', () => $('#help-dialog').showModal());
$('#close-help').addEventListener('click', () => $('#help-dialog').close());
new ResizeObserver(scalePreview).observe($('#preview-scroll'));
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
  document.body.dataset.view = button.dataset.view;
  document.querySelectorAll('[data-view]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
  requestAnimationFrame(scalePreview);
}));
updateEditorInfo();
render();
workbench = initWorkbench({
  initialState: { ...state },
  notify,
  applyResume(resume) {
    state.markdown = resume.markdown;
    state.theme = resume.templateId;
    Object.assign(state, normalizeLayout(resume.layout));
    editor.value = state.markdown;
    $('#font-size').value = state.fontSize;
    $('#line-height').value = state.lineHeight;
    $('#page-margin').value = state.margin;
    $('#accent-color').value = state.accent;
    syncLayoutControls();
    document.querySelectorAll('[data-theme]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.theme === state.theme)));
    updateEditorInfo();
    render();
    scheduleSave();
  },
});
