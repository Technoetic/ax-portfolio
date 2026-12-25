import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderProjectIntros, renderToolList } from '../scripts/project-intro.mjs';
import { APPENDIX_SLIDE_IDS, MAIN_SLIDE_IDS } from '../src/js/shared/routes.js';
import { projects, toolGroups } from '../src/templates/projects.mjs';

const ids = Object.keys(projects);
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const metrics = JSON.parse(await readFile(new URL('../assets/metrics.json', import.meta.url), 'utf8'));
const dotted = date => date.replaceAll('-', '.');

test('each measured tool and the atlas appear once in the project layout', () => {
  assert.deepEqual(ids.map(id => projects[id].repo).filter(Boolean).sort(), Object.keys(metrics.tools).sort());
  assert.deepEqual(ids.filter(id => !projects[id].repo), ['sref']);
  assert.equal(html.match(/class="project-layout"/g)?.length, ids.length);
  assert.doesNotMatch(html, /__PROJECT_|__TOOL|class="(?:bignum-row|sxc-question|ref-copy)\b/);
  assert.throws(() => renderProjectIntros('__PROJECT_missing__'), /Unknown or incomplete project/);
});

test('the tools outside the main flow are grouped in the list without gaps or repeats', () => {
  const listed = toolGroups.flatMap(({ ids: group }) => group);
  assert.deepEqual([...listed].sort(), [...APPENDIX_SLIDE_IDS].sort());
  assert.equal(new Set(listed).size, listed.length);
  assert.deepEqual(ids.filter(id => MAIN_SLIDE_IDS.includes(id)), ['spgt', 'sbqa', 'svb6']);
  const lines = listed.map(id => projects[id].does);
  assert.ok(lines.every(Boolean) && new Set(lines).size === lines.length, 'each tool has a line of its own');
  for (const line of lines) assert.ok(renderToolList('__TOOL_LIST__').includes(line));
  // The page counts every tool, so the list says which ones the reader has already seen.
  const list = html.split('id="stools"')[1].split('</section>')[0];
  assert.ok(list.includes('제조 현장용 ' + (ids.length - listed.length) + '개를 뺀 나머지 ' + listed.length + '개'));
});

test('removed action links stay out of the portfolio and CV', async () => {
  const cv = await readFile(new URL('../cv.html', import.meta.url), 'utf8');
  for (const page of [html, cv]) {
    for (const link of page.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
      const label = link[1].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
      assert.doesNotMatch(label, /검증 기록|오프라인 데모 HTML|Atlas 참고자료|Router 출처/);
    }
  }
});

for (const id of ids) {
  test('#' + id + ' says who it helps, shows dated evidence and has a working demo', () => {
    const slide = html.split('id="' + id + '"')[1].split('</section>')[0];
    const intro = slide.split('<figure')[0];
    const fields = [...intro.matchAll(/class="project-([\w-]+)"/g)].map(m => m[1]);
    const back = APPENDIX_SLIDE_IDS.includes(id) ? ['back'] : [];
    assert.deepEqual(fields, ['layout', 'copy', 'category', ...back, 'title', 'version', 'intro',
      'stats', 'features', 'proof', 'actions']);
    assert.equal(intro.match(/<h2>/g)?.length, 1);
    assert.equal(intro.match(/<li>/g)?.length, 3);
    assert.equal(intro.match(/<dt>/g)?.length, 3);
    assert.equal(intro.match(/<dd>/g)?.length, 3);
    // A bare number does not say what it counts. The name of a system is not a count.
    const facts = [...intro.split('class="project-stats"')[1].split('</ul>')[0].matchAll(/<li><strong>([\s\S]*?)<\/strong><span>([^<]+)<\/span>/g)];
    assert.equal(facts.length, 3);
    for (const [, value, label] of facts) {
      const shown = value.replace(/<span class="sr-only[\s\S]*?<\/span>/, '').replace(/<[^>]*>/g, '');
      if (!/Windows$/.test(label)) assert.doesNotMatch(shown, /^[\d,.·]+$/, label + ' needs a unit');
    }
    const lead = intro.split('class="project-intro">')[1].split('</p>')[0].replace(/<[^>]*>/g, '');
    if (APPENDIX_SLIDE_IDS.includes(id)) {
      assert.match(lead.split('. ')[0], /(?:를|을) 위한 [^.]*(?:도구|플러그인|훅|도우미|지도|스킬)/, 'the first sentence names the reader');
    } else {
      // A visitor meets these three without looking for a tool. They read first what it does, then who uses it.
      const [first, second] = lead.split('. ');
      assert.doesNotMatch(first, /위한|알기 어려운|찾아야 하는|옮겨야 하는/, 'the first sentence says what the tool does');
      assert.match(first + '. ' + second, /담당자가 [^.]*도구입니다/, 'the first two sentences name the reader');
      assert.match(lead, /20\d\d년 \d{1,2}월에 처음 공개했습니다/, 'the age of the tool is told');
    }
    const figure = slide.match(/<figure\b[^>]+>/)?.[0];
    const labelId = figure?.match(/aria-labelledby="([^"]+)"/)?.[1];
    if (labelId) assert.ok(slide.includes('id="' + labelId + '"'));
    else assert.match(figure, /aria-label="[^"]+"/);
    assert.match(slide, /data-av-host=|data-pg-mode=|type="radio"/);
    const targets = [...intro.split('class="project-actions"')[1].matchAll(/<a href="(https:[^"]+)" target="_blank" rel="noopener">/g)];
    assert.equal(targets.length, 1);
    const { repo } = projects[id];
    const proof = intro.split('class="project-proof">')[1].split('</p>')[0];
    if (repo) {
      const { repository, measured } = metrics.tools[repo];
      const url = 'https://github.com/Technoetic/' + repository;
      assert.ok(intro.includes('<a class="project-version" href="' + url + '/releases/latest" target="_blank" rel="noopener">최신 릴리스'));
      const record = 'https://github.com/Technoetic/ax-portfolio/blob/main/docs/test-counts.md#' + repository;
      assert.ok(proof.startsWith('<b><a href="' + record + '" target="_blank" rel="noopener">v' + measured.version
        + ' · ' + dotted(measured.date) + ' 측정<span class="sr-only"> (새 탭)</span></a></b>'));
      assert.equal(targets[0][1], url);
      assert.ok(intro.includes('>GitHub에서 보기<'));
    } else {
      const { asOf } = metrics.referenceAtlas;
      assert.ok(intro.includes('<time class="project-version" datetime="' + asOf + '">'));
      assert.ok(proof.startsWith('<b>' + dotted(asOf) + ' 집계</b>'));
      assert.equal(targets[0][1], 'https://technoetic.github.io/reference-atlas/');
      assert.ok(intro.includes('>출처 둘러보기<'));
    }
  });
}
