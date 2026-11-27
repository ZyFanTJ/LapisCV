import { normalizeLayout, SECTION_ALIASES } from './layout.js';
import { schoolLogo } from './school-logos.js';
import { BRAND_ICONS } from './brand-icons.js';

export const SECTIONS = [
  { id: 'education', title: '教育经历', icon: '&#xe80c;', fields: [['degree', '学历'], ['school', '学校', true], ['major', '专业'], ['college', '学院'], ['start', '开始时间'], ['end', '结束时间'], ['logo', '学校 Logo']], titleOf: (e) => [e.degree, e.school, e.major, e.college].filter(Boolean).join(' · ') },
  { id: 'experience', title: '工作经历', icon: '&#xe618;', fields: [['company', '公司 / 机构', true], ['role', '岗位'], ['start', '开始时间'], ['end', '结束时间']], titleOf: (e) => [e.company, e.role].filter(Boolean).join(' · ') },
  { id: 'projects', title: '项目经验', icon: '&#xe635;', fields: [['name', '项目名称', true], ['role', '承担角色'], ['url', '项目链接'], ['start', '开始时间'], ['end', '结束时间']], titleOf: (e) => [e.name, e.role].filter(Boolean).join(' · ') },
  { id: 'research', title: '科研成果', icon: '&#xecfa;', fields: [['title', '成果 / 论文名称', true], ['kind', '成果类型（论文 / 专利）'], ['venue', '期刊 / 会议 / 机构'], ['venueBold', '期刊 / 会议名称加粗'], ['authors', '作者（用 **姓名** 标记本人）'], ['date', '年份 / 时间'], ['grade', '成果等级 / 影响因子'], ['contribution', '本人署名 / 贡献'], ['status', '成果进度'], ['identifier', '申请号 / 专利号'], ['url', '成果链接']], titleOf: (e) => e.title },
  { id: 'skills', title: '专业技能', icon: '&#xecfa;', fields: [['title', '技能分组', true]], titleOf: (e) => e.title },
  { id: 'awards', title: '荣誉奖项与证书', icon: '&#xe80c;', fields: [['title', '奖项 / 证书名称', true], ['kind', '成果类型'], ['awardStyle', '奖项展示方式'], ['issuer', '颁发单位'], ['date', '获得时间'], ['badge', '徽章简称（证书选填）'], ['badgeDetail', '徽章附注 / 分数（选填）']], titleOf: (e) => e.title },
  { id: 'extras', title: '其他经历', icon: '&#xe635;', fields: [['title', '条目名称', true], ['organization', '机构 / 补充信息'], ['date', '时间']], titleOf: (e) => e.title },
];
export const BASIC_FIELDS = [['name', '姓名'], ['title', '职业方向 / 个人标题'], ['phone', '电话'], ['email', '邮箱'], ['location', '所在地'], ['website', '个人网站 / 作品集'], ['github', 'GitHub 主页'], ['tokenUsage', '累计 Token 消耗量（B）'], ['tokenPeriod', 'Token 统计周期（选填）'], ['codexPlan', 'Codex 订阅级别'], ['claudePlan', 'Claude 订阅级别'], ['geminiPlan', 'Gemini 订阅级别']];
export const STORE_KEY = 'lapiscv.workbench.v1';
export const makeId = () => crypto.randomUUID();
export const escapeHTML = (text = '') => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mdText = (text = '') => String(text).replace(/[\\`*_{}\[\]<>#]/g, '\\$&').replace(/\r?\n/g, ' ');
const safeURL = (value) => /^(https?:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(value || '') ? value : '';

export const degreeRank = (degree = '') => /博士|ph\.?d|doctor/i.test(degree) ? 3 : /硕士|master/i.test(degree) ? 2 : /本科|学士|bachelor/i.test(degree) ? 1 : 0;
export const sortEducation = (entries) => [...entries].sort((a, b) => degreeRank(b.degree) - degreeRank(a.degree) || (b.start || '').localeCompare(a.start || '', undefined, { numeric: true }));
export const isCertificate = (entry) => entry.kind === '证书' || Boolean(entry.badge) || /CET[-\s]?[46]/i.test(entry.title || '');
export function renderCertificateHTML(entry) {
  const code = entry.badge || entry.title?.match(/CET[-\s]?[46]/i)?.[0]?.toUpperCase().replace(/[\s-]/g, '').replace('CET', 'CET-') || entry.title;
  const detail = entry.badgeDetail || (/CET-?4/i.test(code) ? '大学英语四级' : /CET-?6/i.test(code) ? '大学英语六级' : '证书');
  const theme = /CET-?6/i.test(code) ? ' credential-green' : '';
  return `<div class="certificate-entry"><span class="credential-badge${theme}" role="img" aria-label="${escapeHTML([entry.title, entry.badgeDetail].filter(Boolean).join(' · '))}"><span class="credential-label">${escapeHTML(code)}</span><span class="credential-value">${escapeHTML(detail)}</span></span>${entry.issuer ? `<span class="certificate-issuer">${escapeHTML(entry.issuer)}</span>` : ''}${entry.date ? `<span class="certificate-date">${escapeHTML(entry.date)}</span>` : ''}</div>`;
}
export function renderAwardHTML(entry) {
  if (isCertificate(entry)) return renderCertificateHTML(entry);
  if (entry.awardStyle === 'badge') {
    return `<div class="certificate-entry award-badge-entry"><span class="credential-badge honor-badge"><span class="credential-label honor-title">${escapeHTML(entry.title)}</span>${entry.date ? `<span class="credential-value honor-date">${escapeHTML(entry.date)}</span>` : ''}</span></div>`;
  }
  return `<div class="entry-title award-entry"><h3><span>${escapeHTML(entry.title)}</span>${entry.issuer ? `<span class="award-issuer">${escapeHTML(entry.issuer)}</span>` : ''}</h3>${entry.date ? `<p>${escapeHTML(entry.date)}</p>` : ''}</div>`;
}
export function renderEducationHTML(entry) {
  const logo = schoolLogo(entry.school, entry.logo);
  const time = [entry.start, entry.end].filter(Boolean).join(' - ');
  return `<div class="entry-title education-entry" data-degree="${escapeHTML(entry.degree)}"><h3>${entry.degree ? `<span class="education-degree">${escapeHTML(entry.degree)}</span>` : ''}${logo ? `<img class="school-logo" src="${escapeHTML(logo)}" alt="${escapeHTML(entry.school)}校标">` : ''}<span class="education-school">${escapeHTML([entry.school, entry.major, entry.college].filter(Boolean).join(' · '))}</span></h3>${time ? `<p>${escapeHTML(time)}</p>` : ''}</div>`;
}

export function formatTokenBillions(value = '') {
  const raw = String(value).trim();
  if (!raw) return '';
  const explicitTokens = /tokens?$/i.test(raw);
  const amount = raw.replace(/\s*tokens?$/i, '').match(/^([\d,]+(?:\.\d+)?)\s*(亿|万|B|M|K|billion)?$/i);
  if (!amount) return raw;
  const number = Number(amount[1].replaceAll(',', ''));
  if (!Number.isFinite(number)) return raw;
  const unit = (amount[2] || '').toUpperCase();
  const factor = { 亿: .1, 万: .00001, B: 1, BILLION: 1, M: .001, K: .000001 }[unit] || (explicitTokens ? 1e-9 : 1);
  return `${new Intl.NumberFormat('en-US', { useGrouping: false, maximumFractionDigits: 9 }).format(number * factor)} B`;
}

export function renderAIProfileHTML(basic, resume) {
  if (resume.showAIProfile === false) return '';
  const badges = [];
  if (basic.tokenUsage?.trim()) {
    const usage = formatTokenBillions(basic.tokenUsage);
    badges.push(`<span class="cv-ai-badge"><span class="cv-ai-label">累计 Token 消耗量</span><span class="cv-ai-value">${escapeHTML(usage)}${basic.tokenPeriod?.trim() ? ` · ${escapeHTML(basic.tokenPeriod.trim())}` : ''}</span></span>`);
  }
  for (const [brand, label] of [['codex', 'Codex'], ['claude', 'Claude'], ['gemini', 'Gemini']]) {
    const plan = basic[`${brand}Plan`]?.trim();
    if (!plan) continue;
    badges.push(`<span class="cv-ai-badge cv-${brand}-badge"><span class="cv-ai-label"><img class="cv-brand-icon cv-${brand}-icon" src="${BRAND_ICONS[brand]}" alt="" aria-hidden="true">${label}</span><span class="cv-ai-value">${escapeHTML(plan)}</span></span>`);
  }
  return badges.length ? `<div class="cv-ai-profile">${badges.join(' ')}</div>` : '';
}

export function renderAuthorsHTML(authors = '') {
  // Support name emphasis without allowing arbitrary HTML in a structured field.
  return String(authors).split(/(\*\*[^*\n]+\*\*)/g).map((part) =>
    /^\*\*[^*\n]+\*\*$/.test(part) ? `<strong>${escapeHTML(part.slice(2, -2))}</strong>` : escapeHTML(part)
  ).join('');
}

export const RESEARCH_STATUSES = [
  ['', '未标注'], ['In preparation', '准备中'], ['Submitted', '已投稿'], ['under review', '审稿中'],
  ['Major Revision', '大修'], ['Minor Revision', '小修'], ['Accept', '已接收'], ['Published', '已发表（简历不显示）'],
  ['邀稿', '邀稿'], ['Rejected', '未接收'], ['已公开', '专利已公开'], ['已授权', '专利已授权'],
];
const statusAliases = {
  published: 'Published', 已发表: 'Published', accept: 'Accept', accepted: 'Accept', 已接收: 'Accept',
  underreview: 'under review', 审稿中: 'under review', majorrevision: 'Major Revision', 大修: 'Major Revision',
  minorrevision: 'Minor Revision', 小修: 'Minor Revision', submitted: 'Submitted', 已投稿: 'Submitted',
  inpreparation: 'In preparation', 准备中: 'In preparation', invited: '邀稿', 邀稿: '邀稿',
  rejected: 'Rejected', 未接收: 'Rejected', 已公开: '已公开', 已授权: '已授权',
};
export function normalizeResearchStatus(status = '') {
  const raw = String(status).trim();
  const key = raw.toLowerCase().replace(/[\s_-]+/g, '');
  return Object.hasOwn(statusAliases, key) ? statusAliases[key] : raw;
}
export function researchAnnotations(entry, { includePublished = false } = {}) {
  const status = normalizeResearchStatus(entry.status);
  return [entry.grade, entry.contribution, status === 'Published' && !includePublished ? '' : status].filter(Boolean);
}

export function renderResearchCitationHTML(entry) {
  const authors = entry.authors?.trim();
  const authorPart = authors ? `${renderAuthorsHTML(authors)}${/[.。]$/.test(authors) ? ' ' : '. '}` : '';
  let venue = entry.venue ? `<em>${escapeHTML(entry.venue)}</em>` : '';
  if (venue && entry.venueBold) venue = `<strong class="research-venue">${venue}</strong>`;
  const date = entry.date && !entry.venue?.includes(entry.date) ? escapeHTML(entry.date) : '';
  const publication = [venue, date].filter(Boolean).join(', ');
  const identifier = entry.identifier ? `编号 ${escapeHTML(entry.identifier)}` : '';
  const annotations = researchAnnotations(entry).map(escapeHTML).join(' · ');
  const publicationEnd = !date && /[.。]$/.test(entry.venue || '') ? '' : '.';
  return `<p class="research-citation">${authorPart}${escapeHTML(entry.title)}.${publication ? ` ${publication}${publicationEnd}` : ''}${identifier ? ` ${identifier}.` : ''}${annotations ? ` <span class="research-annotations">(${annotations})</span>` : ''}</p>`;
}

export function emptyLibrary() {
  return { basic: { ...Object.fromEntries([...BASIC_FIELDS, ['summary'], ['summaryTitle'], ['avatar'], ['avatarSource']].map(([key]) => [key, ''])), avatarCrop: null }, entries: Object.fromEntries(SECTIONS.map((s) => [s.id, []])), revision: 0 };
}

export function createResume(library, name = '我的简历') {
  return {
    id: makeId(), name, targetJob: '', templateId: 'serif',
    selected: Object.fromEntries(SECTIONS.map((s) => [s.id, library.entries[s.id].map((e) => e.id)])),
    entryOrder: Object.fromEntries(SECTIONS.map((s) => [s.id, library.entries[s.id].map((e) => e.id)])),
    sectionOrder: SECTIONS.map((s) => s.id), showAvatar: true, showContact: true, showSummary: true, showGithub: true, showAIProfile: true,
    overrides: {}, markdown: '', manualDirty: false, needsCompose: false, sourceRevision: library.revision,
    avatarOverride: null,
    layout: normalizeLayout(), history: [], updatedAt: Date.now(),
  };
}

export function orderedEntries(library, resume, sectionId) {
  const entries = library.entries[sectionId];
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const ids = [...new Set([...(resume.entryOrder?.[sectionId] || resume.selected[sectionId]), ...entries.map((entry) => entry.id)])];
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean);
  return sectionId === 'education' ? sortEducation(ordered) : ordered;
}

function legacyEntryOrder(markdown, section, entries, selected) {
  const headings = [...markdown.matchAll(/^##[ \t]+([^\n]+)$/gm)];
  const index = headings.findIndex((heading) => SECTION_ALIASES[section.id].test(heading[1]));
  if (index < 0) return selected;
  const source = markdown.slice(headings[index].index, headings[index + 1]?.index ?? markdown.length);
  const positions = entries.filter((entry) => selected.includes(entry.id)).map((entry) => {
    const tagged = source.indexOf(`data-entry-id="${entry.id}"`);
    return { id: entry.id, index: tagged >= 0 ? tagged : source.indexOf(escapeHTML(section.titleOf(entry))) };
  });
  return [...positions.filter((entry) => entry.index >= 0).sort((a, b) => a.index - b.index).map((entry) => entry.id), ...selected.filter((id) => !positions.some((entry) => entry.id === id && entry.index >= 0))];
}

// Reorder complete source blocks; unfamiliar manual layouts stay untouched.
export function reorderDraftSection(markdown, sectionId, entries) {
  const headings = [...markdown.matchAll(/^##[ \t]+([^\n]+)$/gm)];
  const index = headings.findIndex((heading) => SECTION_ALIASES[sectionId]?.test(heading[1]));
  if (index < 0) return entries.length ? null : markdown;
  const start = headings[index].index;
  const end = headings[index + 1]?.index ?? markdown.length;
  const source = markdown.slice(start, end);
  if (/^---\s*$/m.test(source)) return null;
  const starts = [...source.matchAll(/^<(?:div|p)\b[^>]*class=["'][^"']*\b(?:entry-title|research-citation|certificate-entry|award-badge-entry)\b[^"']*["'][^>]*>/gm)];
  if (starts.length !== entries.length || !starts.length) return null;
  const blocks = starts.map((match, position) => {
    const text = source.slice(match.index, starts[position + 1]?.index ?? source.length);
    const id = match[0].match(/data-entry-id=["']([^"']+)["']/)?.[1];
    const matches = id ? entries.filter((entry) => entry.id === id) : entries.filter((entry) => text.includes(escapeHTML(SECTIONS.find((section) => section.id === sectionId).titleOf(entry))));
    return { text, id: matches.length === 1 ? matches[0].id : null };
  });
  if (blocks.some((block) => !block.id) || new Set(blocks.map((block) => block.id)).size !== entries.length) return null;
  if (blocks.every((block, position) => block.id === entries[position].id)) return markdown;
  const byId = new Map(blocks.map((block) => [block.id, block.text.replace(/\n+$/, '')]));
  const trailing = source.match(/\n*$/)[0];
  return markdown.slice(0, start) + source.slice(0, starts[0].index) + entries.map((entry) => byId.get(entry.id)).join('\n\n') + trailing + markdown.slice(end);
}

export function renderResumeMarkdown(library, resume) {
  const basic = library.basic;
  const parts = [`# ${mdText(basic.name || '姓名')}`];
  const contact = [];
  if (basic.title) contact.push(mdText(basic.title));
  if (resume.showContact) {
    if (basic.phone) contact.push(`<span class="icon">&#xe60f;</span> ${mdText(basic.phone)}`);
    if (basic.email) contact.push(`<span class="icon">&#xe7ca;</span> ${mdText(basic.email)}`);
    if (basic.location) contact.push(mdText(basic.location));
  }
  const webLinks = [];
  if (resume.showGithub !== false && /^https?:\/\//i.test(basic.github || '')) {
    try {
      const github = new URL(basic.github);
      webLinks.push(`<span class="icon">&#xe600;</span> [${mdText(github.href)}](${github.href.replace(/[()\s]/g, (c) => encodeURIComponent(c))})`);
    } catch { /* Leave malformed profile URLs out of exported resumes. */ }
  }
  const website = basic.website?.trim();
  if (resume.showContact && /^https?:\/\//i.test(website)) {
    webLinks.push(`<span class="cv-website-label">主页</span> [${mdText(website.replace(/^(https?:\/\/[^/?#]+)\/$/, '$1'))}](${website.replace(/[()\s]/g, (c) => encodeURIComponent(c))})`);
  }
  if (webLinks.length) contact.push(webLinks.join(' '));
  if (contact.length) parts.push(contact.map((line) => `> ${line}`).join('\n'));
  const aiProfile = renderAIProfileHTML(basic, resume);
  if (aiProfile) parts.push(aiProfile);
  const avatar = safeURL(resume.avatarOverride?.image) || safeURL(basic.avatar);
  if (resume.showAvatar && avatar) parts.push(`<img class="avatar" alt="avatar" src="${escapeHTML(avatar)}">`);
  if (resume.showSummary && basic.summary.trim()) parts.push(`<section class="cv-section cv-intro" data-section="summary">\n\n${basic.summary.trim()}\n\n</section>`);
  for (const sectionId of resume.sectionOrder) {
    const section = SECTIONS.find((s) => s.id === sectionId);
    if (!section) continue;
    const entries = orderedEntries(library, resume, sectionId).filter((entry) => resume.selected[sectionId].includes(entry.id));
    if (!entries.length) continue;
    const body = [`## ${section.icon} ${section.title}`];
    for (const entry of entries) {
      const entryStart = body.length;
      if (sectionId === 'research') {
        body.push(renderResearchCitationHTML(entry));
      } else if (sectionId === 'education') {
        body.push(renderEducationHTML(entry));
      } else if (sectionId === 'awards') {
        body.push(renderAwardHTML(entry));
      } else {
        const time = entry.date || [entry.start, entry.end].filter(Boolean).join(' - ');
        body.push(`<div class="entry-title"><h3>${escapeHTML(section.titleOf(entry))}</h3>${time ? `<p>${escapeHTML(time)}</p>` : ''}</div>`);
        const details = [entry.venue, entry.authors, entry.issuer, entry.organization].filter(Boolean);
        if (details.length) body.push(details.map(mdText).join(' · '));
      }
      if (safeURL(entry.url)) body.push(`[查看链接](${entry.url.replace(/[()\s]/g, (c) => encodeURIComponent(c))})`);
      const description = resume.overrides[entry.id] ?? entry.description;
      if (description?.trim()) body.push(description.trim());
      body[entryStart] = body[entryStart].replace(/^<(div|p)\b/, `<$1 data-entry-id="${escapeHTML(entry.id)}"`);
    }
    parts.push(body.join('\n\n'));
  }
  return `${parts.join('\n\n')}\n`;
}

export function saveRevision(resume) {
  if (resume.markdown && resume.history.at(-1)?.markdown !== resume.markdown) {
    resume.history.push({ markdown: resume.markdown, at: Date.now() });
    resume.history = resume.history.slice(-8);
  }
}

export function validateBackup(input) {
  if (!input || input.version !== 1 || !input.library?.basic || !input.library.entries || typeof input.library.entries !== 'object' || !Array.isArray(input.resumes) || !input.resumes.length || input.resumes.length > 100) throw new Error('备份格式不正确，或简历数量超过限制。');
  const text = (v, max = 50000) => typeof v === 'string' ? v.slice(0, max) : '';
  const id = (v) => /^[a-zA-Z0-9_-]{1,100}$/.test(v || '') && !['__proto__', 'constructor', 'prototype'].includes(v) ? v : makeId();
  const library = emptyLibrary();
  for (const key of Object.keys(library.basic).filter((key) => key !== 'avatarCrop')) library.basic[key] = text(input.library.basic[key], key.startsWith('avatar') ? 5 * 1024 * 1024 : 50000);
  library.basic.avatar = safeURL(library.basic.avatar);
  library.basic.avatarSource = safeURL(library.basic.avatarSource);
  const crop = input.library.basic.avatarCrop;
  if (crop && ['x', 'y', 'zoom'].every((key) => Number.isFinite(crop[key]))) library.basic.avatarCrop = { x: Math.max(0, Math.min(1, crop.x)), y: Math.max(0, Math.min(1, crop.y)), zoom: Math.max(1, Math.min(3, crop.zoom)) };
  library.revision = Number.isSafeInteger(input.library.revision) ? input.library.revision : 0;
  const seenIds = new Set();
  for (const section of SECTIONS) {
    const entries = input.library.entries[section.id] === undefined ? [] : input.library.entries[section.id];
    if (!Array.isArray(entries) || entries.length > 200) throw new Error('资料库条目格式不正确。');
    library.entries[section.id] = entries.map((entry) => {
      const entryId = id(entry?.id);
      if (seenIds.has(entryId) || !entry || typeof entry !== 'object') throw new Error('资料库条目重复或无效。');
      seenIds.add(entryId);
      return { id: entryId, ...Object.fromEntries([...section.fields, ['description']].map(([key]) => [key, key === 'venueBold' ? entry[key] === true || entry[key] === 'true' || entry[key] === 'on' : key === 'status' && section.id === 'research' ? normalizeResearchStatus(text(entry[key])) : key === 'logo' ? safeURL(text(entry[key], 5 * 1024 * 1024)) : text(entry[key])])) };
    });
  }
  const resumeIds = new Set();
  const resumes = input.resumes.map((raw) => {
    if (!raw || typeof raw !== 'object') throw new Error('简历格式不正确。');
    const resume = createResume(library, text(raw.name, 100) || '我的简历');
    resume.id = id(raw.id);
    if (resumeIds.has(resume.id)) throw new Error('简历编号重复。');
    resumeIds.add(resume.id);
    resume.targetJob = text(raw.targetJob, 12000);
    resume.templateId = /^[a-z][a-z0-9-]{0,60}$/.test(raw.templateId || '') ? raw.templateId : 'serif';
    resume.markdown = text(raw.markdown, 12 * 1024 * 1024);
    if (raw.avatarOverride && safeURL(raw.avatarOverride.image) && safeURL(raw.avatarOverride.source)) {
      const crop = raw.avatarOverride.crop;
      resume.avatarOverride = { image: safeURL(text(raw.avatarOverride.image, 5 * 1024 * 1024)), source: safeURL(text(raw.avatarOverride.source, 5 * 1024 * 1024)), crop: crop && ['x', 'y', 'zoom'].every((key) => Number.isFinite(crop[key])) ? { x: Math.max(0, Math.min(1, crop.x)), y: Math.max(0, Math.min(1, crop.y)), zoom: Math.max(1, Math.min(3, crop.zoom)) } : null };
    }
    resume.manualDirty = Boolean(raw.manualDirty);
    resume.updatedAt = Number.isFinite(raw.updatedAt) && raw.updatedAt > 0 ? raw.updatedAt : Date.now();
    resume.needsCompose = Boolean(raw.needsCompose);
    resume.sourceRevision = Number.isSafeInteger(raw.sourceRevision) ? raw.sourceRevision : library.revision;
    for (const property of ['showAvatar', 'showContact', 'showSummary', 'showGithub', 'showAIProfile']) resume[property] = raw[property] !== false;
    for (const section of SECTIONS) {
      const valid = new Set(library.entries[section.id].map((e) => e.id));
      resume.selected[section.id] = [...new Set((Array.isArray(raw.selected?.[section.id]) ? raw.selected[section.id] : []).filter((entryId) => valid.has(entryId)))];
      const entryOrder = Array.isArray(raw.entryOrder?.[section.id]) ? raw.entryOrder[section.id] : legacyEntryOrder(resume.markdown, section, library.entries[section.id], resume.selected[section.id]);
      resume.entryOrder[section.id] = [...new Set([...entryOrder.filter((entryId) => valid.has(entryId)), ...library.entries[section.id].map((entry) => entry.id)])];
    }
    const order = Array.isArray(raw.sectionOrder) ? raw.sectionOrder.filter((s) => SECTIONS.some((section) => section.id === s)) : [];
    resume.sectionOrder = [...new Set([...order, ...SECTIONS.map((s) => s.id)])];
    resume.overrides = Object.fromEntries(Object.entries(raw.overrides || {}).filter(([key]) => seenIds.has(key)).map(([key, value]) => [key, text(value)]));
    resume.layout = normalizeLayout(raw.layout);
    resume.history = (Array.isArray(raw.history) ? raw.history : []).slice(-8).map((item) => ({ markdown: text(item?.markdown, 12 * 1024 * 1024), at: Number(item?.at) || Date.now() }));
    return resume;
  });
  return { version: 1, library, resumes, activeResumeId: resumeIds.has(input.activeResumeId) ? input.activeResumeId : resumes[0].id };
}
