import { FONT_SECTIONS, SECTION_ALIASES, normalizeLayout } from './layout.js';
import { degreeRank, normalizeResearchStatus, renderAwardHTML } from './domain.js';
import { schoolLogo } from './school-logos.js';
import { BRAND_ICONS } from './brand-icons.js';

// Decorate sanitized content so older drafts receive the same layout as new ones.
export function arrangeResume(container, layout) {
  const doc = container.ownerDocument;
  container.querySelectorAll('a').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (link.textContent.trim() === '个人网站' && /^https?:\/\//i.test(href)) link.textContent = href.replace(/^(https?:\/\/[^/?#]+)\/$/, '$1');
  });
  for (const brand of Object.keys(BRAND_ICONS)) {
    container.querySelectorAll(`.cv-${brand}-badge .cv-ai-label`).forEach((label) => {
      if (label.querySelector(`img.cv-${brand}-icon`)) return;
      label.querySelector('.cv-brand-icon')?.remove();
      const icon = doc.createElement('img');
      icon.className = `cv-brand-icon cv-${brand}-icon`;
      icon.src = BRAND_ICONS[brand]; icon.alt = ''; icon.setAttribute('aria-hidden', 'true');
      label.prepend(icon);
    });
  }
  const headings = [...container.querySelectorAll(':scope > h2')];
  for (const heading of headings) {
    const section = doc.createElement('section');
    section.className = 'cv-section';
    const label = heading.textContent.replace(/[\uE000-\uF8FF]/g, '').trim();
    const found = FONT_SECTIONS.find(([id]) => SECTION_ALIASES[id].test(label));
    if (found) section.dataset.section = found[0];
    heading.before(section);
    let node = heading;
    while (node && node.nodeName !== 'HR' && (node === heading || node.nodeName !== 'H2')) {
      const next = node.nextSibling;
      section.append(node);
      node = next;
    }
  }
  container.querySelectorAll('[data-section="awards"] > h2').forEach((heading) => {
    heading.textContent = heading.textContent.replace('荣誉奖项', '荣誉奖项与证书').replace('与证书与证书', '与证书');
  });
  container.querySelectorAll('.award-badge-entry').forEach((row) => {
    if (!row.querySelector('.honor-seal')) return;
    const holder = doc.createElement('div');
    holder.innerHTML = renderAwardHTML({ title: row.querySelector('.honor-title')?.textContent || '', date: row.querySelector('.honor-date')?.textContent || '', awardStyle: 'badge' });
    row.replaceWith(holder.firstElementChild);
  });
  container.querySelectorAll('[data-section="summary"]').forEach((section) => {
    section.classList.add('cv-intro');
    section.querySelector(':scope > h2')?.remove();
  });
  container.querySelectorAll('[data-section="research"] .research-annotations').forEach((span) => {
    const text = span.textContent.trim();
    if (!/^\(.*\)$/.test(text)) return;
    const tags = text.slice(1, -1).split(' · ');
    const remaining = tags.filter((tag) => normalizeResearchStatus(tag) !== 'Published');
    if (remaining.length === tags.length) return;
    if (remaining.length) span.textContent = `(${remaining.join(' · ')})`; else span.remove();
  });
  container.querySelectorAll('[data-section="education"]').forEach((section) => {
    const blocks = [...section.querySelectorAll(':scope > .entry-title')].map((row) => {
      const title = row.querySelector('h3');
      if (!title) return { row, nodes: [], rank: 0 };
      if (!title.querySelector('.education-degree')) {
        const parts = title.textContent.split(/\s*·\s*/).filter(Boolean);
        const index = parts.findIndex((part) => degreeRank(part));
        if (index >= 0) {
          const degree = parts.splice(index, 1)[0];
          row.dataset.degree = degree;
          row.classList.add('education-entry');
          if (index === 2 && parts.length === 3) [parts[1], parts[2]] = [parts[2], parts[1]];
          const name = parts.find((part) => /大学|university/i.test(part));
          title.replaceChildren();
          const label = doc.createElement('span'); label.className = 'education-degree'; label.textContent = degree; title.append(label);
          const source = schoolLogo(name);
          if (source) { const logo = doc.createElement('img'); logo.className = 'school-logo'; logo.alt = `${name}校标`; logo.src = source; title.append(logo); }
          const text = doc.createElement('span'); text.className = 'education-school'; text.textContent = parts.join(' · '); title.append(text);
        }
      }
      const nodes = [row];
      let next = row.nextSibling;
      while (next && !(next.nodeType === 1 && next.classList.contains('entry-title'))) { nodes.push(next); next = next.nextSibling; }
      return { row, nodes, rank: degreeRank(row.dataset.degree) };
    });
    blocks.sort((a, b) => b.rank - a.rank).forEach((block) => block.nodes.forEach((node) => section.append(node)));
  });
  if (layout.compactHeader) {
    const name = container.querySelector(':scope > h1');
    if (name) {
      const header = doc.createElement('header');
      header.className = 'cv-header';
      const info = doc.createElement('div');
      info.className = 'cv-header-info';
      name.before(header);
      header.append(info);
      let node = name;
      while (node && !['SECTION', 'H2', 'HR'].includes(node.nodeName)) {
        const next = node.nextSibling;
        info.append(node);
        node = next;
      }
      const avatar = info.querySelector('img.avatar, img[alt="avatar"]');
      if (avatar) {
        const parent = avatar.parentElement;
        header.append(avatar);
        if (parent !== info && !parent.textContent.trim() && !parent.children.length) parent.remove();
      }
      info.querySelectorAll('blockquote p').forEach((paragraph) => {
        const nodes = [...paragraph.childNodes];
        paragraph.replaceChildren();
        let item = doc.createElement('span');
        item.className = 'cv-contact-item';
        paragraph.append(item);
        for (const child of nodes) {
          if (child.nodeName === 'BR') {
            item = doc.createElement('span');
            item.className = 'cv-contact-item';
            paragraph.append(item);
          } else item.append(child);
        }
      });
    }
  }
  if (layout.compactProjects) {
    container.querySelectorAll('[data-section="projects"] > p').forEach((paragraph) => {
      if (!/^(个人职责|本人负责内容|项目职责|项目业绩|项目内容)[：:]?$/.test(paragraph.textContent.trim())) return;
      const list = paragraph.nextElementSibling;
      if (!list || !['UL', 'OL'].includes(list.nodeName)) return;
      const row = doc.createElement('div');
      row.className = 'project-detail-row';
      const label = doc.createElement('strong');
      label.className = 'project-detail-label';
      label.textContent = paragraph.textContent.trim().replace(/[：:]$/, '') + '：';
      paragraph.replaceWith(row);
      row.append(label, list);
    });
  }
}

export function presentationCSS(raw) {
  const layout = normalizeLayout(raw);
  const sectionCSS = FONT_SECTIONS.map(([id]) => {
    const sizes = layout.sectionSizes[id];
    return `[data-section="${id}"] { ${sizes.body ? `--text-size: ${sizes.body}pt; --h3-size: ${sizes.body}pt;` : ''} ${sizes.heading ? `--h2-size: ${sizes.heading}pt;` : ''} ${sizes.entry ? `--h3-size: ${sizes.entry}pt;` : ''} }`;
  }).join('\n');
  return `
    body h1 { font-size: ${layout.nameSize}pt; }
    body blockquote, body blockquote * { font-size: ${layout.contactSize}pt; }
    .cv-header { display: flex; align-items: center; gap: 7mm; margin: 0 0 4mm; min-height: 22mm; break-inside: avoid; }
    .cv-header-info { flex: 1; min-width: 0; }
    body .cv-header h1 { text-align: left; margin: 0 0 1.2mm; padding: 0; line-height: 1.2; }
    body .cv-header blockquote { margin: 0; padding: 0; }
    body .cv-header blockquote p { display: flex; flex-wrap: wrap; column-gap: 4mm; row-gap: .6mm; text-align: left; line-height: 1.5; }
    .cv-contact-item { display: inline-flex; align-items: baseline; gap: 1.2mm; max-width: 100%; }
    .cv-contact-item a { overflow-wrap: anywhere; }
    .cv-website-label { color: #66758a; white-space: nowrap; }
    blockquote a + .cv-website-label { margin-inline-start: 2.4mm; padding-inline-start: 3mm; border-inline-start: 1px solid #dbe1e9 !important; }
    .cv-ai-profile { display: flex; flex-wrap: wrap; gap: 1.5mm 2mm; margin: 2mm 0 0; }
    .cv-ai-badge { display: inline-flex; align-items: stretch; flex-wrap: wrap; overflow: hidden; border-radius: .8mm; font-family: var(--text-font); font-size: ${layout.contactSize}pt; line-height: 1.4; }
    .cv-ai-label { display: inline-flex; align-items: center; gap: 1mm; background: #edf2f8; color: #546982; padding: .7mm 1.7mm; font-weight: bold; }
    .cv-ai-value { background: #f5f7fb; color: #385f99; padding: .7mm 1.7mm; }
    .cv-codex-badge .cv-ai-value { color: #2f7459; background: #eff6f2; }
    .cv-claude-badge .cv-ai-label { color: #945c42; background: #f5ece6; }
    .cv-claude-badge .cv-ai-value { color: #945c42; background: #faf5f1; }
    body img.cv-brand-icon { display: inline-block; position: static; float: none; width: 3.2mm; height: 3.2mm; flex: 0 0 3.2mm; object-fit: contain; margin: 0; padding: 0; border: 0; border-radius: 0; box-shadow: none; filter: none; }
    body .cv-header > img { position: static; float: none; width: 22mm; height: 22mm; flex: 0 0 22mm; object-fit: cover; border-radius: 50%; border: .3mm solid #dae3ea; box-shadow: none; margin: 0 !important; }
    @media screen { img.avatar, img[alt="avatar"] { cursor: pointer; } img.avatar:focus-visible, img[alt="avatar"]:focus-visible { outline: .6mm solid #8caad4; outline-offset: .5mm; } }
    .cv-section { display: flow-root; }
    .cv-section > p, .cv-section > ul, .cv-section > ol, .cv-section li, .project-detail-row { text-align: justify; text-align-last: start; }
    .cv-intro { margin: 0 0 3mm; }
    .cv-intro > h2 { border: 0; padding: 0; font-size: ${layout.sectionSizes.summary.heading || layout.fontSize}pt; margin-top: 0 !important; margin-bottom: 1mm !important; line-height: 1.5; }
    .cv-intro > p { line-height: var(--line-height); }
    .education-entry h3 { display: flex; align-items: center; gap: 2mm; flex: 1; min-width: 0; }
    .education-degree { color: var(--color-accent); white-space: nowrap; min-width: 9mm; }
    .school-logo { width: 5mm; height: 5mm; object-fit: contain; flex: 0 0 5mm; }
    .education-school { min-width: 0; }
    .award-entry h3 { display: flex; align-items: baseline; flex-wrap: wrap; gap: 1mm 3mm; flex: 1; }
    .award-issuer { font-family: var(--text-font); font-weight: normal; font-size: var(--text-size); color: var(--text-normal); }
    .award-issuer::before { content: "· "; color: var(--color-accent); }
    .certificate-entry { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2mm; margin: 1mm 3mm 1mm 0; break-inside: avoid; }
    .credential-badge { display: inline-flex; align-items: stretch; border-radius: .7mm; overflow: hidden; white-space: nowrap; color: white; font-family: var(--text-font); font-size: var(--text-size); line-height: 1.5; vertical-align: middle; }
    .credential-label { background: #555e68; padding: .6mm 2mm; color: white; }
    .credential-value { background: #087fc0; padding: .6mm 2mm; color: white; }
    .credential-green .credential-value { background: #238b57; }
    .certificate-issuer, .certificate-date { font-family: var(--text-font); font-size: var(--text-size); color: var(--text-normal); }
    .honor-badge .honor-title { color: #f0d393; }
    .honor-badge .honor-date { color: #70551e; background: #eef0f3; }
    @media print { .credential-badge, .cv-ai-badge { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
    .project-detail-row { margin: .8mm 0; font-family: "LapisCV Icon", var(--text-font); font-size: var(--text-size); line-height: var(--line-height); }
    .project-detail-row > ul, .project-detail-row > ol { display: inline; list-style: none; padding: 0; margin: 0; }
    .project-detail-row > ul > li, .project-detail-row > ol > li { display: inline; padding: 0; }
    .project-detail-row li:not(:last-child)::after { content: " / "; color: var(--color-accent); }
    .project-detail-row li > p { display: inline; }
    .project-detail-label { margin-right: .8mm; }
    ${sectionCSS}
  `;
}
