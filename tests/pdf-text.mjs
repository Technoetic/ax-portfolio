import { inflateSync } from 'node:zlib';

// Reads the words and letter sizes of a PDF printed by Chromium, whose fonts all carry a ToUnicode table.
// Enough to notice an outdated printout without adding a package. Not a general PDF reader.
function readObjects(bytes) {
  const raw = bytes.toString('latin1');
  const objects = new Map();
  for (const start of raw.matchAll(/(?:^|[\r\n])(\d+) 0 obj\b/g)) {
    const from = start.index + start[0].length;
    const streamAt = raw.indexOf('stream', from);
    const endAt = raw.indexOf('endobj', from);
    if (streamAt === -1 || streamAt > endAt) {
      objects.set(start[1], { head: raw.slice(from, endAt), body: '' });
      continue;
    }
    const head = raw.slice(from, streamAt);
    const dataAt = streamAt + 6 + (raw.startsWith('\r\n', streamAt + 6) ? 2 : 1);
    const data = bytes.subarray(dataAt, dataAt + Number(head.match(/\/Length (\d+)/)?.[1] ?? 0));
    objects.set(start[1], { head, body: /\/FlateDecode/.test(head) ? inflate(data) : data.toString('latin1') });
  }
  return objects;
}

function inflate(data) {
  try { return inflateSync(data).toString('latin1'); } catch { return ''; }
}

const fromHex = hex => String.fromCharCode(...hex.match(/.{4}/g).map(unit => parseInt(unit, 16)));

function readToUnicode(cmap) {
  const letters = new Map();
  for (const [, block] of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const [, glyph, text] of block.matchAll(/<([0-9A-F]{4})>\s*<([0-9A-F]+)>/gi)) letters.set(parseInt(glyph, 16), fromHex(text));
  }
  for (const [, block] of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const [, from, to, text] of block.matchAll(/<([0-9A-F]{4})>\s*<([0-9A-F]{4})>\s*<([0-9A-F]+)>/gi)) {
      const first = parseInt(from, 16);
      const start = fromHex(text);
      for (let glyph = first; glyph <= parseInt(to, 16); glyph += 1) {
        letters.set(glyph, start.slice(0, -1) + String.fromCharCode(start.charCodeAt(start.length - 1) + glyph - first));
      }
    }
  }
  return letters;
}

export function readPdf(bytes) {
  const objects = readObjects(bytes);
  const fonts = new Map();
  for (const { head } of objects.values()) {
    for (const [, name, id] of head.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
      const table = objects.get(id)?.head.match(/\/ToUnicode (\d+) 0 R/)?.[1];
      if (table) fonts.set(name, readToUnicode(objects.get(table).body));
    }
  }
  const pages = [...objects.values()].filter(({ head }) => /\/Type\s*\/Page\b/.test(head)).map(({ head }) => {
    const content = [...(head.match(/\/Contents (?:\[([^\]]*)\]|(\d+ 0 R))/)?.[0] ?? '').matchAll(/(\d+) 0 R/g)]
      .map(([, id]) => objects.get(id)?.body ?? '').join('\n');
    let letters = new Map();
    let text = '';
    for (const [, font, shown] of content.matchAll(/\/(F\d+) [\d.]+ Tf|(\[[^\]]*\] TJ|<[0-9A-F]+> Tj)/gi)) {
      if (font) letters = fonts.get(font) ?? new Map();
      else for (const [, run] of shown.matchAll(/<([0-9A-F]+)>/gi)) {
        text += run.match(/.{4}/g).map(glyph => letters.get(parseInt(glyph, 16)) ?? '').join('');
      }
    }
    return text;
  });
  return { pages, fonts: fonts.size };
}
