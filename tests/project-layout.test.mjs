import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderProjectIntros } from '../scripts/project-intro.mjs';
import { projects } from '../src/templates/projects.mjs';

const ids = ['sav', 'sdr', 'sxc', 'spg', 'spgt', 'sbqa', 'svb6', 'sref', 'smv', 'sbt', 'sw7', 'sctt', 'snaver'];
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const metrics = JSON.parse(await readFile(new URL('../assets/metrics.json', import.meta.url), 'utf8'));
const releases = { ...metrics.pluginReleases, ...metrics.utilityReleases };

test('each featured tool and the atlas appear once in the project layout', () => {
  assert.deepEqual(Object.keys(projects), ids);
  assert.deepEqual(Object.values(projects).map(p => p.repo).filter(Boolean).sort(),
    [...metrics.featuredTools.projects].sort());
  assert.equal(html.match(/class="project-layout"/g)?.length, ids.length);
  assert.doesNotMatch(html, /__PROJECT_|class="(?:bignum-row|sxc-question|ref-copy)\b/);
  assert.throws(() => renderProjectIntros('__PROJECT_missing__'), /incomplete project/);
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
  test('#' + id + ' has a comparable intro, evidence and working demo markup', () => {
    const slide = html.split('id="' + id + '"')[1].split('</section>')[0];
    const intro = slide.split('<figure')[0];
    const fields = [...intro.matchAll(/class="project-([\w-]+)"/g)].map(m => m[1]);
    assert.deepEqual(fields, ['layout', 'copy', 'category', 'title', 'version', 'intro',
      'stats', 'features', 'proof', 'actions']);
    assert.equal(intro.match(/<h2>/g)?.length, 1);
    assert.equal(intro.match(/<li>/g)?.length, 3);
    assert.equal(intro.match(/<dt>/g)?.length, 3);
    assert.equal(intro.match(/<dd>/g)?.length, 3);
    const figure = slide.match(/<figure\b[^>]+>/)?.[0];
    const labelId = figure?.match(/aria-labelledby="([^"]+)"/)?.[1];
    if (labelId) assert.ok(slide.includes('id="' + labelId + '"'));
    else assert.match(figure, /aria-label="[^"]+"/);
    assert.match(slide, /data-av-host=|data-pg-mode=|type="radio"/);
    const targets = [...intro.split('class="project-actions"')[1].matchAll(/<a href="(https:[^"]+)" target="_blank" rel="noopener">/g)];
    assert.equal(targets.length, 1);
    const { repo } = projects[id];
    if (repo) {
      const row = releases[repo];
      assert.ok(intro.includes('href="' + row.source + '"'));
      assert.ok(intro.includes('v' + row.verification.version + ' 검증'));
      const githubRepo = repo === 'epcis' ? 'EPCIS-CBV' : repo === 'mes-barcode-bqa' ? 'bqa' : repo;
      assert.equal(targets[0][1], 'https://github.com/Technoetic/' + githubRepo);
      assert.ok(intro.includes('>GitHub에서 보기<'));
    } else {
      assert.ok(intro.includes('datetime="' + metrics.referenceAtlas.asOf + '"'));
      assert.equal(targets[0][1], 'https://technoetic.github.io/reference-atlas/');
      assert.ok(intro.includes('>출처 둘러보기<'));
    }
  });
}
