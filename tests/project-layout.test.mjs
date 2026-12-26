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
  // The list slide names the self-authored original tools.
  const list = html.split('id="stools"')[1].split('</section>')[0];
  assert.ok(list.includes('직접 개발한 오리지널 도구 ' + listed.length + '종'));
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

test('project proof spacing is uniform and #sbqa pre-print feature fits on one line', async () => {
  const layoutCss = await readFile(new URL('../src/css/project-layout.css', import.meta.url), 'utf8');
  const proofBlocks = [...layoutCss.matchAll(/\.project-proof\s*\{([^}]*)\}/g)].map(m => m[1]);
  assert.ok(proofBlocks.length > 0, 'project-layout.css must define .project-proof');
  for (const block of proofBlocks) {
    assert.doesNotMatch(block, /margin-top\s*:\s*auto\b/, 'proof gap must not expand unevenly across slides');
  }
  const prePrint = projects.sbqa.features[0][1];
  assert.doesNotMatch(prePrint, /바코드 표준을 정하는 국제 단체/);
  assert.ok(prePrint.length <= 42, `expected concise single-line copy, got ${prePrint.length} chars`);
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
      assert.doesNotMatch(lead, /처음 공개했습니다|AI 개발 도구의? 플러그인|HTML 파일을 만들어|ZIP을 풀어/, 'main intros stay concise without delivery or publication-date tails');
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
