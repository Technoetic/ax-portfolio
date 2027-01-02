import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { APP_ROOT, computeBuildArtifacts } from '../scripts/build.mjs';
import { metricContext, renderLanguageRows, renderMetrics, repositoryUrl } from '../scripts/render-metrics.mjs';

const tool = (repository, kind, measured) => ({ repository, repositoryId: 1, kind, hosts: [], measured: { version: '0.26.0', date: '2026-12-25', ...measured } });
const metrics = {
  updatedAt: '2026-12-21',
  publicRepos: { value: 1175, asOf: '2026-12-21' },
  githubPagesRepos: { value: 149, asOf: '2026-12-21' },
  blogPosts: { value: 348, asOf: '2026-11-23' },
  activityChart: { from: '2026-02-01', asOf: '2026-11-24' },
  tools: {
    'backtick-check-hook': tool('backtick-check-hook', 'plugin', { executions: 1460, source: 'https://github.com/a/b?x=1&y="2"' }),
    'mes-barcode-bqa': tool('bqa', 'plugin', { tests: 0, node: '22.16.0' }),
    helper: tool('helper-kit', 'utility', { rate: 0.5, passed: true, big: 1234567, unsafe: 2 ** 53 }),
  },
  referenceAtlas: { asOf: '2026-12-18', projects: ['a', 'b', 'c'], sources: 736, citations: 1431, sourceTypes: { paper: 282 }, evidence: { memory: 'https://github.com/a/b#L1' } },
};
const render = template => renderMetrics(template, metrics);

test('counts are printed with a thousands separator, and |raw keeps the digits for scripts', () => {
  assert.equal(render('{{measured.backtick-check-hook.executions}}건'), '1,460건');
  assert.equal(render('data-countup-target="{{measured.backtick-check-hook.executions|raw}}"'), 'data-countup-target="1460"');
  assert.equal(render('{{publicRepos.value}} {{publicRepos.value|raw}} {{atlas.citations}}'), '1,175 1175 1,431');
  assert.equal(render('{{measured.helper.big}}'), '1,234,567');
  assert.equal(render('{{measured.mes-barcode-bqa.tests}}'), '0');
  assert.equal(render('{{measured.mes-barcode-bqa.node}}'), '22.16.0');
});

test('every measurement is printed with its version and day, and dates use dots', () => {
  assert.equal(render('{{measured.mes-barcode-bqa.version}} · {{measured.mes-barcode-bqa.date}} 측정'), 'v0.26.0 · 2026.12.25 측정');
  assert.equal(render('{{atlas.date}} {{repoDate}} {{blogDate}} {{chartDate}} {{updatedDate}}'), '2026.12.18 2026.12.21 2026.11.23 2026.11.24 2026.12.21');
  // The datetime attribute keeps the form that machines read.
  assert.equal(render('<time datetime="{{atlas.asOf}}">'), '<time datetime="2026-12-18">');
});

test('counts of one day share its date, and counts of different days name both', () => {
  assert.equal(render('{{summaryDates}}'), 'GitHub 2026.12.21 · 블로그 2026.11.23 기준');
  assert.match(render('{{activityDates}}'), /저장소 수와 주 언어는 2026\.12\.21, 활동 기록은 2026\.11\.24 기준입니다\.$/);
  const [blogPosts, activityChart] = [metrics.blogPosts, metrics.activityChart].map(part => ({ ...part, asOf: '2026-12-21' }));
  const sameDay = template => renderMetrics(template, { ...metrics, blogPosts, activityChart });
  assert.equal(sameDay('{{summaryDates}}'), '2026.12.21 기준');
  assert.equal(sameDay('{{activityDates}}'), 'GitHub 공개 자료를 2026.12.21에 셌습니다.');
});

test('the six most used languages become rows, and each bar is measured against the first', () => {
  const rows = renderLanguageRows({ repositories: { C: 1, HTML: 57, 'C<3': 9, JavaScript: 91, Python: 15, CSS: 3, Shell: 4 } });
  assert.deepEqual(rows.map(row => row.replace(/<[^>]*>/g, ' ').trim().split(/\s+/)), [
    ['JavaScript', '91'], ['HTML', '57'], ['Python', '15'], ['C&lt;3', '9'], ['Shell', '4'], ['CSS', '3'],
  ]);
  assert.deepEqual(rows.slice(0, 3).map(row => /--bar-scale:([\d.]+)/.exec(row)[1]), ['1', '0.6264', '0.1648']);
});

test('addresses are built from the repository name, not from the tool key', () => {
  assert.equal(repositoryUrl({ repository: 'bqa' }), 'https://github.com/Technoetic/bqa');
  assert.equal(render('{{repo.mes-barcode-bqa}} {{latest.mes-barcode-bqa}}'),
    'https://github.com/Technoetic/bqa https://github.com/Technoetic/bqa/releases/latest');
  // The atlas is a website without releases, but the pages count it as one of the tools.
  assert.equal(render('{{tools.count}} {{tools.plugins}} {{atlas.projectCount}}'), '4 2 3');
});

test('an unknown key or a value that is not a count or text stops the build', () => {
  const unknown = [
    'missing', 'atlas.missing', 'measured.nobody.tests', 'measured.helper.tests', 'repo.bqa', '', ' updatedAt',
    'constructor', '__proto__', 'measured.constructor', 'atlas.sourceTypes.toString',
    'atlas', 'atlas.projects', 'measured.helper.rate', 'measured.helper.passed', 'measured.helper.unsafe',
  ];
  for (const key of unknown) assert.throws(() => render(`{{${key}}}`), { message: 'Unknown metric: ' + key });
  assert.throws(() => render('{{missing|raw}}'), /Unknown metric: missing/);
  assert.equal(render('no token {single} {{'), 'no token {single} {{');
});

test('values are escaped for text and attributes, and the record itself stays as it was', () => {
  assert.equal(renderMetrics('{{updatedAt}}', { ...metrics, updatedAt: '<&">' }), '&lt;&amp;&quot;&gt;');
  assert.equal(render('href="{{measured.backtick-check-hook.source}}"'), 'href="https://github.com/a/b?x=1&amp;y=&quot;2&quot;"');
  // A value is not read as a template or as a replacement pattern.
  assert.equal(renderMetrics('[{{updatedAt}}]', { ...metrics, updatedAt: '{{repoDate}} $& $1' }), '[{{repoDate}} $&amp; $1]');
  const before = structuredClone(metrics);
  metricContext(metrics);
  assert.deepEqual(metrics, before);
});

test('a refreshed record reaches both pages, and no token is left', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'axp-render-'));
  try {
    await cp(path.join(APP_ROOT, 'src'), path.join(root, 'src'), { recursive: true });
    await mkdir(path.join(root, 'assets'));
    // The offline snapshot also includes the public PDF, redirect, and icons.
    await cp(path.join(APP_ROOT, 'assets', 'pwa'), path.join(root, 'assets', 'pwa'), { recursive: true });
    for (const file of ['reference-atlas.html', 'jeon-munjun-portfolio.pdf']) {
      await cp(path.join(APP_ROOT, file), path.join(root, file));
    }
    await cp(path.join(APP_ROOT, 'assets', 'quote-measurement.json'), path.join(root, 'assets', 'quote-measurement.json'));
    const record = JSON.parse(await readFile(path.join(APP_ROOT, 'assets', 'metrics.json'), 'utf8'));
    record.publicRepos = { ...record.publicRepos, value: 98765, asOf: '2027-01-02' };
    record.referenceAtlas = { ...record.referenceAtlas, sources: 54321, citations: 65432 };
    const router = record.tools['decision-router'];
    router.repository = 'renamed-router';
    router.measured = { ...router.measured, version: '90.0.0', tests: 43210 };
    record.tools.epcis.measured = { ...record.tools.epcis.measured, version: '91.0.0', tests: 43211 };
    await writeFile(path.join(root, 'assets', 'metrics.json'), JSON.stringify(record));
    const [refreshed, published] = await Promise.all([computeBuildArtifacts({ rootDir: root }), computeBuildArtifacts({ rootDir: APP_ROOT })]);
    const onBoth = ['98,765', '2027.01.02', 'v91.0.0', '43,211', '/renamed-router"'];
    // The CV lists the developer tools by name only, so their numbers stand on the slides.
    const onSlides = ['54,321', '65,432', '43,210', 'v90.0.0', '/renamed-router/releases/latest'];
    for (const [page, html, shown] of [['index.html', refreshed.indexHtml, [...onBoth, ...onSlides]], ['cv.html', refreshed.cvHtml, onBoth]]) {
      assert.ok(!html.includes('{{'), page);
      for (const text of shown) assert.ok(html.includes(text), `${page} does not show ${text}`);
      assert.ok(!html.includes('/decision-router/releases/latest'), page);
    }
    assert.notEqual(refreshed.buildId, published.buildId);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
