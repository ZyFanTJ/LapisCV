import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// OpenType cmap format 12 and SFNT checksums:
// https://learn.microsoft.com/en-us/typography/opentype/spec/cmap
// https://learn.microsoft.com/en-us/typography/opentype/spec/head
// The bundled fonts map some CJK radicals and ordinary characters to the same
// glyph. Chromium can select the radical for PDF ToUnicode. Remove only those
// duplicate radical aliases in web copies, preserving glyphs and all other tables.
const fontNames = ['SourceHanSansCN-Regular.ttf', 'SourceHanSansCN-Medium.ttf', 'SourceHanSansCN-Bold.ttf', 'SourceHanSerifCN-Bold.ttf'];
const root = fileURLToPath(new URL('../', import.meta.url));
const paddedLength = (length) => Math.ceil(length / 4) * 4;

function checksum(buffer) {
  let sum = 0;
  for (let offset = 0; offset < buffer.length; offset += 4) {
    let word = 0;
    for (let byte = 0; byte < 4; byte++) word = ((word << 8) | (buffer[offset + byte] || 0)) >>> 0;
    sum = (sum + word) >>> 0;
  }
  return sum;
}

export function fixFontMappings(input) {
  const tables = [];
  for (let i = 0; i < input.readUInt16BE(4); i++) {
    const record = 12 + i * 16;
    const tag = input.toString('ascii', record, record + 4);
    if (tag === 'DSIG') continue;
    const offset = input.readUInt32BE(record + 8);
    const length = input.readUInt32BE(record + 12);
    tables.push({ tag, data: Buffer.from(input.subarray(offset, offset + length)) });
  }
  const cmap = tables.find((table) => table.tag === 'cmap');
  const original = cmap.data;
  let sourceOffset;
  let variationTable;
  for (let i = 0; i < original.readUInt16BE(2); i++) {
    const record = 4 + i * 8;
    const offset = original.readUInt32BE(record + 4);
    const format = original.readUInt16BE(offset);
    if (format === 12) sourceOffset = offset;
    if (format === 14) variationTable = original.subarray(offset, offset + original.readUInt32BE(offset + 2));
  }
  if (sourceOffset === undefined) throw new Error('Expected a full Unicode cmap in the bundled CJK font.');
  const mappings = new Map();
  for (let i = 0; i < original.readUInt32BE(sourceOffset + 12); i++) {
    const record = sourceOffset + 16 + i * 12;
    const start = original.readUInt32BE(record);
    const end = original.readUInt32BE(record + 4);
    const glyph = original.readUInt32BE(record + 8);
    for (let code = start; code <= end; code++) mappings.set(code, glyph + code - start);
  }
  const ideographGlyphs = new Set(Array.from(mappings).filter(([code]) =>
    (code >= 0x3400 && code <= 0x9fff) || (code >= 0x20000 && code <= 0x323af)
  ).map(([, glyph]) => glyph));
  for (const [code, glyph] of mappings) {
    if (code >= 0x2e80 && code <= 0x2fdf && ideographGlyphs.has(glyph)) mappings.delete(code);
  }
  const groups = [];
  for (const [code, glyph] of mappings) {
    const last = groups.at(-1);
    if (last && code === last.end + 1 && glyph === last.glyph + code - last.start) last.end = code;
    else groups.push({ start: code, end: code, glyph });
  }
  const format12 = Buffer.alloc(16 + groups.length * 12);
  format12.writeUInt16BE(12, 0);
  format12.writeUInt32BE(format12.length, 4);
  format12.writeUInt32BE(groups.length, 12);
  groups.forEach((group, i) => {
    const offset = 16 + i * 12;
    format12.writeUInt32BE(group.start, offset);
    format12.writeUInt32BE(group.end, offset + 4);
    format12.writeUInt32BE(group.glyph, offset + 8);
  });
  const count = variationTable ? 3 : 2;
  const headerSize = 4 + count * 8;
  const newCmap = Buffer.alloc(headerSize + format12.length + (variationTable?.length || 0));
  newCmap.writeUInt16BE(count, 2);
  // Unicode full repertoire, optional variation sequences, Windows UCS-4.
  const records = variationTable ? [[0, 4, headerSize], [0, 5, headerSize + format12.length], [3, 10, headerSize]] : [[0, 4, headerSize], [3, 10, headerSize]];
  records.forEach(([platform, encoding, offset], i) => {
    newCmap.writeUInt16BE(platform, 4 + i * 8);
    newCmap.writeUInt16BE(encoding, 6 + i * 8);
    newCmap.writeUInt32BE(offset, 8 + i * 8);
  });
  format12.copy(newCmap, headerSize);
  variationTable?.copy(newCmap, headerSize + format12.length);
  cmap.data = newCmap;
  const head = tables.find((table) => table.tag === 'head');
  head.data.writeUInt32BE(0, 8);
  const directoryLength = 12 + tables.length * 16;
  const output = Buffer.alloc(directoryLength + tables.reduce((sum, table) => sum + paddedLength(table.data.length), 0));
  input.copy(output, 0, 0, 4);
  output.writeUInt16BE(tables.length, 4);
  const power = 2 ** Math.floor(Math.log2(tables.length));
  output.writeUInt16BE(power * 16, 6);
  output.writeUInt16BE(Math.log2(power), 8);
  output.writeUInt16BE(tables.length * 16 - power * 16, 10);
  let offset = directoryLength;
  let headOffset;
  tables.forEach((table, i) => {
    const record = 12 + i * 16;
    output.write(table.tag, record, 4, 'ascii');
    output.writeUInt32BE(checksum(table.data), record + 4);
    output.writeUInt32BE(offset, record + 8);
    output.writeUInt32BE(table.data.length, record + 12);
    table.data.copy(output, offset);
    if (table.tag === 'head') headOffset = offset;
    offset += paddedLength(table.data.length);
  });
  output.writeUInt32BE((0xb1b0afba - checksum(output)) >>> 0, headOffset + 8);
  return output;
}

export function prepareWebFonts() {
  const directory = new URL('../.web-fonts/', import.meta.url);
  mkdirSync(directory, { recursive: true });
  for (const name of fontNames) {
    const original = readFileSync(`${root}fonts/${name}`);
    const hash = createHash('sha256').update(original).update('cmap-fix-v1').digest('hex');
    const output = new URL(name, directory);
    const stamp = new URL(`${name}.hash`, directory);
    if (existsSync(output) && existsSync(stamp) && readFileSync(stamp, 'utf8') === hash) continue;
    writeFileSync(output, fixFontMappings(original));
    writeFileSync(stamp, hash);
  }
}
