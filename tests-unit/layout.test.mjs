import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLayout } from '../web/layout.js';
import { emptyLibrary, createResume, validateBackup } from '../web/domain.js';
import { presentationCSS } from '../web/presentation.js';

test('section typography and crop settings survive backup validation without sharing drafts', () => {
  const library = emptyLibrary();
  library.basic.avatarCrop = { x: .8, y: .4, zoom: 2 };
  const one = createResume(library); const two = createResume(library);
  one.avatarOverride = { image: 'data:image/jpeg;base64,YQ==', source: 'data:image/png;base64,Yg==', crop: { x: .7, y: .3, zoom: 1.8 } };
  one.layout.sectionSizes.research.body = '8'; one.layout.nameSize = '22'; one.layout.compactProjects = false;
  const restored = validateBackup({ version: 1, library, resumes: [one, two] });
  assert.equal(restored.resumes[0].layout.sectionSizes.research.body, '8');
  assert.equal(restored.resumes[1].layout.sectionSizes.research.body, '');
  assert.equal(restored.resumes[0].layout.compactProjects, false);
  assert.deepEqual(restored.library.basic.avatarCrop, library.basic.avatarCrop);
  assert.deepEqual(restored.resumes[0].avatarOverride, one.avatarOverride);
  assert.equal(restored.resumes[1].avatarOverride, null);
});
test('invalid font values cannot inject preview CSS and old layouts keep their defaults', () => {
  const raw = { nameSize: '1; color:red;', sectionSizes: { research: { body: '8; display:none', heading: '14' } } };
  assert.equal(normalizeLayout(raw).nameSize, '25');
  assert.equal(normalizeLayout(raw).sectionSizes.research.body, '');
  assert.doesNotMatch(presentationCSS(raw), /display:none|color:red/);
  assert.equal(normalizeLayout({ fontSize: '11' }).compactHeader, true);
});
