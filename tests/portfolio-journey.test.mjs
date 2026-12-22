import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderQuoteMeasurement } from '../scripts/quote-measurement.mjs';
import { SLIDE_IDS } from '../src/js/shared/routes.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const index = await read('index.html');
const cv = await read('cv.html');

test('six chapters, hero graph and share button are connected to the public deck', () => {
  const groups = [...index.matchAll(/<section class="slide[^"]*" id="([^"]+)"[^>]+data-group="([^"]+)"/g)];
  assert.deepEqual(groups.map(m => m[1]), SLIDE_IDS);
  assert.equal(new Set(groups.map(m => m[2])).size, 6);
  const orbit = index.match(/<nav class="project-orbit"[\s\S]+?<\/nav>/)?.[0];
  assert.ok(orbit);
  const links = [...orbit.matchAll(/href="#([^"]+)" data-slide-target/g)].map(m => m[1]);
  assert.deepEqual(links.sort(), ['sav', 'sbqa', 'sdr', 'spg', 'spgt', 'sref', 'sxc']);
  assert.match(orbit, /data-orbit="barcode" href="#sbqa" data-slide-target>[\s\S]*?<span>BarcodeQA<\/span>/);
  assert.match(orbit, /stroke="#f4d77a" d="M500 696Q590 608 500 400"/);
  assert.match(index, /id="share-link" aria-label="현재 섹션 링크 복사"/);
  assert.doesNotMatch(index, /three\.min\.js|gsap\.min\.js/);
});

test('each accessible demo choice names one pinned sample, independent of field timing', async () => {
  const demo = index.match(/<div class="quote-samples"[\s\S]*?<\/div>/)?.[0];
  assert.ok(demo);
  const samples = [...demo.matchAll(/<input type="radio"[^>]*id="([^"]+)" aria-describedby="([^"]+)"[^>]*>/g)];
  assert.equal(samples.length, 3);
  assert.equal(samples.filter(([tag]) => tag.includes('checked')).length, 1);
  for (const [, id, target] of samples) {
    assert.ok(demo.includes('<label for="' + id + '">'));
    const output = demo.split('<p id="' + target + '">')[1]?.split('</p>')[0];
    assert.match(output, /kVA .*만~.*만 원.*표준 \d주 · 긴급 \d주/);
  }
  assert.match(index, /dh-instantquote\/blob\/[a-f0-9]{40}\/src\/lib\/data\/rfqPresets\.ts#L\d+-L\d+/);
  const measurement = renderQuoteMeasurement(JSON.parse(await read('assets/quote-measurement.json')));
  for (const html of [cv, index]) {
    assert.ok(html.includes('href="https://technoetic.github.io/dh-instantquote/"'));
    const line = html.match(/<p class="snapshot quote-measurement">(.*?)<\/p>/)?.[1];
    assert.equal(line, measurement || undefined);
  }
});
