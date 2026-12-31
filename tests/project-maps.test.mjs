import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { atlasPicture } from '../scripts/project-map-art.mjs';
import { atlasProjects, renderProjectMaps } from '../scripts/project-maps.mjs';
import { maps } from '../src/templates/project-maps.mjs';

const htmlText = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const counts = { sdr: 4, sxc: 3, spg: 2, spgt: 3, sbqa: 3, svb6: 3, scli: 3, sref: 5, smv: 3, sbt: 3, sw7: 7, sctt: 3, snaver: 3 };

test('Semantic Checker keeps the sxc slide, tool links and CV on the same repository', async () => {
  const cv = await readFile(new URL('../cv.html', import.meta.url), 'utf8');
  const slide = html.split('id="sxc"')[1].split('</section>')[0];
  assert.match(slide, /data-title="Semantic Checker"/);
  assert.ok(slide.includes('<h2>Semantic Checker</h2>'));
  assert.ok(slide.includes('docs/test-counts.md#semantic-checker'));
  for (const text of [html, cv]) {
    assert.match(text, /Semantic Checker/);
    assert.match(text, /href="https:\/\/github\.com\/Technoetic\/semantic-checker"/);
    assert.doesNotMatch(text, /Semantic Crosscheck|github\.com\/Technoetic\/semantic-crosscheck/i);
  }
});

test('CLI Kit distinguishes a verified zero from missing data without calling a live service', () => {
  const slide = html.split('id="scli"')[1].split('</section>')[0];
  assert.match(slide, /data-title="CLI Kit"/);
  assert.ok(slide.includes('<h2>CLI Kit</h2>'));
  const demos = [1, 2, 3].map(i => slide.split(`id="scli-detail-${i}"`)[1].split('</div>')[0]);
  assert.match(demos[0], /기록 1건[\s\S]+이십 개입니다/);
  assert.match(demos[1], /기록 1건[\s\S]+영 개입니다/);
  assert.match(demos[2], /기록 0건[\s\S]+수량을 말하지/);
  assert.doesNotMatch(demos[2], /영 개입니다|0개입니다/);
  assert.match(slide, /href="https:\/\/github\.com\/Technoetic\/cli-kit"/);
  assert.match(slide, /가상 재고/);
  assert.doesNotMatch(slide, /<(?:script|form|audio|iframe)\b|\/api\/|1초 이내/);
});

test('thirteen overview maps complement the vault and use local, unique SVG paint servers', () => {
  assert.deepEqual(Object.keys(maps), Object.keys(counts));
  assert.doesNotMatch(html, /__MAP_|__ART__|url\(#flow-/);
  assert.throws(() => renderProjectMaps('__MAP_missing__'), /Invalid project map/);
  assert.equal(html.match(/class="av-map project-map"/g)?.length, Object.keys(counts).length);
  assert.equal(html.match(/class="map-option"/g)?.length, Object.values(counts).reduce((sum, n) => sum + n, 0));
  const ids = [...html.matchAll(/\bid="([\w-]+-flow-[\w-]+)"/g)].map(m => m[1]);
  assert.ok(ids.length > 0);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, ref] of html.matchAll(/url\(#([\w-]+-flow-[\w-]+)\)/g)) assert.ok(ids.includes(ref), ref);
});

for (const [id, count] of Object.entries(counts)) {
  test('#' + id + ' shares one picker between the illustrated flows and the full examples', () => {
    const section = html.split('id="' + id + '"')[1].split('</section>')[0];
    const figure = section.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/)?.[0];
    assert.ok(figure && !figure.split('>')[0].includes('<div'));
    const [overview, detail] = figure.split('<details class="map-detail">');
    assert.match(detail, /^\s*<summary><span>상세 예시[^<]*<\/span><span>상세 예시 닫기<\/span><\/summary>/);
    assert.match(detail, id === 'spg' ? /data-pg-form/ : /class="demo-readout"/);
    assert.doesNotMatch(detail, /type="radio"|data-pg-mode=/);
    const { choices } = maps[id];
    assert.equal(choices.length, count);
    assert.equal(overview.match(/class="map-option"/g)?.length, count);
    assert.equal(overview.match(/class="map-shape"/g)?.length, count);
    assert.equal(overview.match(/<li><b>/g)?.length, count * 3);
    assert.equal(overview.match(/data-av-status/g)?.length, count);
    for (const [index, choice] of choices.entries()) {
      const value = index + 1;
      assert.ok(overview.includes('</svg>' + htmlText(choice.label) + '<'));
      assert.ok(overview.includes('data-wire="' + value + '"'));
      const parts = overview.split('data-view="' + value + '"');
      assert.equal(parts.length, 5, 'wire, illustration, caption, and steps');
      assert.ok(parts[1].includes('class="map-beam"'));
      assert.ok(parts[2].includes('class="map-shape"'));
      assert.ok(parts[3].includes('<strong>' + htmlText(choice.title) + '</strong>'));
      assert.ok(parts[4].includes(htmlText(choice.result)));
      assert.ok(parts[4].includes('<ol class="av-cycle" role="list" aria-label="' + htmlText(choice.label) + ' 순서">'), 'each list has a name of its own');
      if (id !== 'spg') assert.ok(detail.includes('data-view="' + value + '"'));
    }
  });
}

test('Naver disclosure keeps its picker, book and title outside the switching text', () => {
  const section = html.split('id="snaver"')[1].split('</section>')[0];
  const [header, panel] = section.split('<div class="map-examples">');
  assert.equal(header.match(/class="av-core-art"/g)?.length, 1);
  assert.match(header, /av-vault-copy map-stack/);
  assert.doesNotMatch(section, /data-inline-example|nb-book|class="demo-art"/);
  assert.doesNotMatch(panel, /<svg\b|<fieldset\b/);
  assert.match(panel, /<ol class="av-cycle"[\s\S]*<details class="map-detail">/);
  assert.match(panel, /<dt>제목<\/dt>[\s\S]*<dt>첫 문장<\/dt>/);
  assert.match(panel, /<dt>수정 전<\/dt>[\s\S]*<dt>수정 후<\/dt>/);
  assert.match(panel, /오류 2건[\s\S]*유효 관측[\s\S]*2\/8 = 25%[\s\S]*AI 답변 표시[\s\S]*2\/5 = 40%/);
});

const labelsOf = svg => [...svg.matchAll(/class="atlas-pill"[^>]*data-plugin="([^"]+)" transform="translate\(0 ([\d.-]+)\)"[\s\S]*?<text[^>]*>([^<]*)<\/text>/g)]
  .map(([, id, y, name]) => ({ id, y: Number(y), name }));

test('the Reference Atlas map names every project of the record', async () => {
  const metrics = JSON.parse(await readFile(new URL('../assets/metrics.json', import.meta.url), 'utf8'));
  const section = html.split('id="sref"')[1].split('</section>')[0];
  const labels = labelsOf(section);
  assert.deepEqual(labels.map(({ id }) => id), metrics.referenceAtlas.projects);
  const names = {
    'agentic-vault': 'Agentic Vault', 'semantic-crosscheck': 'Semantic Checker', 'node-pg-defense': 'Node PG Defense',
    'decision-router': 'Decision Router', epcis: 'EPCIS &amp; CBV', bqa: 'BarcodeQA', 'agent-cli-kit': 'CLI Kit',
  };
  for (const { id, name } of labels) assert.equal(name, names[id] ?? id);
  // A project that the pages do not know yet keeps the name of the catalogue.
  assert.deepEqual(atlasProjects({ ...metrics, referenceAtlas: { projects: ['bqa', 'new-kit'] } }),
    [{ id: 'bqa', name: 'BarcodeQA' }, { id: 'new-kit', name: 'new-kit' }]);
});

test('the labels of the Reference Atlas map stay apart and inside the picture for any number of projects', () => {
  const known = ['agentic-vault', 'semantic-crosscheck', 'node-pg-defense', 'decision-router', 'epcis', 'bqa'];
  for (let number = 1; number <= 14; number++) {
    const projects = Array.from({ length: number }, (_, i) => ({ id: known[i] ?? 'kit-' + i, name: 'Kit ' + i }));
    const svg = atlasPicture(projects);
    const labels = labelsOf(svg);
    assert.equal(labels.length, number);
    const [, top, height] = /viewBox="0 ([\d.-]+) 468 ([\d.]+)"/.exec(svg).map(Number);
    assert.ok(labels[0].y - 16 >= top && labels.at(-1).y + 16 <= top + height, String(number));
    for (let i = 1; i < number; i++) assert.ok(labels[i].y - labels[i - 1].y >= 32, String(number));
    // Every reference of the picture has its target, also when an example names a project that is gone.
    for (const [, target] of svg.matchAll(/<use[^>]*href="#([^"]+)"/g)) assert.ok(svg.includes(`id="${target}"`), target);
    assert.doesNotMatch(svg, /undefined|NaN/);
  }
});
