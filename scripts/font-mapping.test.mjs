import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fixFontMappings } from './prepare-web-fonts.mjs';

function table(font, tag) {
  for (let i = 0; i < font.readUInt16BE(4); i++) {
    const record = 12 + i * 16;
    if (font.toString('ascii', record, record + 4) === tag) {
      const offset = font.readUInt32BE(record + 8);
      return font.subarray(offset, offset + font.readUInt32BE(record + 12));
    }
  }
}

function unicodeMap(font) {
  const cmap = table(font, 'cmap');
  let offset;
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const subtable = cmap.readUInt32BE(8 + i * 8);
    if (cmap.readUInt16BE(subtable) === 12) offset = subtable;
  }
  const map = new Map();
  for (let i = 0; i < cmap.readUInt32BE(offset + 12); i++) {
    const record = offset + 16 + i * 12;
    const start = cmap.readUInt32BE(record);
    const end = cmap.readUInt32BE(record + 4);
    const glyph = cmap.readUInt32BE(record + 8);
    for (let code = start; code <= end; code++) map.set(code, glyph + code - start);
  }
  return map;
}

for (const name of ['SourceHanSansCN-Regular.ttf', 'SourceHanSansCN-Medium.ttf', 'SourceHanSansCN-Bold.ttf', 'SourceHanSerifCN-Bold.ttf']) {
  test(`${name}: preserves outlines, metrics, Unicode characters, and valid checksums`, () => {
    const source = readFileSync(new URL(`../fonts/${name}`, import.meta.url));
    const snapshot = Buffer.from(source);
    const fixed = fixFontMappings(source);
    const originalMap = unicodeMap(source);
    const fixedMap = unicodeMap(fixed);
    assert.deepEqual(source, snapshot);
    assert.equal(fixedMap.get(0x9875), originalMap.get(0x9875));
    assert.equal(fixedMap.get(0x4e00), originalMap.get(0x4e00));
    assert.equal(fixedMap.has(0x2eda), false);
    assert.equal(fixedMap.has(0x2f00), false);
    for (const [code, glyph] of originalMap) {
      if (code < 0x2e80 || code > 0x2fdf) assert.equal(fixedMap.get(code), glyph);
    }
    for (const tag of ['glyf', 'loca', 'hmtx', 'hhea', 'maxp', 'name']) assert.deepEqual(table(fixed, tag), table(source, tag));
    let checksum = 0;
    for (let offset = 0; offset < fixed.length; offset += 4) checksum = (checksum + fixed.readUInt32BE(offset)) >>> 0;
    assert.equal(checksum, 0xb1b0afba);
  });
}
