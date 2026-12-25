import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderProjectMaps } from '../scripts/project-maps.mjs';
import { maps } from '../src/templates/project-maps.mjs';

const htmlText = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const counts = { sdr: 4, sxc: 3, spg: 2, spgt: 3, sbqa: 3, svb6: 3, sref: 5, smv: 3, sbt: 3, sw7: 7, sctt: 3, snaver: 3 };

test('twelve overview maps complement the vault and use local, unique SVG paint servers', () => {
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
