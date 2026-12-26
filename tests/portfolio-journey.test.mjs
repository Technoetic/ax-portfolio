import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderQuoteMeasurement } from '../scripts/quote-measurement.mjs';
import { APPENDIX_SLIDE_IDS, MAIN_SLIDE_IDS, SLIDE_IDS } from '../src/js/shared/routes.js';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const index = await read('index.html');
const cv = await read('cv.html');

const slideOf = id => index.match(new RegExp('<section class="slide[^"]*" id="' + id + '"[^>]*>([\\s\\S]*?)</section>'))?.[1];

test('five chapters and the appendix, hero graph and share button are connected to the public deck', () => {
  const groups = [...index.matchAll(/<section class="slide[^"]*" id="([^"]+)"[^>]+data-group="([^"]+)"/g)];
  assert.deepEqual(groups.map(m => m[1]), SLIDE_IDS);
  const chapters = new Map();
  for (const [, id, group] of groups) chapters.set(group, [...(chapters.get(group) ?? []), id]);
  assert.deepEqual([...chapters], [
    ['소개와 경력', ['s0', 's3', 'scv']],
    ['제조 도구', ['spgt', 'sbqa', 'svb6']],
    ['개발 도구', ['stools']],
    ['실습과 활동', ['sdhis', 'stut', 'sbcp', 's6', 's7']],
    ['연락', ['s8']],
    ['부록 · 도구 상세', [...APPENDIX_SLIDE_IDS]],
  ]);
  const orbit = index.match(/<nav class="project-orbit"[\s\S]+?<\/nav>/)?.[0];
  assert.ok(orbit);
  const links = [...orbit.matchAll(/href="#([^"]+)" data-slide-target/g)].map(m => m[1]);
  assert.deepEqual(links, ['sav', 'spgt', 'sbqa', 'svb6', 'stools', 's3'], 'the picture tells the same story as the sentence beside it');
  // Each name says the job first. The product name below it is the title of the slide.
  const jobs = [...orbit.matchAll(/<span><b>([^<]+)<\/b> <small>([^<]+)<\/small><\/span>/g)].map(match => match.slice(1));
  assert.equal(jobs.length, links.length);
  for (const [job] of jobs) assert.match(job, /[가-힣]/);
  for (const [place, id] of links.entries()) {
    if (['sav', 'spgt', 'sbqa', 'svb6'].includes(id)) assert.match(index, new RegExp('id="' + id + '"[^>]*data-title="' + jobs[place][1] + '"'), id);
  }
  assert.ok(jobs[4][0].endsWith(APPENDIX_SLIDE_IDS.length + '종'), 'the cover counts the tools of the list');
  assert.match(orbit, /<p class="orbit-core">/, 'the centre is a label, not a link');
  assert.doesNotMatch(index, /id="share-link"|id="share-status"|class="cover-map-note\b/);
  assert.doesNotMatch(index, /three\.min\.js|gsap\.min\.js/);
});

test('the tool list opens every appendix slide, and each of them leads back to the list', () => {
  const list = slideOf('stools');
  const tools = [...list.matchAll(/<a href="#([^"]+)" data-slide-target><img class="tool-icon" [^>]+><b>([\s\S]*?)<\/b><span>([^<]+)<\/span><\/a>/g)];
  assert.deepEqual(tools.map(([, id]) => id).sort(), [...APPENDIX_SLIDE_IDS].sort());
  assert.equal(list.match(/<a /g).length, tools.length, 'the list has no other links');
  for (const [, id, name, purpose] of tools) {
    const title = index.match(new RegExp('id="' + id + '"[^>]*data-title="([^"]+)"'))?.[1];
    assert.equal(name.replace(/<wbr>/g, ''), title, 'the list and the slide use the same name');
    assert.match(purpose, /니다$/, 'the list says what each tool does');
    assert.ok(purpose.length <= 46, 'one line in the list: ' + purpose);
    const back = [...slideOf(id).matchAll(/<a\b[^>]*href="#stools"[^>]*>/g)].map(([tag]) => tag);
    assert.deepEqual(back, ['<a class="project-back" href="#stools" data-slide-target>']);
  }
  assert.doesNotMatch(MAIN_SLIDE_IDS.map(slideOf).join(''), /project-back/);
});

test('every link to a slide names a slide that exists and is handled inside the page', () => {
  const links = [...index.matchAll(/<a\b[^>]*href="#([^"]*)"[^>]*>/g)].filter(([, id]) => id !== 'deck');
  assert.ok(links.length > 20);
  for (const [tag, id] of links) {
    assert.ok(SLIDE_IDS.includes(id), tag);
    assert.match(tag, /\sdata-slide-target[\s>]/, tag);
  }
  for (const id of APPENDIX_SLIDE_IDS) assert.ok(links.some(([, target]) => target === id), id);
  const fromCv = [...cv.matchAll(/href="index\.html#([^"]+)"/g)].map(([, id]) => id);
  assert.ok(fromCv.length > 0);
  for (const id of fromCv) assert.ok(SLIDE_IDS.includes(id), 'the CV links to #' + id);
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
