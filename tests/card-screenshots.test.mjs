import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

// JPEG frame dimensions come from SOF, independent of EXIF and HTML attributes.
async function dimensions(src) {
  const bytes = await readFile(new URL(src, root));
  assert.equal(bytes.readUInt16BE(0), 0xffd8, src);
  for (let offset = 2; offset + 8 < bytes.length;) {
    const marker = bytes.readUInt16BE(offset);
    if (marker === 0xffc0 || marker === 0xffc2) {
      return [bytes.readUInt16BE(offset + 7), bytes.readUInt16BE(offset + 5)];
    }
    if (marker === 0xffda || marker === 0xffd9) break;
    const size = bytes.readUInt16BE(offset + 2);
    assert.ok(size >= 2, src);
    offset += 2 + size;
  }
  assert.fail('Missing JPEG frame: ' + src);
}

test('tutorial and team cards ship uncropped 16:10 previews and high-density screenshots', async () => {
  const html = await readFile(new URL('index.html', root), 'utf8');
  for (const [id, total] of [['stut', 5], ['sbcp', 3]]) {
    const part = html.split(`id="${id}"`)[1].split('</section>')[0];
    const images = [...part.matchAll(/<div class="thumb"><img ([^>]+)>/g)];
    assert.equal(images.length, total);
    const paths = new Set();
    for (const [, tag] of images) {
      const attr = Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => m.slice(1)));
      assert.equal(attr.loading, 'lazy');
      assert.match(attr.sizes, /^auto, /);
      const preview = attr.src.replace(/\.jpg$/, '-1280.jpg');
      assert.equal(attr.srcset, `${preview} 1280w, ${attr.src} 3840w`);
      assert.deepEqual([Number(attr.width), Number(attr.height)], [3840, 2400]);
      assert.deepEqual(await dimensions(attr.src), [3840, 2400]);
      assert.deepEqual(await dimensions(preview), [1280, 800]);
      paths.add(attr.src);
    }
    assert.equal(paths.size, total);
  }
});
