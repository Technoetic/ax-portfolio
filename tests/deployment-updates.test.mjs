import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { EntryService } from '../src/js/services/entry-service.js';
import { VersionService } from '../src/js/services/version-service.js';
import { checkRetained, retainAssets } from '../scripts/retain-assets.mjs';

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    url: 'https://technoetic.github.io/ax-portfolio/version.json',
    async json() {
      return payload;
    },
  };
}

test('VersionService keeps loadedBuild from HTML metadata and detects A->B and rollback B->A', async () => {
  let serverBuild = 'axp-build-b00001';
  const service = new VersionService({
    baseUrl: 'https://technoetic.github.io/ax-portfolio/',
    loadedBuild: 'axp-build-a00001',
    fetcher: async () => jsonResponse({ schema: 1, buildId: serverBuild }),
    randomId: () => 'check1',
  });

  // Startup race: even if B deployed immediately after A HTML arrived, loadedBuild stays A
  const first = await service.refresh();
  assert.equal(service.loadedBuild, 'axp-build-a00001');
  assert.equal(first.changed, true);
  assert.equal(service.pendingBuild, 'axp-build-b00001');

  // Rollback B -> A: strict inequality detects rollback too
  serverBuild = 'axp-build-a00001';
  const rollbackService = new VersionService({
    baseUrl: 'https://technoetic.github.io/ax-portfolio/',
    loadedBuild: 'axp-build-b00001',
    fetcher: async () => jsonResponse({ schema: 1, buildId: serverBuild }),
    randomId: () => 'check2',
  });
  const rolledBack = await rollbackService.navigation(
    'https://technoetic.github.io/ax-portfolio/#sav',
    () => ({ dirty: false, saving: false }),
  );
  assert.equal(rolledBack.kind, 'reload');
  assert.equal(rolledBack.buildId, 'axp-build-a00001');
});

test('VersionService re-checks dirty and saving state after async version check completes', async () => {
  let dirty = false;
  let saving = false;
  let editDuringFirstCheck = true;

  const service = new VersionService({
    baseUrl: 'https://technoetic.github.io/ax-portfolio/',
    loadedBuild: 'axp-build-a00001',
    fetcher: async () => {
      // Simulate user starting an edit while the first version.json request is in flight
      if (editDuringFirstCheck) {
        editDuringFirstCheck = false;
        dirty = true;
      }
      return jsonResponse({ schema: 1, buildId: 'axp-build-b00001' });
    },
  });

  const protectedDecision = await service.navigation(
    'https://technoetic.github.io/ax-portfolio/#sxc',
    () => ({ dirty, saving }),
  );
  assert.equal(protectedDecision.kind, 'protect');
  assert.equal(protectedDecision.changed, true);

  // Once edit is saved/discarded, the next navigation automatically triggers full-document reload
  dirty = false;
  saving = false;
  const reloadDecision = await service.navigation(
    'https://technoetic.github.io/ax-portfolio/#sxc',
    () => ({ dirty, saving }),
  );
  assert.equal(reloadDecision.kind, 'reload');
  assert.equal(reloadDecision.buildId, 'axp-build-b00001');
});

test('VersionService survives network failure, timeout, and malformed JSON without reload loop', async () => {
  const failing = new VersionService({
    baseUrl: 'https://technoetic.github.io/ax-portfolio/',
    loadedBuild: 'axp-build-a00001',
    timeoutMs: 40,
    fetcher: async (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('Aborted')));
      }),
  });

  const decision = await failing.navigation(
    'https://technoetic.github.io/ax-portfolio/#sref',
    () => ({ dirty: false, saving: false }),
  );
  assert.equal(decision.kind, 'spa');
  assert.equal(failing.status, 'unavailable');
});

test('a lost connection keeps a known deployment but says that the server cannot be reached', async () => {
  let online = true;
  const service = new VersionService({
    baseUrl: 'https://technoetic.github.io/ax-portfolio/',
    loadedBuild: 'axp-build-a00001',
    fetcher: async () => {
      if (!online) throw new TypeError('Failed to fetch');
      return jsonResponse({ schema: 1, buildId: 'axp-build-b00001' });
    },
  });
  await service.refresh();
  online = false;
  await service.navigation('https://technoetic.github.io/ax-portfolio/#sref');
  // The screens show the update from pendingBuild and hold the reload back because of the status.
  assert.equal(service.pendingBuild, 'axp-build-b00001');
  assert.equal(service.status, 'unavailable');
  online = true;
  const decision = await service.navigation('https://technoetic.github.io/ax-portfolio/#sref');
  assert.equal(decision.kind, 'reload');
  assert.equal(service.status, 'available');
});

test('EntryService upgrades stale cached HTML once and prevents infinite reload loops', async () => {
  const replacedUrls = [];
  const cleanedUrls = [];

  const makeVersion = serverBuild =>
    new VersionService({
      baseUrl: 'https://technoetic.github.io/ax-portfolio/',
      loadedBuild: 'axp-build-a00001',
      fetcher: async () => jsonResponse({ schema: 1, buildId: serverBuild }),
    });

  // 1. Fresh entry where CDN served stale A while version.json is B -> replaces once
  const entry1 = new EntryService({
    version: makeVersion('axp-build-b00001'),
    currentURL: 'https://technoetic.github.io/ax-portfolio/#sref',
    replace: url => replacedUrls.push(url),
    cleanUrl: url => cleanedUrls.push(url),
    randomId: () => 'uuid1',
  });
  assert.equal(await entry1.start(), 'replaced');
  assert.deepEqual(replacedUrls, [
    'https://technoetic.github.io/ax-portfolio/?_axp=axp-build-b00001-uuid1#sref',
  ]);

  // 2. If CDN edge still serves A on that exact _axp URL -> loop-guarded, cleans URL, never loops
  const entry2 = new EntryService({
    version: makeVersion('axp-build-b00001'),
    currentURL: replacedUrls[0],
    replace: () => assert.fail('Must not replace in a loop'),
    cleanUrl: url => cleanedUrls.push(url),
  });
  assert.equal(await entry2.start(), 'loop-guarded');
  assert.deepEqual(cleanedUrls, ['https://technoetic.github.io/ax-portfolio/#sref']);
});

test('retainAssets handles missing initial manifest when allowEmpty is enabled', async () => {
  const result = await retainAssets({
    allowEmpty: true,
    fetcher: async () => ({
      ok: false,
      status: 404,
      url: 'https://technoetic.github.io/ax-portfolio/pages-manifest.json',
    }),
  });
  assert.deepEqual(result, { retained: 0, previousBuild: null });
});

const PUBLISHED = {
  'assets/dist/main.axp-aaaaaaaaaaaa.js': 'export const a = 1;\n',
  'assets/dist/screens/deck.axp-aaaaaaaaaaaa.js': 'export const deck = 2;\n',
  'assets/dist/portfolio.axp-aaaaaaaaaaaa.css': 'body { color: red; }\n',
};
const sha256 = text => createHash('sha256').update(text).digest('hex');
const publishedSite = async url => {
  const name = new URL(url).pathname.replace('/ax-portfolio/', '');
  if (name !== 'pages-manifest.json') return new Response(PUBLISHED[name]);
  const files = Object.fromEntries(Object.entries(PUBLISHED).map(([key, text]) => [key, sha256(text)]));
  return Response.json({ schema: 1, buildId: 'axp-aaaaaaaaaaaa', files: { ...files, 'index.html': sha256('changes with every build') } });
};

async function release(t, buildId) {
  const rootDir = await mkdtemp(path.join(os.tmpdir(), 'axp-retain-'));
  t.after(() => rm(rootDir, { recursive: true, force: true }));
  await writeFile(path.join(rootDir, 'pages-manifest.json'), JSON.stringify({ schema: 1, buildId, files: {} }));
  const lines = [];
  const check = options => checkRetained({ rootDir, fetcher: publishedSite, sleep: async () => {}, log: line => lines.push(line), ...options });
  return { rootDir, lines, check };
}

test('the check before a merge fails until the files of the published build are here again', async t => {
  const { rootDir, lines, check } = await release(t, 'axp-bbbbbbbbbbbb');
  assert.equal(await check(), 1);
  assert.match(lines.at(-1), /파일 3개 중 3개가 assets\/dist에 없거나 다릅니다/);
  assert.match(lines.at(-1), /npm run retain:assets/);

  assert.deepEqual(await retainAssets({ outDir: rootDir, fetcher: publishedSite }), { retained: 3, previousBuild: 'axp-aaaaaaaaaaaa' });
  assert.equal(await check(), 0);
  const [script, style] = ['main.axp-aaaaaaaaaaaa.js', 'portfolio.axp-aaaaaaaaaaaa.css'].map(name => path.join(rootDir, 'assets/dist', name));
  await writeFile(script, (await readFile(script, 'utf8')).replaceAll('\n', '\r\n'));
  assert.equal(await check(), 0, 'line ends of a Windows copy are no difference');

  await writeFile(script, 'export const a = 2;\n');
  await rm(style);
  assert.equal(await check(), 1);
  assert.deepEqual(lines.at(-1).split('\n').filter(line => line.startsWith('- ')), [
    '- 내용이 다름: assets/dist/main.axp-aaaaaaaaaaaa.js', '- 없음: assets/dist/portfolio.axp-aaaaaaaaaaaa.css',
  ]);
});

test('the check needs no old files when this very build is published', async t => {
  const { check } = await release(t, 'axp-aaaaaaaaaaaa');
  assert.equal(await check(), 0);
});

test('the check asks again and then only warns when the published site gives no usable answer', async t => {
  const { rootDir, lines, check } = await release(t, 'axp-bbbbbbbbbbbb');
  await mkdir(path.join(rootDir, 'assets/dist'), { recursive: true });
  for (const answer of [() => { throw new TypeError('fetch failed'); }, () => new Response('', { status: 503 }), () => new Response('<html>')]) {
    let asked = 0;
    assert.equal(await check({ fetcher: async () => { asked++; return answer(); } }), 0);
    assert.equal(asked, 3);
    assert.match(lines.at(-1), /^경고: /);
  }
  // One failure is not the end of it.
  let asked = 0;
  assert.equal(await check({ fetcher: async url => { if (!asked++) throw new TypeError('fetch failed'); return publishedSite(url); } }), 1);
});
