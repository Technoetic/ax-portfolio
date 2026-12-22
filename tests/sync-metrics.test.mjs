import { renderProjectIntros } from '../scripts/project-intro.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { refresh, renderMetrics, summarizeAtlas } from '../scripts/sync-metrics.mjs';

const metrics = JSON.parse(await readFile(new URL('../assets/metrics.json', import.meta.url), 'utf8'));
const atlas = metrics.referenceAtlas;
const [av, sx, pg, router, trace] = atlas.plugins;
const pin = '1'.repeat(40);

const fixtureExcerpts = {
  shacl: '| [W3C SHACL test suite](https://github.com/w3c/data-shapes) (`data-shapes-test-suite/tests/core`) |',
  epcis: '| [GS1 EPCIS 2.0.1](https://ref.gs1.org/standards/epcis/2.0.1/) | 7.4절의 다섯 사건 |',
};

function fixture() {
  const sources = [
    ['arxiv:2502.12110', 'paper', [[av, 'memory']]],
    ['github:w3c/data-shapes', 'project', [[sx, 'shacl']]],
    ['url:https://bizrouter.ai/docs/decisions', 'article', [[av, 'decisions'], [router, 'routing']]],
    ['url:https://www.unicode.org/reports/tr39', 'format',
      [[av, 'unicodeVault'], [sx, 'unicodeCrosscheck'], [pg, 'unicodeDefense'], [router, 'unicodeRouter']]],
    ['url:https://ref.gs1.org/standards/epcis/2.0.1', 'format', [[trace, 'epcis']]],
  ].map(([id, kind, owners]) => ({
    id, kind, uses: owners.map(([plugin, name]) => {
      const url = atlas.evidence[name];
      const [, file, line] = url.match(/\/blob\/[0-9a-f]{40}\/(.+)#L(\d+)$/);
      const row = { url, file, line: Number(line) };
      if (Object.hasOwn(fixtureExcerpts, name)) row.excerpt = fixtureExcerpts[name];
      return { plugin, evidence: [row] };
    }),
  }));
  return {
    schemaVersion: 1, updatedAt: '2026-12-11T16:00:00Z', snapshots: atlas.snapshots, sources,
    counts: { paper: 1, project: 1, article: 1, format: 2, total: 5, shared: 2, citations: 9 },
    countsByPlugin: {
      [av]: { total: 3, shared: 2, citations: 3 },
      [sx]: { total: 2, shared: 1, citations: 2 },
      [pg]: { total: 1, shared: 1, citations: 1 },
      [router]: { total: 2, shared: 2, citations: 2 },
      [trace]: { total: 1, shared: 0, citations: 1 },
    },
  };
}

test('Atlas aggregates distinct projects and every citation, with KST dates and exact pinned examples', () => {
  const data = fixture();
  const dr = data.sources[2].uses[1];
  dr.evidence.push({ file: 'README.md', line: 7 });
  data.counts.citations++;
  data.countsByPlugin[router].citations++;
  const summary = summarizeAtlas(data, pin, 'e'.repeat(64));
  assert.deepEqual(summary.evidence, atlas.evidence);
  assert.equal(summary.asOf, '2026-12-12');
  assert.equal(summary.sources, 5);
  assert.equal(summary.citations, 10);
  assert.equal(summary.shared, 2);
  assert.equal(summary.triShared, 0);
  assert.equal(summary.fourShared, 1);
  assert.equal(summary.fiveShared, 0);
  assert.deepEqual(summary.traceability, { sources: 1, citations: 1, shared: 0 });
  assert.deepEqual(summary.decisionRouter, { sources: 2, citations: 3, shared: 2 });
});

test('a source shared by all five projects is counted once, even with multiple citations', () => {
  const data = fixture();
  data.sources[3].uses.push({ plugin: trace, evidence: [{ line: 42 }, { line: 43 }] });
  data.counts.citations += 2;
  data.countsByPlugin[trace] = { total: 2, shared: 1, citations: 3 };
  const summary = summarizeAtlas(data, pin, 'e'.repeat(64));
  assert.deepEqual(summary.traceability, { sources: 2, shared: 1, citations: 3 });
  assert.equal(summary.fourShared, 0);
  assert.equal(summary.fiveShared, 1);
  assert.equal(summary.shared, 2);
  assert.equal(summary.citations, 11);
});

test('missing trace snapshot, stale plugin counts or an unknown owner stop synchronization', () => {
  const check = data => summarizeAtlas(data, pin, 'e'.repeat(64));
  const data = structuredClone(fixture());
  delete data.snapshots[trace];
  assert.throws(() => check(data), /project list changed/);
  const stale = fixture();
  stale.countsByPlugin[trace].shared++;
  assert.throws(() => check(stale), /project count mismatch/);
  const unknown = fixture();
  unknown.sources[4].uses[0].plugin = 'not-a-plugin';
  assert.throws(() => check(unknown), /Unknown Atlas project/);
});

test('EPCIS & CBV accepts the original Atlas link only at the pinned file, line and commit', () => {
  const data = fixture();
  const source = data.sources.find(s => s.id === 'url:https://ref.gs1.org/standards/epcis/2.0.1');
  const citation = source.uses[0].evidence[0];
  const canonical = citation.url;
  assert.ok(canonical.startsWith('https://github.com/Technoetic/EPCIS-CBV/blob/'));
  const previous = canonical.replace('/EPCIS-CBV/', '/epcis/');
  citation.url = previous;
  const check = () => summarizeAtlas(data, pin, 'e'.repeat(64));
  assert.equal(check().evidence.epcis, canonical);
  for (const other of [
    previous.replace('/epcis/', '/elsewhere/'),
    previous.replace(atlas.snapshots.epcis.commit, '0'.repeat(40)),
    previous.replace(citation.file, 'README.md'),
    previous + '1',
  ]) {
    citation.url = other;
    assert.throws(check, /Broken Atlas pin/);
  }
});

test('counter drift, duplicate identities and repointed evidence stop an update', () => {
  const check = data => summarizeAtlas(data, pin, 'e'.repeat(64));
  const data = fixture();
  data.counts.shared++;
  assert.throws(() => check(data), /count mismatch/);
  data.counts.shared--;
  data.sources.push(data.sources[0]);
  assert.throws(() => check(data), /repeated/);
  data.sources.pop();
  const line = data.sources[0].uses[0].evidence[0];
  line.line++;
  assert.throws(() => check(data), /Broken Atlas pin/);
  line.historical = true;
  assert.throws(() => check(data), /Review changed/);
});

function fakeApi({ moveTag = false, partial = false, rollback = false } = {}) {
  return async path => {
    if (path.includes('reference-atlas/commits?')) return JSON.stringify([{ sha: pin }]);
    if (path.includes('reference-atlas/contents/')) return Buffer.from(JSON.stringify({
      ...fixture(), updatedAt: atlas.asOf + 'T00:00:00Z',
    }));
    if (path === 'users/Technoetic') return JSON.stringify({ public_repos: partial ? 200 : 101 });
    if (path.startsWith('users/Technoetic/repos?')) {
      const start = path.endsWith('page=1') ? 0 : 100;
      return JSON.stringify(Array.from({ length: start ? 1 : 100 }, (_, i) => ({
        id: start + i, owner: { login: 'Technoetic' }, private: false, has_pages: i === 0,
      })));
    }
    const repository = path.split('/')[2];
    assert.notEqual(repository, 'epcis', 'fetch the renamed GitHub repository directly');
    const project = repository === 'EPCIS-CBV' ? 'epcis' : repository === 'bqa' ? 'mes-barcode-bqa' : repository;
    const r = metrics.pluginReleases[project] ?? metrics.utilityReleases[project];
    const change = project === router && !moveTag;
    if (path.endsWith('releases/latest')) {
      const version = change ? (rollback ? 'v0.0.0' : 'v90.0.0') : 'v' + r.version;
      return JSON.stringify({ tag_name: version, published_at: r.publishedAt,
        draft: false, prerelease: false, html_url: 'https://github.com/Technoetic/' + repository + '/releases/tag/' + version });
    }
    if (path.includes('/commits/')) return JSON.stringify({ sha: project === router ? pin : r.commit });
    throw new Error('Unexpected API request');
  };
}

test('refresh pages repositories, preserves independently checked evidence and updates both templates', async () => {
  const before = structuredClone(metrics);
  const updated = await refresh(metrics, fakeApi(), '2099-01-01');
  assert.deepEqual(metrics, before);
  assert.equal(updated.publicRepos.value, 101);
  assert.equal(updated.githubPagesRepos.value, 2);
  assert.equal(updated.pluginReleases[router].version, '90.0.0');
  assert.deepEqual(updated.pluginReleases[router].verification, metrics.pluginReleases[router].verification);
  assert.deepEqual(updated.pluginReleases.epcis, metrics.pluginReleases.epcis);
  assert.ok(updated.pluginReleases.epcis.source.startsWith('https://github.com/Technoetic/EPCIS-CBV/releases/'));
  for (const page of ['index', 'cv']) {
    const template = await readFile(new URL('../src/templates/' + page + '.template.html', import.meta.url), 'utf8');
    const html = renderMetrics(renderProjectIntros(template), updated);
    assert.ok(!html.includes('{{'));
    assert.ok(html.includes('/decision-router/releases/tag/v90.0.0'));
    assert.ok(html.includes('v' + metrics.pluginReleases[router].verification.version));
    assert.ok(html.includes(page === 'index' ? '5개 출처 · 9건 인용' : '5 출처 · 9 인용'));
  }
});

test('tag rewrites, incomplete repository lists and unknown template keys fail closed', async () => {
  await assert.rejects(refresh(metrics, fakeApi({ moveTag: true }), '2099-01-01'), /Release tag moved/);
  await assert.rejects(refresh(metrics, fakeApi({ rollback: true }), '2099-01-01'), /rollback/);
  const repinned = { ...metrics, referenceAtlas: { ...atlas, commit: pin } };
  await assert.rejects(refresh(repinned, fakeApi(), '2099-01-01'), /Atlas content changed/);
  await assert.rejects(refresh(metrics, fakeApi({ partial: true }), '2099-01-01'), /Incomplete/);
  assert.throws(() => renderMetrics('{{atlas.missing}}', metrics), /Unknown metric/);
  assert.equal(renderMetrics('{{updatedAt}}', { ...metrics, updatedAt: '<&">' }), '&lt;&amp;&quot;&gt;');
});

test('example pin needle disambiguates same-file citations and fails closed on missing or duplicate excerpts', () => {
  const digest = '2'.repeat(64);
  // Multi-row same-file disambiguation selects only the single row matching the needle.
  const multi = fixture();
  const shaclRow = multi.sources[1].uses[0].evidence[0];
  multi.sources[1].uses[0].evidence.push({
    ...shaclRow,
    line: shaclRow.line + 1,
    url: shaclRow.url.replace(`#L${shaclRow.line}`, `#L${shaclRow.line + 1}`),
    excerpt: '| [W3C SHACL 1.2 test suite](https://github.com/w3c/data-shapes) |',
  });
  multi.counts.citations++;
  multi.countsByPlugin[sx].citations++;
  const summary = summarizeAtlas(multi, pin, digest);
  assert.equal(summary.evidence.shacl, shaclRow.url);

  // Missing, null, non-string, or non-matching excerpt must fail closed.
  for (const badExcerpt of [undefined, null, 123, '| [W3C SHACL 1.2 test suite] |']) {
    const broken = fixture();
    const row = broken.sources[1].uses[0].evidence[0];
    if (badExcerpt === undefined) delete row.excerpt;
    else row.excerpt = badExcerpt;
    assert.throws(() => summarizeAtlas(broken, pin, digest), /Review changed Atlas example: shacl/);
  }

  // Two rows matching the same needle must fail closed.
  const dup = fixture();
  const epcisRow = dup.sources[4].uses[0].evidence[0];
  dup.sources[4].uses[0].evidence.push({
    ...epcisRow,
    line: epcisRow.line + 1,
    url: epcisRow.url.replace(`#L${epcisRow.line}`, `#L${epcisRow.line + 1}`),
  });
  dup.counts.citations++;
  dup.countsByPlugin[trace].citations++;
  assert.throws(() => summarizeAtlas(dup, pin, digest), /Review changed Atlas example: epcis/);
});
