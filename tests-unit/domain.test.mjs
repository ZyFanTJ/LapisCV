import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyLibrary, createResume, renderResumeMarkdown, validateBackup, saveRevision, renderAuthorsHTML, formatTokenBillions, orderedEntries, reorderDraftSection } from '../web/domain.js';

test('legacy drafts preserve selected order; reordering legacy source blocks keeps manual text and rejects unfamiliar layouts', () => {
  const library = emptyLibrary();
  library.entries.projects = [{ id: 'a', name: '项目 A' }, { id: 'b', name: '项目 B' }, { id: 'c', name: '项目 C' }];
  const resume = createResume(library); delete resume.entryOrder; resume.selected.projects = ['c', 'a'];
  const model = validateBackup({ version: 1, library, resumes: [resume] });
  assert.deepEqual(model.resumes[0].entryOrder.projects, ['c', 'a', 'b']);
  model.resumes[0].selected.projects.push('b');
  assert.deepEqual(orderedEntries(model.library, model.resumes[0], 'projects').map((entry) => entry.id), ['c', 'a', 'b']);
  const source = '# 姓名\n\n## 项目经验\n\n<div class="entry-title"><h3>项目 A</h3></div>\n\n人工保留 A。\n\n<div class="entry-title"><h3>项目 B</h3></div>\n\n人工保留 B。\n\n## 科研成果\n\n其他部分原文。\n';
  const reordered = reorderDraftSection(source, 'projects', [library.entries.projects[1], library.entries.projects[0]]);
  assert.ok(reordered.indexOf('项目 B') < reordered.indexOf('项目 A'));
  assert.match(reordered, /人工保留 A/); assert.match(reordered, /人工保留 B/); assert.ok(reordered.endsWith('## 科研成果\n\n其他部分原文。\n'));
  assert.equal(reorderDraftSection('# 姓名\n\n## 项目经验\n\n自定义自由格式。', 'projects', library.entries.projects), null);
  resume.selected.projects = ['a', 'b']; resume.markdown = reordered;
  assert.deepEqual(validateBackup({ version: 1, library, resumes: [resume] }).resumes[0].entryOrder.projects, ['b', 'a', 'c']);
});

test('selection and per-resume adjustments preserve the original library', () => {
  const library = emptyLibrary();
  library.basic.name = '张三';
  library.entries.projects = [{ id: 'p1', name: '检索系统', description: '- 延迟从 200 ms 降至 100 ms' }, { id: 'p2', name: '未选项目', description: '- 原始描述' }];
  const first = createResume(library);
  first.selected.projects = ['p1'];
  first.overrides.p1 = '- 优化检索系统，延迟从 200 ms 降至 100 ms';
  const second = createResume(library);
  assert.match(renderResumeMarkdown(library, first), /优化检索系统/);
  assert.doesNotMatch(renderResumeMarkdown(library, first), /未选项目/);
  assert.equal(library.entries.projects[0].description, '- 延迟从 200 ms 降至 100 ms');
  assert.doesNotMatch(renderResumeMarkdown(library, second), /优化检索系统/);
});

test('structured fields are escaped and unsafe avatar or website URLs are omitted', () => {
  const library = emptyLibrary();
  library.basic.name = '# <script>alert(1)</script>';
  library.basic.avatar = 'javascript:alert(1)';
  library.basic.website = 'javascript:alert(2)';
  library.entries.education = [{ id: 'e1', school: '<img onerror=alert(1)>', description: '事实描述' }];
  const resume = createResume(library);
  const markdown = renderResumeMarkdown(library, resume);
  assert.doesNotMatch(markdown, /javascript:/);
  assert.match(markdown, /&lt;img onerror=alert\(1\)&gt;/);
});

test('backups retain independent drafts while removing invalid references', () => {
  const library = emptyLibrary();
  library.entries.research = [{ id: 'r1', title: '论文 A', venue: '期刊', description: '通讯作者' }];
  const resume = createResume(library);
  resume.selected.research.push('missing');
  resume.overrides.r1 = '科研版描述';
  resume.overrides.missing = '无效';
  resume.markdown = '# 人工调整的标题';
  resume.manualDirty = true;
  const model = validateBackup({ version: 1, library, resumes: [resume], activeResumeId: resume.id });
  assert.equal(model.resumes[0].markdown, resume.markdown);
  assert.deepEqual(model.resumes[0].selected.research, ['r1']);
  assert.equal(model.resumes[0].overrides.r1, '科研版描述');
  assert.equal(model.resumes[0].overrides.missing, undefined);
  assert.throws(() => validateBackup({ version: 1, library, resumes: [] }));
});

test('revision history is bounded and avoids duplicate snapshots', () => {
  const resume = createResume(emptyLibrary());
  for (let i = 0; i < 12; i++) { resume.markdown = `# 稿件 ${i}`; saveRevision(resume); saveRevision(resume); }
  assert.equal(resume.history.length, 8);
  assert.equal(resume.history[0].markdown, '# 稿件 4');
});

test('education and credentials preserve facts while generating degree-first rows, inline issuers and offline badges', () => {
  const library = emptyLibrary();
  library.entries.education = [{ id: 'b', school: '同济大学', degree: '本科', major: '软件工程' }, { id: 'd', school: '同济大学', degree: '博士', major: '软件工程' }, { id: 'm', school: '同济大学', degree: '硕士', major: '软件工程' }];
  library.entries.awards = [{ id: 'a', title: '优秀毕业生', issuer: '同济大学' }, { id: 'c', title: '大学英语六级（CET-6）', kind: '证书', badge: 'CET-6', badgeDetail: '' }];
  const model = validateBackup({ version: 1, library, resumes: [createResume(library)] });
  const markdown = renderResumeMarkdown(model.library, model.resumes[0]);
  assert.ok(markdown.indexOf('data-degree="博士"') < markdown.indexOf('data-degree="硕士"'));
  assert.ok(markdown.indexOf('data-degree="硕士"') < markdown.indexOf('data-degree="本科"'));
  assert.match(markdown, /class="school-logo" src="data:image\/png;base64,/);
  assert.match(markdown, /优秀毕业生<\/span><span class="award-issuer">同济大学/);
  assert.match(markdown, /class="credential-label">CET-6/);
  assert.doesNotMatch(markdown, /通过|passing|shields\.io/);
  assert.deepEqual(library.entries.education.map((entry) => entry.id), ['b', 'd', 'm']);
});

test('research citations preserve author emphasis and place grades and status at the end', () => {
  const library = emptyLibrary();
  library.entries.research = [{ id: 'paper', title: '示例论文', kind: '论文', authors: 'Han B*, **Fan Z***, Liu Y, et al.', venue: '会议 2026', date: '2026', grade: 'CCF-A', contribution: 'Co-first author', status: 'Accept', identifier: '' }];
  const backup = validateBackup({ version: 1, library, resumes: [createResume(library)] });
  assert.equal(backup.library.entries.research[0].grade, 'CCF-A');
  assert.equal(backup.library.entries.research[0].status, 'Accept');
  const markdown = renderResumeMarkdown(backup.library, backup.resumes[0]);
  assert.match(markdown, /Han B\*, <strong>Fan Z<\/strong>\*, Liu Y/);
  assert.match(markdown, /示例论文\. <em>会议 2026<\/em>\. <span class="research-annotations">\(CCF-A · Co-first author · Accept\)<\/span>/);
  assert.doesNotMatch(markdown, /2026.*2026/);
  assert.equal(renderAuthorsHTML('**<img src=x onerror=alert(1)>**'), '<strong>&lt;img src=x onerror=alert(1)&gt;</strong>');
});

test('published progress stays in the library but is omitted in resumes and venue bolding is optional', () => {
  const library = emptyLibrary();
  library.entries.research = [{ id: 'p', title: '论文', venue: '<期刊>', authors: '**Fan Z.**', grade: 'IF=8.6', contribution: 'Co-first author', status: 'published', venueBold: true }];
  const model = validateBackup({ version: 1, library, resumes: [createResume(library)] });
  assert.equal(model.library.entries.research[0].status, 'Published');
  assert.equal(model.library.entries.research[0].venueBold, true);
  const markdown = renderResumeMarkdown(model.library, model.resumes[0]);
  assert.doesNotMatch(markdown, /Published|published/);
  assert.match(markdown, /<strong class="research-venue"><em>&lt;期刊&gt;<\/em><\/strong>/);
  assert.match(markdown, /\(IF=8.6 · Co-first author\)/);
  model.library.entries.research[0].venueBold = false;
  model.library.entries.research[0].status = 'Major Revision';
  const adjusted = renderResumeMarkdown(model.library, model.resumes[0]);
  assert.doesNotMatch(adjusted, /class="research-venue"/);
  assert.match(adjusted, /IF=8.6 · Co-first author · Major Revision/);
  model.library.entries.research[0].status = 'Oral';
  assert.match(renderResumeMarkdown(model.library, model.resumes[0]), /Oral/);
});

test('GitHub, token use and subscription have independent visibility and do not invent a usage period', () => {
  const library = emptyLibrary();
  Object.assign(library.basic, { github: 'https://github.com/ZyFanTJ', tokenUsage: '206.6 亿', codexPlan: 'Pro 20x', claudePlan: 'Pro · $20/月', summaryTitle: '研究方向', summary: '研究 Agentic AI。' });
  const resume = createResume(library);
  const model = validateBackup({ version: 1, library, resumes: [resume] });
  assert.equal(model.library.basic.tokenUsage, '206.6 亿');
  assert.equal(model.library.basic.codexPlan, 'Pro 20x');
  assert.equal(model.library.basic.claudePlan, 'Pro · $20/月');
  const markdown = renderResumeMarkdown(model.library, resume);
  assert.match(markdown, /\[https:\/\/github.com\/ZyFanTJ\]\(https:\/\/github.com\/ZyFanTJ\)/);
  assert.match(markdown, /累计 Token 消耗量/);
  assert.match(markdown, /20.66 B/);
  assert.match(markdown, /Codex/);
  assert.match(markdown, /cv-codex-icon/);
  assert.match(markdown, /Claude/);
  assert.match(markdown, /Pro · \$20\/月/);
  assert.match(markdown, /data-section="summary">\n\n研究 Agentic AI/);
  assert.doesNotMatch(markdown, /## 研究方向|近 30 天|2026\.01/);
  resume.showContact = false;
  assert.match(renderResumeMarkdown(library, resume), /github.com/);
  resume.showAIProfile = false; resume.showGithub = false; resume.showSummary = false;
  assert.doesNotMatch(renderResumeMarkdown(library, resume), /github.com|20.66|Pro 20x|Claude|研究方向/);
  const restored = validateBackup({ version: 1, library, resumes: [resume] });
  assert.equal(restored.resumes[0].showAIProfile, false);
  assert.equal(restored.resumes[0].showGithub, false);
  library.basic.github = 'javascript:alert(1)';
  resume.showGithub = true;
  assert.doesNotMatch(renderResumeMarkdown(library, resume), /javascript:/);
  library.basic.tokenUsage = '<script>1</script>';
  resume.showAIProfile = true;
  assert.match(renderResumeMarkdown(library, resume), /&lt;script&gt;/);
});

test('Chinese hundred-million units convert to billions without changing the reported amount', () => {
  assert.equal(formatTokenBillions('206.6 亿'), '20.66 B');
  assert.equal(formatTokenBillions('20.66 B'), '20.66 B');
  assert.equal(formatTokenBillions('20660 M'), '20.66 B');
  assert.equal(formatTokenBillions('20,660,000,000 Token'), '20.66 B');
  assert.equal(formatTokenBillions('20.66'), '20.66 B');
  assert.equal(formatTokenBillions(''), '');
});
