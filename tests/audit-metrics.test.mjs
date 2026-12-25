import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { cell, handover, issueBody, main as reportMain, syncIssue, TITLE } from '../scripts/audit-issue.mjs';
import { audit, compareVersions, countAtlas, createClient, githubCli, main, plain } from '../scripts/audit-metrics.mjs';

const API = 'https://api.github.com';
const HOME = 'https://github.com/Technoetic';
const START = Date.parse('2026-12-25T22:17:00Z'); // 07:17 on the 26th in Seoul
const sha = letter => letter.repeat(40);
const digest = text => createHash('sha256').update(text).digest('hex');

// { source: [kind, { project: citations }] } in the format of the public catalogue.
const catalogOf = (entries, stated) => ({
  schemaVersion: 1, updatedAt: '2026-12-20T16:00:00Z',
  sources: Object.entries(entries).map(([id, [kind, uses]]) => ({
    id, kind, uses: Object.entries(uses).map(([plugin, count]) => ({ plugin, evidence: Array(count).fill({ file: 'docs/references.md', line: 1 }) })),
  })),
  ...stated,
});
const ENTRIES = {
  one: ['paper', { alpha: 2 }],
  two: ['project', { alpha: 1, beta: 1 }],
  three: ['article', { alpha: 1, beta: 1, gamma: 1 }],
  four: ['format', { beta: 1 }],
};
const STATED = {
  counts: { paper: 1, project: 1, article: 1, format: 1, 'research-name': 0, total: 4, shared: 2, citations: 8 },
  countsByPlugin: {
    alpha: { total: 3, shared: 2, citations: 4 }, beta: { total: 3, shared: 2, citations: 3 }, gamma: { total: 1, shared: 1, citations: 1 },
  },
};

const listed = (id, has_pages, language) => ({ id, private: false, has_pages, language });

// A record and a public world that agree with each other. A test changes one side.
function scene() {
  const catalog = JSON.stringify(catalogOf(ENTRIES, STATED));
  const tool = (id, repository, letter, extra) => ({
    repository, repositoryId: id, kind: 'plugin', hosts: ['Claude Code'],
    measured: { version: '1.4.0', date: '2026-12-20', commit: sha(letter), source: `${HOME}/${repository}/actions/runs/${id}`, tests: 1460, ...extra },
  });
  const metrics = {
    schema: 2, updatedAt: '2026-12-21',
    publicRepos: { value: 3, asOf: '2026-12-21', source: `${API}/users/Technoetic` },
    githubPagesRepos: { value: 2, asOf: '2026-12-21', source: `${API}/users/Technoetic/repos` },
    languages: { repositories: { JavaScript: 2, Python: 1 }, asOf: '2026-12-21', source: `${API}/users/Technoetic/repos` },
    blogPosts: { value: 348, asOf: '2026-11-23', source: 'https://blog.naver.com/example' },
    tools: {
      alpha: tool(11, 'alpha-kit', 'a', { controls: 24, guide: `${HOME}/alpha-kit/blob/${sha('a')}/docs/guide.md` }),
      beta: tool(12, 'beta-kit', 'b'),
      gamma: tool(13, 'gamma-kit', 'c'),
    },
    referenceAtlas: {
      asOf: '2026-12-21', commit: sha('d'), sha256: digest(catalog), source: 'https://technoetic.github.io/reference-atlas/data/catalog.json',
      sources: 4, citations: 8, projects: ['alpha', 'beta', 'gamma'], sourceTypes: { paper: 1, project: 1, article: 1, format: 1 },
      shared: 2, sharedByThree: 1,
      evidence: { memory: `${HOME}/alpha-kit/blob/${sha('a')}/docs/links.md#L68`, unicode: `${HOME}/beta-kit/blob/${sha('b')}/docs/references.md#L3` },
    },
  };

  const routes = new Map();
  const calls = [];
  const set = (url, answer) => routes.set(url.startsWith('/') ? API + url : url, answer);
  const publish = ({ repositoryId, repository, measured }) => {
    const base = `/repos/Technoetic/${repository}`;
    set(`/repositories/${repositoryId}`, { json: { id: repositoryId, full_name: `Technoetic/${repository}`, private: false, archived: false } });
    set(`${base}/releases/latest`, { json: { tag_name: 'v' + measured.version } });
    for (const ref of ['v' + measured.version, measured.commit]) set(`${base}/commits/${ref}`, { text: measured.commit });
  };
  const setCatalog = (text, commit = metrics.referenceAtlas.commit) => {
    set('/repos/technoetic/reference-atlas/commits?path=data%2Fcatalog.json&per_page=1', { json: [{ sha: commit }] });
    set(`/repos/technoetic/reference-atlas/contents/data/catalog.json?ref=${commit}`, { text });
  };
  Object.values(metrics.tools).forEach(publish);
  setCatalog(catalog);
  const links = [metrics.referenceAtlas.source, ...Object.values(metrics.referenceAtlas.evidence),
    ...Object.values(metrics.tools).flatMap(({ measured }) => [measured.source, measured.guide].filter(Boolean))];
  for (const link of links) set(link.split('#')[0], 200);
  set('/users/Technoetic', { json: { public_repos: 3 } });
  set('/users/Technoetic/repos?type=owner&per_page=100', {
    json: [listed(1, true, 'Python'), listed(2, false, 'JavaScript')], headers: { link: `<${API}/user/7/repos?page=2>; rel="next", <${API}/user/7/repos?page=2>; rel="last"` },
  });
  set('/user/7/repos?page=2', { json: [listed(3, true, 'JavaScript')], headers: { link: `<${API}/user/7/repos?page=1>; rel="prev"` } });

  const seen = new Map();
  const fetch = async (url, init) => {
    calls.push({ url, method: init.method, redirect: init.redirect, authorization: init.headers.authorization });
    const nth = (seen.get(url) ?? 0) + 1;
    seen.set(url, nth);
    let answer = routes.get(url);
    if (typeof answer === 'function') answer = await answer(nth, init);
    if (answer === undefined) throw new Error('Unexpected request: ' + url);
    if (answer instanceof Error) throw answer;
    const { status = 200, headers, json, text = JSON.stringify(json) } = typeof answer === 'number' ? { status: answer, text: '' } : answer;
    return new Response(init.method === 'HEAD' ? null : text, { status, headers });
  };
  const clock = { time: START, waits: [] };
  const now = () => clock.time;
  const sleep = async ms => {
    clock.waits.push(ms);
    clock.time += ms;
  };
  return { metrics, set, setCatalog, calls, clock, fetch, now, sleep };
}

async function compare(world, options) {
  const client = createClient({ ...world, ...options });
  const result = await audit(world.metrics, client, world.now);
  const row = id => result.report.results.find(each => each.id === id);
  const notSame = () => result.report.results.filter(each => each.status !== 'same').map(each => `${each.id} ${each.status}`).sort();
  return { ...result, row, notSame };
}

// Runs the command on a copy of the record.
async function command(world, args, options) {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'axp-audit-'));
  try {
    const file = path.join(folder, 'metrics.json');
    const before = JSON.stringify(world.metrics, null, 2) + '\n';
    await writeFile(file, before);
    const lines = [];
    const json = path.join(folder, 'report.json');
    const code = await main([...args, '--json', json], { ...world, file, log: line => lines.push(line), ...options });
    const report = await readFile(json, 'utf8').catch(() => 'null');
    const after = await readFile(file, 'utf8');
    return { code, output: lines.join('\n'), json: report, report: JSON.parse(report), before, after, files: (await readdir(folder)).sort() };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function changedPaths(before, after, prefix = '') {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].flatMap(key => {
    const [left, right] = [before?.[key], after?.[key]];
    if (JSON.stringify(left) === JSON.stringify(right)) return [];
    const nested = [left, right].every(value => value && typeof value === 'object' && !Array.isArray(value));
    return nested ? changedPaths(left, right, `${prefix}${key}.`) : [prefix + key];
  });
}

// Reads the few forms of YAML that the workflow uses: nested keys, lists and plain values.
function readYaml(text) {
  const lines = text.split('\n').map(line => line.replace(/(^|\s)#.*/, '').trimEnd()).filter(Boolean);
  const depth = () => lines[0]?.search(/\S/) ?? -1;
  function read(indent) {
    let value = null;
    while (depth() === indent) {
      const entry = /^( *)- (.+)$/.exec(lines[0]);
      if (entry) {
        lines[0] = `${entry[1]}  ${entry[2]}`;
        (value ??= []).push(read(indent + 2));
      } else {
        const [, key, plainValue] = /^ *([\w-]+):(?: (.+))?$/.exec(lines.shift());
        (value ??= {})[key] = plainValue ?? (depth() > indent ? read(depth()) : null);
      }
    }
    return value;
  }
  const value = read(0);
  assert.deepEqual(lines, [], 'this reader does not know a form that the workflow uses');
  return value;
}
const readWorkflow = async () => readYaml(await readFile(new URL('../.github/workflows/audit-metrics.yml', import.meta.url), 'utf8'));

test('a record that matches the public sources has no finding, and --apply leaves the file alone', async () => {
  const world = scene();
  const { code, output, report, before, after, files } = await command(world, ['--apply']);
  assert.equal(code, 0);
  assert.deepEqual(report.counts, { same: 3 * 4 + 4 + 1 + 8 + 2 + 3, changed: 0, broken: 0 });
  assert.equal(new Set(report.results.map(row => row.id)).size, report.results.length);
  assert.equal(report.schema, 1);
  assert.equal(report.checkedAt, '2026-12-25T22:17:00.000Z');
  assert.match(output, /2026\.12\.26 07:17\(한국 시간\)\n같음 30건 · 바뀜 0건 · 문제 0건\n비교하지 않는 값: .*도구 수/);
  assert.match(output, /반영할 값이 없습니다/);
  assert.equal(after, before);
  assert.deepEqual(files, ['metrics.json', 'report.json']);
  assert.deepEqual(world.clock.waits, []);
});

test('a renamed repository is a change, and the other checks of the tool go on under the new name', async () => {
  const world = scene();
  world.metrics.tools.alpha.repository = 'old-name';
  const { row, notSame, next } = await compare(world);
  assert.deepEqual(notSame(), ['tools.alpha.repository changed']);
  assert.equal(row('tools.alpha.repository').recorded, 'old-name');
  assert.equal(row('tools.alpha.repository').current, 'alpha-kit');
  assert.ok(world.calls.some(call => call.url === `${API}/repos/Technoetic/alpha-kit/releases/latest`));
  assert.ok(!world.calls.some(call => call.url.includes('/repos/Technoetic/old-name/')));
  assert.deepEqual(changedPaths(world.metrics, next), ['tools.alpha.repository']);

  // Another account is a change as well, but the page builds its addresses from one account, so a person decides.
  world.set('/repositories/11', { json: { full_name: 'someone-else/alpha-kit', private: false, archived: false } });
  for (const part of ['releases/latest', 'commits/v1.4.0']) {
    world.set(`/repos/someone-else/alpha-kit/${part}`, part === 'releases/latest' ? { json: { tag_name: 'v1.4.0' } } : { text: sha('a') });
  }
  const moved = await compare(world);
  assert.deepEqual(moved.notSame(), ['tools.alpha.repository changed']);
  assert.equal(moved.row('tools.alpha.repository').current, 'someone-else/alpha-kit');
  assert.deepEqual(moved.next, world.metrics);
});

test('the catalogue is counted from its entries for any number of projects and kinds', () => {
  const counted = countAtlas(catalogOf({
    ...ENTRIES,
    five: ['paper', { alpha: 1, beta: 1, gamma: 1, delta: 2, epsilon: 1 }],
    six: ['dataset', { delta: 1 }],
  }), ['paper', 'project', 'article', 'format', 'talk']);
  assert.deepEqual(counted, {
    asOf: '2026-12-21', sources: 6, citations: 15, projects: ['alpha', 'beta', 'gamma', 'delta', 'epsilon'],
    sourceTypes: { paper: 2, project: 1, article: 1, format: 1, talk: 0, dataset: 1 },
    shared: 3, sharedByThree: 2, contradictions: [], // three or more: the source of five projects counts too
  });
  // A source listed twice is one source, and a repeated citation is not another project.
  const twice = catalogOf(ENTRIES);
  twice.sources.push(structuredClone(twice.sources[0]));
  const { sources, citations, shared } = countAtlas(twice);
  assert.deepEqual({ sources, citations, shared }, { sources: 4, citations: 10, shared: 2 });
  const valid = catalogOf(ENTRIES);
  for (const broken of [null, {}, { ...valid, schemaVersion: 2 }, { ...valid, sources: [] }, { ...valid, sources: {} }]) {
    assert.throws(() => countAtlas(broken), /형식이 바뀌어/);
  }
  assert.throws(() => countAtlas({ ...valid, updatedAt: 'soon' }), /날짜/);
});

test('a new project, a renamed one and another number of example rows are changes, not errors', async () => {
  const world = scene();
  world.setCatalog(JSON.stringify(catalogOf({
    ...ENTRIES, three: ['article', { alpha: 1, beta: 1, 'gamma-new': 1, delta: 4 }],
  })), sha('e'));
  delete world.metrics.referenceAtlas.evidence.unicode;
  world.metrics.referenceAtlas.evidence.third = `${HOME}/gamma-kit/blob/v1.4.0/README.md#L9`;
  world.metrics.referenceAtlas.evidence.fourth = `${HOME}/gamma-kit/blob/v1.4.0/README.md#L12`;
  world.set(`${HOME}/gamma-kit/blob/v1.4.0/README.md`, 200);
  const { code, report, after } = await command(world, ['--apply']);
  assert.equal(code, 0);
  const row = id => report.results.find(each => each.id === id);
  assert.equal(report.results.filter(each => each.id.startsWith('referenceAtlas.evidence.')).length, 3);
  assert.equal(row('referenceAtlas.projects').status, 'changed');
  assert.equal(row('referenceAtlas.projects').recorded, '3개');
  assert.equal(row('referenceAtlas.projects').current, '4개 (추가: gamma-new, delta / 빠짐: gamma)');
  assert.equal(row('referenceAtlas.citations').current, '12건');
  assert.equal(row('referenceAtlas.sources').status, 'same');
  const { projects, citations, commit, evidence } = JSON.parse(after).referenceAtlas;
  assert.deepEqual({ projects, citations, commit }, { projects: ['alpha', 'beta', 'gamma-new', 'delta'], citations: 12, commit: sha('e') });
  assert.deepEqual(evidence, world.metrics.referenceAtlas.evidence);
});

test('a newer catalogue file with the same counts is no change and is not written alone', async () => {
  const newer = { ...catalogOf(ENTRIES, STATED), updatedAt: '2026-12-25T01:00:00Z' };
  const world = scene();
  world.setCatalog(JSON.stringify(newer), sha('e'));
  assert.deepEqual((await compare(world)).notSame(), []);
  const quiet = await command(world, ['--apply']);
  assert.equal(quiet.code, 0);
  assert.equal(quiet.after, quiet.before);

  // One count that differs brings the file with it.
  world.metrics.referenceAtlas.citations = 7;
  assert.deepEqual((await compare(world)).notSame(), ['referenceAtlas.citations changed', 'referenceAtlas.commit changed']);
  const { after } = await command(world, ['--apply']);
  const { citations, commit, asOf, sha256 } = JSON.parse(after).referenceAtlas;
  assert.deepEqual({ citations, commit, asOf, sha256 }, { citations: 8, commit: sha('e'), asOf: '2026-12-25', sha256: digest(JSON.stringify(newer)) });
});

test('a catalogue that contradicts itself is reported, the counts are still compared and none is written', async () => {
  const cases = [
    [{ ...STATED, counts: { ...STATED.counts, shared: 3 } }, 'shared 적힌 값 3, 다시 센 값 2'],
    [{ ...STATED, counts: { ...STATED.counts, format: 4 } }, 'format 적힌 값 4, 다시 센 값 1'],
    [{ countsByPlugin: { ...STATED.countsByPlugin, beta: { total: 3, citations: 9 } } }, 'beta citations 적힌 값 9, 다시 센 값 3'],
    [{ countsByPlugin: { ...STATED.countsByPlugin, delta: { total: 2 } } }, 'delta total 적힌 값 2, 다시 센 값 0'],
    // A stated kind that no entry has.
    [{ ...STATED, counts: { ...STATED.counts, 'research-name': 40 } }, 'research-name 적힌 값 40, 다시 센 값 0'],
    [{ countsByPlugin: { ...STATED.countsByPlugin, gamma: { total: 1, 'research-name': 9 } } }, 'gamma research-name 적힌 값 9, 다시 센 값 0'],
  ];
  for (const [stated, reason] of cases) {
    const world = scene();
    world.metrics.referenceAtlas.citations = 7;
    world.setCatalog(JSON.stringify(catalogOf(ENTRIES, stated)), sha('e'));
    const { row, notSame, next, held } = await compare(world);
    assert.deepEqual(notSame(), ['referenceAtlas.citations changed', 'referenceAtlas.commit changed', 'referenceAtlas.totals broken']);
    assert.ok(row('referenceAtlas.totals').reason.includes(reason), row('referenceAtlas.totals').reason);
    assert.deepEqual(next, world.metrics);
    assert.equal(held.length, 2);
  }
  // Entries without a project or a citation are named instead of being counted in silence.
  const gaps = catalogOf({ ...ENTRIES, five: ['paper', {}], six: ['paper', { alpha: 0 }] });
  assert.deepEqual(countAtlas(gaps).contradictions, ['프로젝트나 인용이 빠진 출처 2개']);
});

test('a missing, changed or older catalogue breaks one check and keeps the recorded counts', async () => {
  const cases = [
    [world => world.set('/repos/technoetic/reference-atlas/commits?path=data%2Fcatalog.json&per_page=1', { json: [] }), /커밋을 찾지 못했습니다/],
    [world => world.set(`/repos/technoetic/reference-atlas/contents/data/catalog.json?ref=${sha('d')}`, 404), /없거나 비공개.*404/],
    [world => world.setCatalog('<html>'), /JSON/],
    [world => world.setCatalog(JSON.stringify({ schemaVersion: 2, sources: [] })), /형식이 바뀌어/],
    [world => world.setCatalog(JSON.stringify(catalogOf(ENTRIES))), /sha256/],
    [world => world.setCatalog(JSON.stringify({ ...catalogOf(ENTRIES), updatedAt: '2026-12-01T00:00:00Z' }), sha('e')), /오래된 대장/],
  ];
  for (const [change, reason] of cases) {
    const world = scene();
    change(world);
    const { row, notSame, next } = await compare(world);
    assert.deepEqual(notSame(), ['referenceAtlas.commit broken']);
    assert.match(row('referenceAtlas.commit').reason, reason);
    assert.match(row('referenceAtlas.commit').reason, /출처, 인용, 자료 유형, 프로젝트는 비교하지 못했습니다$/);
    assert.deepEqual(next, world.metrics);
  }
});

test('a limited, failing or lost answer is asked again after the time it names', async () => {
  const lost = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } });
  const cases = [
    [{ status: 429, headers: { 'retry-after': '7' } }, 7000],
    [{ status: 429, headers: { 'retry-after': new Date(START + 9000).toUTCString() } }, 9000],
    [{ status: 429 }, 60_000],
    [{ status: 403, headers: { 'retry-after': '3' } }, 3000],
    [{ status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(START / 1000 + 20) } }, 21_000],
    // A time that is over or cannot be read still means a second, so that no limit is asked without a pause.
    [{ status: 429, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(START / 1000 - 30) } }, 1000],
    [{ status: 429, headers: { 'retry-after': 'soon' } }, 1000],
    [{ status: 502 }, 1000],
    [{ status: 503, headers: { 'retry-after': '120' } }, 120_000],
    [{ status: 503, headers: { 'retry-after': '0' } }, 1000],
    [lost, 1000],
  ];
  for (const [first, wait] of cases) {
    const world = scene();
    world.set('/repositories/12', nth => nth === 1 ? first : { json: { full_name: 'Technoetic/beta-kit', private: false, archived: false } });
    const { notSame } = await compare(world);
    assert.deepEqual(notSame(), []);
    assert.deepEqual(world.clock.waits, [wait]);
  }
  // GitHub sends the reset time with every answer: a refusal with requests left is final.
  const world = scene();
  world.set('/users/Technoetic', { status: 403, headers: { 'x-ratelimit-remaining': '41', 'x-ratelimit-reset': String(START / 1000 + 20) } });
  const { row, notSame } = await compare(world);
  assert.deepEqual(notSame(), ['publicRepos broken']);
  assert.equal(row('publicRepos').reason, '응답 403');
  assert.deepEqual(world.clock.waits, []);
});

test('a rate limit that never ends breaks its own check only, within a total waiting time', async () => {
  const world = scene();
  world.set('/users/Technoetic', { status: 429, headers: { 'retry-after': '60' } });
  const { row, notSame, report } = await compare(world);
  assert.deepEqual(notSame(), ['publicRepos broken']);
  assert.match(row('publicRepos').reason, /요청 한도.*429/);
  assert.equal(report.results.length, 30);
  assert.ok(world.clock.waits.length > 1);
  assert.ok(world.clock.waits.reduce((sum, wait) => sum + wait, 0) <= 180_000);

  // A limit that ends after the waiting time is not waited for at all.
  const later = scene();
  later.set('/repositories/11', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(START / 1000 + 3600) } });
  const result = await compare(later);
  assert.deepEqual(result.notSame(), ['tools.alpha.archived broken', 'tools.alpha.repository broken']);
  assert.match(result.row('tools.alpha.repository').action, /다음 점검/); // nothing is wrong with the repository itself
  assert.deepEqual(later.clock.waits, []);
});

test('hosts that never answer cannot hold the report back until the job is cancelled', async t => {
  const { jobs: { check } } = await readWorkflow();
  t.mock.method(AbortSignal, 'timeout', ms => ({ ms }));
  const hang = async (wait, { signal }) => {
    await wait(signal?.ms ?? Infinity);
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  };
  const slowError = async wait => {
    await wait(25_000);
    return new Response(null, { status: 502 });
  };
  for (const answer of [hang, slowError]) {
    const { metrics } = scene();
    for (let id = 100; id < 140; id++) {
      const { measured, ...tool } = metrics.tools.alpha;
      metrics.tools['tool-' + id] = { ...tool, repositoryId: id, measured: { ...measured, source: `${HOME}/tool-${id}/actions/runs/${id}` } };
    }
    // The clock jumps to the next end whenever nothing else is left to do.
    let time = START;
    let running = true;
    const ends = [];
    const wait = ms => new Promise(resolve => ends.push([time + ms, resolve]));
    const client = createClient({ fetch: (url, init) => answer(wait, init), now: () => time, sleep: wait });
    const work = audit(metrics, client, () => time).finally(() => { running = false; });
    while (running) {
      await new Promise(resolve => setImmediate(resolve));
      const next = ends.sort(([left], [right]) => left - right).shift();
      if (next) {
        time = next[0];
        next[1]();
      }
    }
    const { report } = await work;
    assert.equal(report.counts.broken, report.results.length);
    assert.ok(report.results.every(row => row.reason));
    assert.ok(report.results.some(row => /점검 시간이 다 되어/.test(row.reason) && /다음 점검/.test(row.action)));
    // Two minutes are left for the checkout, Node.js and the handover.
    const minutes = (time - START) / 60_000;
    assert.ok(minutes <= Number(check['timeout-minutes']) - 2, `${minutes} minutes`);
  }
});

test('one tool that fails leaves the comparison of every other tool complete', async () => {
  const failures = [500, { text: '<html>' }, { json: { full_name: null, private: false } }, new Error('socket closed')];
  for (const failure of failures) {
    const world = scene();
    world.set('/repositories/11', failure);
    world.set('/repos/Technoetic/beta-kit/releases/latest', { json: { tag_name: 'v2.0.0' } });
    const { report, notSame } = await compare(world);
    // The name is unknown today, so the other checks of this tool use the recorded one.
    assert.deepEqual(notSame(), ['tools.alpha.archived broken', 'tools.alpha.repository broken', 'tools.beta.release changed']);
    assert.equal(report.results.length, 30);
    assert.equal(report.results.filter(row => /^tools\.(beta|gamma)\./.test(row.id)).length, 2 * 5);
  }
  const world = scene();
  world.metrics.tools.alpha = null;
  world.metrics.tools.beta = { repository: 'beta-kit' };
  const { report } = await compare(world);
  assert.equal(report.results.filter(row => row.id.startsWith('tools.gamma.') && row.status === 'same').length, 5);
  assert.equal(report.results.filter(row => row.id === 'tools.alpha.repository' && row.status === 'broken').length, 1);
});

test('a newer release is a change with exit code 0, a missing or older one is broken with exit code 1', async () => {
  const latest = '/repos/Technoetic/beta-kit/releases/latest';
  const cases = [
    [{ json: { tag_name: 'v1.10.0' } }, 0, 'changed', 'v1.10.0'],
    [404, 1, 'broken', /공개된 릴리스가 없습니다\(응답 404\)/],
    [{ json: { tag_name: 'v1.3.9' } }, 1, 'broken', /오래된 릴리스/],
    [{ json: { tag_name: 'nightly' } }, 1, 'broken', /버전을 비교할 수 없습니다/],
    [{ json: {} }, 1, 'broken', /버전을 비교할 수 없습니다/],
  ];
  for (const [answer, exit, status, text] of cases) {
    const world = scene();
    world.set(latest, answer);
    const { code, report, output } = await command(world, []);
    assert.equal(code, exit);
    assert.deepEqual(report.counts, { same: 29, changed: Number(status === 'changed'), broken: Number(status === 'broken') });
    const row = report.results.find(each => each.id === 'tools.beta.release');
    assert.equal(row.status, status);
    if (status === 'changed') assert.equal(row.current, text);
    else assert.match(row.reason, text);
    assert.match(output, status === 'changed' ? /v1\.4\.0 → v1\.10\.0/ : /v1\.4\.0 → 문제: /);
  }
  assert.ok(compareVersions('v0.10.0', '0.9.9') > 0);
  assert.ok(compareVersions('v1.0.0', '1.0.1') < 0);
  assert.equal(compareVersions('v1.0.1', '1.0.1'), 0);
  for (const pair of [['v1', '1.0.0'], ['v1.0.0-rc.1', '1.0.0'], [undefined, '1.0.0'], ['v1.0.0', undefined]]) assert.ok(Number.isNaN(compareVersions(...pair)));
});

test('a deleted or private repository is broken once more for each check that needs it, an archived one is a change', async () => {
  for (const answer of [404, { json: { full_name: 'Technoetic/gamma-kit', private: true, archived: false } }]) {
    const world = scene();
    world.set('/repositories/13', answer);
    const { row, notSame } = await compare(world);
    assert.deepEqual(notSame(), ['archived', 'commit', 'release', 'repository'].map(part => `tools.gamma.${part} broken`));
    assert.match(row('tools.gamma.repository').reason, /비공개/);
    assert.match(row('tools.gamma.release').reason, /저장소를 열 수 없어/);
  }
  const world = scene();
  world.set('/repositories/13', { json: { full_name: 'Technoetic/gamma-kit', private: false, archived: true } });
  const { row, notSame, next } = await compare(world);
  assert.deepEqual(notSame(), ['tools.gamma.archived changed']);
  assert.equal(row('tools.gamma.archived').current, '보관됨');
  assert.deepEqual(next, world.metrics);
  // Once a person has recorded the decision, the check is quiet again.
  world.metrics.tools.gamma.archived = true;
  assert.deepEqual((await compare(world)).notSame(), []);
});

test('the measured commit must exist, and a tag that points elsewhere is noticed', async () => {
  const base = '/repos/Technoetic/alpha-kit/commits';
  const world = scene();
  world.set(`${base}/v1.4.0`, { text: sha('f') });
  const moved = await compare(world);
  assert.deepEqual(moved.notSame(), ['tools.alpha.commit changed']);
  assert.equal(moved.row('tools.alpha.commit').current, 'v1.4.0 태그는 ffffffffff');

  world.set(`${base}/${sha('a')}`, 422);
  const lost = await compare(world);
  assert.deepEqual(lost.notSame(), ['tools.alpha.commit broken']);
  assert.match(lost.row('tools.alpha.commit').reason, /없는 커밋/);

  world.set(`${base}/v1.4.0`, 404);
  world.set(`${base}/${sha('a')}`, { text: sha('a') });
  assert.deepEqual((await compare(world)).notSame(), []);
  world.metrics.tools.alpha.measured.commit = 'aaaa';
  assert.deepEqual((await compare(world)).notSame(), ['tools.alpha.commit broken']);
});

test('every recorded link must answer, and a limited page is settled by the API', async () => {
  const guide = `${HOME}/alpha-kit/blob/${sha('a')}/docs/guide.md`;
  const world = scene();
  world.metrics.tools.alpha.measured.more = { deep: ['https://example.com/one', 'https://example.com/two'] };
  world.set('https://example.com/one', (_, { method }) => method === 'HEAD' ? 405 : 200);
  world.set('https://example.com/two', 410);
  world.set(guide, 404);
  const { row, notSame } = await compare(world);
  assert.deepEqual(notSame(), ['tools.alpha.measured.guide broken', 'tools.alpha.measured.more.deep.1 broken']);
  assert.match(row('tools.alpha.measured.guide').reason, /응답 404/);
  assert.match(row('tools.alpha.measured.guide').action, /열리는 근거/);
  assert.equal(row('tools.alpha.measured.guide').link, guide);

  // github.com limits visitors without a login. The API answers the same question with the token.
  const limited = scene();
  const { alpha, beta } = limited.metrics.tools;
  beta.measured.release = `${HOME}/beta-kit/releases/tag/v1.4.0`;
  for (const url of [guide, alpha.measured.source, beta.measured.release]) limited.set(url, { status: 429, headers: { 'retry-after': '60' } });
  limited.set(`/repos/Technoetic/alpha-kit/contents/docs/guide.md?ref=${sha('a')}`, { json: {} });
  limited.set('/repos/Technoetic/alpha-kit/actions/runs/11', { json: {} });
  limited.set('/repos/Technoetic/beta-kit/releases/tags/v1.4.0', 404);
  const settled = await compare(limited);
  assert.deepEqual(settled.notSame(), ['tools.beta.measured.release broken']);
  assert.match(settled.row('tools.beta.measured.release').reason, /응답 404/);
  assert.deepEqual(limited.clock.waits, []);
  // An API that refuses the question says nothing about the page.
  limited.set('/repos/Technoetic/beta-kit/releases/tags/v1.4.0', 403);
  assert.match((await compare(limited)).row('tools.beta.measured.release').reason, /요청 한도.*429/);

  // A page that turns the check away is not a missing page: the API settles it, or a person opens it.
  for (const url of [guide, alpha.measured.source, beta.measured.release]) limited.set(url, 403);
  beta.measured.site = 'https://example.com/members';
  limited.set(beta.measured.site, 403);
  const refused = await compare(limited);
  assert.deepEqual(refused.notSame(), ['tools.beta.measured.release broken', 'tools.beta.measured.site broken']);
  for (const field of ['release', 'site']) {
    assert.match(refused.row('tools.beta.measured.' + field).reason, /열리지 않습니다\(응답 403\)/);
    assert.match(refused.row('tools.beta.measured.' + field).action, /직접 열어 확인/);
  }
});

test('repository counts follow every page of the list and are written together or not at all', async () => {
  const world = scene();
  world.set('/users/Technoetic', { json: { public_repos: 4 } });
  const incomplete = await compare(world);
  assert.deepEqual(incomplete.notSame(), ['githubPagesRepos broken', 'languages broken', 'publicRepos changed']);
  assert.match(incomplete.row('githubPagesRepos').reason, /목록 3개, 계정 정보 4개/);
  assert.deepEqual(incomplete.next, world.metrics);

  // A repository without code has no language.
  world.set('/user/7/repos?page=2', { json: [listed(3, true, 'JavaScript'), listed(4, false, null)] });
  const { row, notSame, next } = await compare(world);
  assert.deepEqual(notSame(), ['publicRepos changed']);
  assert.equal(row('publicRepos').current, '4개');
  assert.deepEqual(next.publicRepos, { ...world.metrics.publicRepos, value: 4, asOf: '2026-12-26' });
  for (const field of ['githubPagesRepos', 'languages']) assert.deepEqual(next[field], { ...world.metrics[field], asOf: '2026-12-26' });

  // The languages are counted again, and the most used one comes first.
  world.set('/user/7/repos?page=2', { json: [listed(3, true, 'Python'), listed(4, false, 'C')] });
  const moved = await compare(world);
  assert.equal(moved.row('languages').recorded, 'JavaScript 2, Python 1');
  assert.equal(moved.row('languages').current, 'Python 2, C 1, JavaScript 1');
  assert.deepEqual(Object.entries(moved.next.languages.repositories), [['Python', 2], ['C', 1], ['JavaScript', 1]]);
  world.set('/user/7/repos?page=2', { json: [listed(3, true, undefined), listed(4, false, 'C')] });
  assert.match((await compare(world)).row('languages').reason, /형식이 바뀌었습니다/);
  world.set('/user/7/repos?page=2', { json: [listed(3, true, 'JavaScript'), listed(4, false, null)] });

  // Without the number of the account, the complete list still gives the other count.
  world.set('/users/Technoetic', { json: { message: 'moved' } });
  const nameless = await compare(world);
  assert.deepEqual(nameless.notSame(), ['publicRepos broken']);
  assert.match(nameless.row('publicRepos').reason, /저장소 수를 읽지 못했습니다/);
  world.set('/users/Technoetic', { json: { public_repos: 4 } });

  // A list that points to itself ends.
  world.set('/user/7/repos?page=2', { json: [], headers: { link: `<${API}/user/7/repos?page=2>; rel="next"` } });
  world.calls.length = 0;
  assert.match((await compare(world)).row('githubPagesRepos').reason, /끝나지 않습니다/);
  assert.ok(world.calls.length < 100);
});

test('--apply writes the counts and a new name, never a measurement or a value with a broken check', async () => {
  const world = scene();
  world.metrics.tools.alpha.repository = 'old-name';
  world.set('/repos/Technoetic/beta-kit/releases/latest', { json: { tag_name: 'v3.0.0' } });
  world.set('/users/Technoetic', { json: { public_repos: 4 } });
  world.set('/user/7/repos?page=2', { json: [listed(3, false, 'JavaScript'), listed(4, false, 'JavaScript')] });
  world.setCatalog(JSON.stringify({
    ...catalogOf({ ...ENTRIES, five: ['dataset', { alpha: 1, beta: 1, gamma: 1, delta: 1 }] }), updatedAt: '2026-12-25T01:00:00Z',
  }), sha('e'));
  const { code, output, before, after, files } = await command(world, ['--apply']);
  assert.equal(code, 0);
  assert.deepEqual(changedPaths(JSON.parse(before), JSON.parse(after)).sort(), [
    'githubPagesRepos.asOf', 'githubPagesRepos.value', 'languages.asOf', 'languages.repositories.JavaScript', 'publicRepos.asOf', 'publicRepos.value',
    ...['asOf', 'citations', 'commit', 'projects', 'sha256', 'shared', 'sharedByThree', 'sourceTypes.dataset', 'sources'].map(field => 'referenceAtlas.' + field),
    'tools.alpha.repository',
  ]);
  assert.equal(after, JSON.stringify(JSON.parse(after), null, 2) + '\n');
  assert.deepEqual(files, ['metrics.json', 'report.json']);
  assert.match(output, /반영했습니다: .*alpha 저장소.*공개 저장소 수/);
  assert.match(output, /measured를 손으로 고칩니다\.\n- beta 최신 릴리스: v1\.4\.0 → v3\.0\.0/);

  // The same findings without --apply change nothing.
  const looked = await command(world, []);
  assert.equal(looked.after, looked.before);

  // One failed answer keeps its own group. The other groups are still written.
  world.set('/users/Technoetic/repos?type=owner&per_page=100', 500);
  const partly = await command(world, ['--apply']);
  assert.equal(partly.code, 1);
  const paths = changedPaths(JSON.parse(partly.before), JSON.parse(partly.after));
  assert.ok(paths.includes('referenceAtlas.sources') && !paths.some(field => /Repos|languages/.test(field)));
  assert.match(partly.output, /반영하지 않았습니다: 공개 저장소 수/);
});

test('a record that somebody edits during the check is not overwritten', async () => {
  const world = scene();
  const folder = await mkdtemp(path.join(os.tmpdir(), 'axp-audit-'));
  try {
    const file = path.join(folder, 'metrics.json');
    await writeFile(file, JSON.stringify({ ...world.metrics, publicRepos: { ...world.metrics.publicRepos, value: 1 } }));
    world.set('/users/Technoetic', async () => {
      await writeFile(file, 'edited by hand');
      return { json: { public_repos: 3 } };
    });
    const lines = [];
    const code = await main(['--apply'], { ...world, file, log: line => lines.push(line) });
    assert.equal(code, 2);
    assert.equal(await readFile(file, 'utf8'), 'edited by hand');
    assert.match(lines.join('\n'), /바뀌어 쓰지 않았습니다/);
    assert.deepEqual(await readdir(folder), ['metrics.json']);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('the token goes to api.github.com only and never appears in the output', async () => {
  const token = 'ghs_0123456789secret';
  const world = scene();
  // A redirect of the API to another host is followed without the token.
  world.set('/repositories/12', { status: 302, headers: { location: 'https://elsewhere.example/repository' } });
  world.set('https://elsewhere.example/repository', { json: { full_name: 'Technoetic/beta-kit', private: false, archived: false } });
  // A renamed repository without a recorded id is found through the redirect of the API itself.
  const commits = '/repos/technoetic/reference-atlas/commits?path=data%2Fcatalog.json&per_page=1';
  world.set(commits, { status: 301, headers: { location: `${API}/repositories/99/commits` } });
  world.set('/repositories/99/commits', { json: [{ sha: sha('d') }] });
  const leak = Object.assign(new Error('invalid header Bearer ' + token), { name: 'Bearer ' + token });
  world.set('/repositories/13', leak);
  world.set('/repos/Technoetic/alpha-kit/releases/latest', { json: { tag_name: token } });
  const { code, output, json } = await command(world, ['--apply'], { token: token + '\n' });
  assert.equal(code, 1);
  assert.ok(!output.includes(token) && !json.includes(token));
  assert.ok(output.includes('***'));
  for (const { url, authorization, redirect } of world.calls) {
    const own = url.startsWith(API + '/');
    assert.equal(authorization, own ? 'Bearer ' + token : undefined, url);
    // fetch would take the header along when it follows a redirect by itself.
    assert.equal(redirect, own ? 'manual' : 'follow', url);
  }
  assert.ok(world.calls.some(call => call.url === `${API}/repositories/99/commits`));
  assert.equal(JSON.parse(json).results.find(row => row.id === 'referenceAtlas.commit').status, 'same');
});

test('only a few requests run at the same time', async () => {
  const world = scene();
  let running = 0;
  let most = 0;
  const fetch = async (url, init) => {
    most = Math.max(most, ++running);
    await new Promise(resolve => setImmediate(resolve));
    running--;
    return world.fetch(url, init);
  };
  const { notSame } = await compare(world, { fetch, parallel: 3 });
  assert.deepEqual(notSame(), []);
  assert.equal(most, 3);
});

test('wrong usage and an unreadable record end with exit code 2 before any request', async () => {
  const lines = [];
  const world = scene();
  const run = (args, file) => main(args, { ...world, file, log: line => lines.push(line) });
  for (const args of [['--check'], ['--json'], ['--json', ''], ['--json='], ['extra'], ['--apply=yes']]) {
    assert.equal(await run(args, import.meta.filename), 2, args.join(' '));
    assert.match(lines.at(-1), /^사용법: /);
  }
  assert.equal(await run([], path.join(import.meta.dirname, 'no-such-file.json')), 2);
  assert.equal(await run([], import.meta.filename), 2);
  assert.equal(await run([], path.join(import.meta.dirname, '..', 'package.json')), 2);
  assert.match(lines.at(-1), /metrics\.json을 읽지 못했습니다/);
  world.metrics.schema = 1;
  assert.equal((await command(world, [])).code, 2);
  assert.deepEqual(world.calls, []);
});

test('both commands start through a link to their folder as well', async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'axp-audit-'));
  const [real, link] = [path.join(folder, 'real'), path.join(folder, 'link')];
  try {
    // The link leads to a copy, so nothing that happens to it can reach the repository.
    await mkdir(real);
    for (const file of ['audit-metrics.mjs', 'audit-issue.mjs', 'render-metrics.mjs']) {
      await copyFile(new URL('../scripts/' + file, import.meta.url), path.join(real, file));
    }
    await symlink(real, link, 'junction');
    for (const file of ['audit-metrics.mjs', 'audit-issue.mjs']) {
      const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(link, file), '--wrong'], { encoding: 'utf8' });
      assert.match(stdout + stderr, /^사용법: /, file);
      assert.equal(status, 2, file);
    }
  } finally {
    await unlink(link).catch(() => {});
    await rm(folder, { recursive: true, force: true });
  }
});

test('--gh reads status, headers and bytes from the GitHub CLI and fetches pages directly', async () => {
  const answer = (status, body) => Buffer.from(`HTTP/2.0 ${status}\nLink: <${API}/next>; rel="next"\r\nX-Ratelimit-Remaining: 7\r\n\r\n${body}`);
  const asked = [];
  const run = async (file, args) => {
    asked.push([file, ...args]);
    if (args.at(-1) === 'users/gone') throw Object.assign(new Error('exit 1'), { stdout: answer('404 Not Found', '{}') });
    if (args.at(-1) === 'users/logged-out') throw Object.assign(new Error('exit 4'), { stdout: Buffer.alloc(0) });
    return { stdout: answer('200 OK', '{"name":"한글"}') };
  };
  const fetch = async url => new Response(null, { status: url === 'https://example.com/page' ? 200 : 500 });
  const { request } = createClient({ fetch: githubCli({ run, fetch }) });
  const found = await request(`${API}/users/x?per_page=1`, { accept: 'application/vnd.github.sha' });
  assert.equal(found.status, 200);
  assert.equal(found.body.toString(), '{"name":"한글"}');
  assert.equal(found.headers.get('link'), `<${API}/next>; rel="next"`);
  assert.deepEqual(asked[0], ['gh', 'api', '--include', '--method', 'GET', '--header', 'Accept: application/vnd.github.sha', 'users/x?per_page=1']);
  assert.equal((await request(`${API}/users/gone`)).status, 404);
  assert.equal((await request('https://example.com/page')).status, 200);
  await assert.rejects(request(`${API}/users/logged-out`), /gh auth status/);
  assert.equal(asked.length, 3);
});

test('the published record has what each check needs', async () => {
  const metrics = JSON.parse(await readFile(new URL('../assets/metrics.json', import.meta.url), 'utf8'));
  assert.equal(metrics.schema, 2);
  for (const [key, { repository, repositoryId, measured }] of Object.entries(metrics.tools)) {
    assert.ok(Number.isSafeInteger(repositoryId) && /^[\w.-]+$/.test(repository), key);
    assert.match(measured.version, /^\d+\.\d+\.\d+$/, key);
    assert.match(measured.commit, /^[0-9a-f]{40}$/, key);
    assert.match(measured.date, /^\d{4}-\d{2}-\d{2}$/, key);
    assert.match(measured.source, /^https:\/\//, key);
  }
  const { projects, sourceTypes, sources, shared, sharedByThree, evidence } = metrics.referenceAtlas;
  assert.equal(new Set(projects).size, projects.length);
  assert.equal(Object.values(sourceTypes).reduce((sum, count) => sum + count, 0), sources);
  assert.ok(sharedByThree <= shared && shared <= sources);
  assert.ok(Object.values(evidence).every(link => /\/blob\/[0-9a-f]{40}\/.+#L\d+$/.test(link)));
});

// ---- The issue ----

const HOSTILE = 'x | y\r\n| z | @octocat, @org/team <img src=x onerror=alert(1)> [click](https://evil.example/a) `code` **bold** \\| '
  + 'other/repo#1 GH-1 gh-22 www.evil.example ##[set-output name=findings;]b ::error::c \u202e\u200b$x$ ' + '긴'.repeat(6000);
// What a reader sees once the entities are read back.
const shown = text => text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
const tableLines = body => body.split('\n').filter(line => line.startsWith('|'));
const reportOf = (results, checkedAt = START) => ({ schema: 1, checkedAt: new Date(checkedAt).toISOString(), counts: { same: 1, changed: 0, broken: 0 }, results });
const changedRow = (item, current = 'v2.0.0') => ({ id: item, item, status: 'changed', recorded: 'v1.0.0', current, action: '확인합니다.' });

function tracker(issues = []) {
  const writes = [];
  const pages = [issues.slice(0, 1), issues.slice(1)];
  const list = `${API}/repos/o/r/issues`;
  const fetch = async (url, { method, body }) => {
    const data = body && JSON.parse(body);
    if (method === 'GET') {
      const second = url === `${list}?page=2`;
      assert.ok(second || url.startsWith(`${list}?state=open`), url);
      return Response.json(pages[Number(second)], { headers: second ? {} : { link: `<${list}?page=2>; rel="next"` } });
    }
    writes.push([method, url.slice(list.length), data]);
    return Response.json({ number: 21 }, { status: method === 'POST' ? 201 : 200 });
  };
  const sync = report => syncIssue({ report, repository: 'o/r', client: createClient({ fetch, sleep: async () => {} }) });
  return { writes, sync, fetch };
}
const ours = (body, extra) => ({ number: 7, title: TITLE, body, user: { login: 'github-actions[bot]' }, ...extra });

test('the issue is created, left alone while the findings stay, updated when they change and closed at the end', async () => {
  assert.equal(TITLE, '공개 수치 점검');
  const first = tracker();
  assert.deepEqual(await first.sync(reportOf([changedRow('alpha')])), { action: 'created', number: 21 });
  const [[method, where, { title, body }]] = first.writes;
  assert.deepEqual([method, where, title, first.writes.length], ['POST', '', TITLE, 1]);
  assert.match(body, /^\| 항목 \| 기록한 값 \| 지금 값 \| 할 일 \|$/m);
  assert.match(body, /^\| alpha \| v1\.0\.0 \| v2\.0\.0 \| 확인합니다\. \|$/m);
  assert.match(body, /문제가 0건, 바뀐 값이 1건 있습니다/);
  assert.match(body, /확인한 때: 2026\.12\.26 07:17\(한국 시간\)/);
  assert.match(body, /https:\/\/github\.com\/o\/r\/blob\/HEAD\/docs\/public-metrics\.md/);

  const nextDay = tracker([ours(body)]);
  assert.deepEqual(await nextDay.sync(reportOf([changedRow('alpha')], START + 86_400_000)), { action: 'unchanged', number: 7 });
  assert.deepEqual(nextDay.writes, []);

  const changed = tracker([ours(body)]);
  assert.deepEqual(await changed.sync(reportOf([changedRow('alpha', 'v3.0.0')])), { action: 'updated', number: 7 });
  assert.equal(changed.writes.length, 1);
  assert.deepEqual([changed.writes[0][0], changed.writes[0][1], Object.keys(changed.writes[0][2])], ['PATCH', '/7', ['body']]);
  assert.match(changed.writes[0][2].body, /v3\.0\.0/);

  const done = tracker([ours(body)]);
  assert.deepEqual(await done.sync(reportOf([{ ...changedRow('alpha'), status: 'same' }])), { action: 'closed', number: 7 });
  assert.deepEqual(done.writes, [
    ['POST', '/7/comments', { body: '2026.12.26 07:17(한국 시간) 점검에서 남은 항목이 없어 닫습니다.' }],
    ['PATCH', '/7', { state: 'closed', state_reason: 'completed' }],
  ]);
  const quiet = tracker();
  assert.deepEqual(await quiet.sync(reportOf([])), { action: 'none' });
  assert.deepEqual(quiet.writes, []);
  // Findings that did not fit into the handover still count.
  assert.equal((await quiet.sync({ ...reportOf([]), omitted: 3 })).action, 'created');
});

test('only an open issue of github-actions[bot] with this title is reused', async () => {
  const strangers = [
    ours('', { user: { login: 'someone' } }), ours('', { title: TITLE + ' 2' }), ours('', { pull_request: {} }), ours('', { user: null }),
  ];
  const { sync, writes } = tracker(strangers);
  assert.equal((await sync(reportOf([changedRow('alpha')]))).action, 'created');
  assert.equal(writes.length, 1);
  // It is found on a later page of the list as well.
  const later = tracker([...strangers, ours('', { number: 9 })]);
  assert.deepEqual(await later.sync(reportOf([changedRow('alpha')])), { action: 'updated', number: 9 });
});

test('a refused write is repeated, a lost one is not, because the issue may already exist', async () => {
  for (const [answer, posts, action] of [[{ status: 429, headers: { 'retry-after': '1' } }, 2, 'created'], [{ status: 502 }, 1], [null, 1]]) {
    let sent = 0;
    const fetch = async (url, { method }) => {
      if (method === 'GET') return Response.json([]);
      if (++sent > 1) return Response.json({ number: 5 }, { status: 201 });
      if (!answer) throw new TypeError('fetch failed');
      return new Response('', answer);
    };
    const run = syncIssue({ report: reportOf([changedRow('alpha')]), repository: 'o/r', client: createClient({ fetch, sleep: async () => {} }) });
    if (action) assert.equal((await run).action, action);
    else await assert.rejects(run);
    assert.equal(sent, posts);
  }
});

test('hostile text from outside stays text: no broken table, markup, mention or reference', async () => {
  const world = scene();
  world.setCatalog(JSON.stringify(catalogOf({ ...ENTRIES, five: ['paper', { [HOSTILE]: 1 }] })), sha('e'));
  world.set('/repos/Technoetic/beta-kit/releases/latest', { json: { tag_name: HOSTILE } });
  const { output, json, report } = await command(world, []);
  assert.ok(!/[\u202e\u200b]|##\[/.test(output + json));
  assert.ok(output.split('\n').every(line => !line.trimStart().startsWith('::') && line.length < 1200));

  const { body } = issueBody(JSON.parse(handover(report)), 'o/r');
  const lines = tableLines(body);
  assert.equal(lines.length, 2 + report.counts.changed + report.counts.broken);
  for (const line of lines) {
    assert.equal(line.match(/\|/g).length, 5, line);
    assert.ok(!/[<>`\\*$@]|!\[/.test(line), line);
  }
  const hostileLines = lines.filter(line => line.includes('octocat'));
  assert.equal(hostileLines.length, 2);
  for (const line of hostileLines) {
    // GitHub looks for bare addresses in the source, and for names and numbers in the rendered text.
    const source = line.replace(/\]\(https:[^)]+\)/g, ']');
    assert.ok(!/www\.|:\/\//i.test(source), source);
    assert.ok(!/@[\w-]|#\d|gh-\d|:\/\//i.test(shown(source)), source);
  }
  assert.equal(cell('a|b\n@c'), 'a&#124;b &#64;&#8203;c');
  assert.equal(cell('o/r#1 https://x.example www.x.example'), 'o/r&#35;&#8203;1 https:&#8203;//x.example www&#46;x.example');
  assert.equal(cell('GH-1 gh-22 gh-pages'), 'GH-&#8203;1 gh-&#8203;22 gh-pages');
  assert.equal([...shown(cell('가'.repeat(5000)))].length, 160);
  assert.equal(plain('\ud83d'.repeat(3) + 'a\u0000b\u2028c'), 'a b c');
  assert.equal([...plain('😀'.repeat(300))].length, 200);
});

test('a link in the table comes from the record and is dropped when it could break the markup', () => {
  const row = (link, recorded = link) => tableLines(issueBody(reportOf([{ ...changedRow('alpha'), recorded, link }]), 'o/r').body).at(-1);
  assert.match(row('https://example.com/a#L3'), /^\| alpha \| \[기록한 주소\]\(https:\/\/example\.com\/a#L3\) \|/);
  assert.match(row('https://example.com/releases', 'v1.0.0'), /^\| \[alpha\]\(https:\/\/example\.com\/releases\) \| v1\.0\.0 \|/);
  for (const link of ['javascript:alert(1)', 'http://example.com', 'https://example.com/a|b', 'https://example.com/)x', 'nothing', undefined]) {
    assert.ok(!row(link, 'v1.0.0').includes(']('), link);
  }
});

test('the handover is one line that fits into an environment variable, and the issue fits into GitHub', () => {
  const rows = Array.from({ length: 900 }, (_, i) => ({ ...changedRow(`도구 ${i}`, '<값>'.repeat(40)), status: i === 899 ? 'broken' : 'changed', reason: '응답 404' }));
  const line = handover(reportOf([{ ...changedRow('same'), status: 'same' }, ...rows]));
  assert.ok(Buffer.byteLength(line) <= 60_000 && !/[\r\n]/.test(line));
  const report = JSON.parse(line);
  assert.equal(report.results.length + report.omitted, 900);
  assert.equal(report.results[0].item, '도구 899'); // what is broken comes first and is dropped last
  const { body } = issueBody(report, 'o/r');
  assert.ok(body.length < 65_536);
  assert.match(body, /^비교하지 않는 값: .*시험 건수, 블로그 글 수, .*도구 수\. /m);
  const shownRows = tableLines(body).length - 2;
  assert.match(body, new RegExp(`이 밖에 ${900 - shownRows}건이 더 있습니다`));
  assert.equal(JSON.parse(handover(reportOf([]))).omitted, 0);
});

test('the issue command reads the findings from the environment and reports a refusal without the token', async () => {
  const token = 'ghs_0123456789secret';
  const env = { GITHUB_TOKEN: token, GITHUB_REPOSITORY: 'o/r', AUDIT_FINDINGS: handover(reportOf([changedRow('alpha')])) };
  const output = [];
  const run = (args, changes, fetch = tracker().fetch) => reportMain(args, {
    env: { ...env, ...changes }, fetch, sleep: async () => {}, log: line => output.push(line), warn: line => output.push(line),
  });
  assert.equal(await run([]), 0);
  assert.equal(output.at(-1), '이슈 #21를 만들었습니다.');
  assert.equal(await run([], {}, async () => new Response('Bearer ' + token, { status: 403 })), 1);
  assert.match(output.at(-1), /응답 403/);
  for (const changes of [{ AUDIT_FINDINGS: '' }, { AUDIT_FINDINGS: '{}' }, { GITHUB_TOKEN: '' }, { GITHUB_REPOSITORY: 'o/r/x?y' }]) {
    assert.equal(await run([], changes), 2);
  }
  assert.equal(await run(['--other']), 2);
  assert.equal(await run(['--handover', path.join(import.meta.dirname, 'no-such-report.json')]), 2);
  assert.ok(!output.join('\n').includes(token));

  // The line that the check job appends to its outputs.
  const folder = await mkdtemp(path.join(os.tmpdir(), 'axp-audit-'));
  try {
    const file = path.join(folder, 'report.json');
    await writeFile(file, JSON.stringify(reportOf([{ ...changedRow('beta'), status: 'same' }, changedRow('alpha')])));
    assert.equal(await run(['--handover', file]), 0);
    assert.match(output.at(-1), /^findings=\{.*\}$/);
    assert.deepEqual(JSON.parse(output.at(-1).slice('findings='.length)).results, [changedRow('alpha')]);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('the daily workflow separates reading from writing and keeps the findings out of the shell', async () => {
  const { jobs: { check, report, ...otherJobs }, ...head } = await readWorkflow();
  assert.deepEqual(otherJobs, {});
  assert.deepEqual(head, {
    name: 'Audit public portfolio metrics',
    on: { schedule: [{ cron: "'17 22 * * *'" }], workflow_dispatch: null },
    permissions: '{}',
    // Two runs at the same time could both open the issue, and a cancelled one reports nothing.
    concurrency: { group: 'audit-metrics', 'cancel-in-progress': 'false' },
  });
  // Both jobs begin alike, with actions pinned to a commit and no credentials left in the folder.
  const commands = ({ steps: [checkout, node, ...rest] }) => {
    assert.match(checkout.uses, /^actions\/checkout@[0-9a-f]{40}$/);
    assert.deepEqual(checkout.with, { 'persist-credentials': 'false' });
    assert.match(node.uses, /^actions\/setup-node@[0-9a-f]{40}$/);
    return rest.map(({ name, ...step }) => step);
  };
  // Whole jobs are compared, because one more key such as continue-on-error can hide a broken check.
  assert.deepEqual({ ...check, steps: commands(check) }, {
    'runs-on': 'ubuntu-latest', 'timeout-minutes': '10',
    permissions: { contents: 'read' },
    outputs: { findings: '${{ steps.handover.outputs.findings }}' },
    steps: [
      { env: { GITHUB_TOKEN: '${{ github.token }}' }, run: 'node scripts/audit-metrics.mjs --json "$RUNNER_TEMP/report.json"' },
      // A broken check ends the step before with an error, and its findings are the ones that matter most.
      { id: 'handover', if: '${{ !cancelled() }}', run: 'node scripts/audit-issue.mjs --handover "$RUNNER_TEMP/report.json" >> "$GITHUB_OUTPUT"' },
    ],
  });
  assert.deepEqual({ ...report, steps: commands(report) }, {
    needs: 'check',
    if: "${{ !cancelled() && needs.check.outputs.findings != '' && github.ref == 'refs/heads/main' }}",
    'runs-on': 'ubuntu-latest', 'timeout-minutes': '5',
    permissions: { contents: 'read', issues: 'write' },
    steps: [{
      env: { GITHUB_TOKEN: '${{ github.token }}', AUDIT_FINDINGS: '${{ needs.check.outputs.findings }}' },
      run: 'node scripts/audit-issue.mjs',
    }],
  });
});
