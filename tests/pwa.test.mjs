import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { APP_ROOT, computeBuildArtifacts } from '../scripts/build.mjs';

const read = name => readFile(path.join(APP_ROOT, name));
const text = async name => (await read(name)).toString('utf8');
const sha = b => createHash('sha256').update(b).digest('hex');
const expected = await computeBuildArtifacts();
const site = 'https://technoetic.github.io/ax-portfolio/';
const prefix = 'axp-pwa:/ax-portfolio/:';

test('generated install manifest, worker, icons and deployment hashes agree', async () => {
  assert.equal(await text('manifest.webmanifest'), expected.webManifest);
  assert.equal(await text('sw.js'), expected.workerJs);
  const manifest = JSON.parse(expected.webManifest);
  assert.equal(new URL(manifest.id, site).href, site);
  assert.equal(new URL(manifest.start_url, site).href, site);
  assert.equal(new URL(manifest.scope, site).href, site);
  assert.equal(manifest.display, 'standalone');
  for (const icon of [...manifest.icons, { src: './assets/pwa/apple-touch-icon.png', sizes: '180x180' }]) {
    const b = await read(icon.src); const [w, h] = icon.sizes.split('x').map(Number);
    assert.equal(b.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(b.readUInt32BE(16), w);
    assert.equal(b.readUInt32BE(20), h);
  }
  for (const html of [expected.indexHtml, expected.cvHtml, expected.mobileHtml]) {
    assert.match(html, /manifest-src 'self'; worker-src 'self'/);
    assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
    assert.match(html, /rel="apple-touch-icon" href="\.\/assets\/pwa\/apple-touch-icon\.png"/);
  }
  const hashes = JSON.parse(expected.manifestJson).files;
  for (const file of ['manifest.webmanifest', 'sw.js', 'mobile.html']) assert.equal(hashes[file], sha(await read(file)));
});

function worker({ broken = null, network = true } = {}) {
  const listeners = new Map(), stores = new Map([['reference-atlas', new Map()], [prefix+'old', new Map()]]);
  const opened = [], requests = [], deleted = [];
  const cacheAPI = {
    async open(key) {
      opened.push(key);
      if (!stores.has(key)) stores.set(key, new Map());
      const store = stores.get(key);
      return { put: async (name, response) => store.set(String(name), response), match: async name => store.get(String(name)) };
    },
    async keys() { return [...stores.keys()]; },
    async delete(key) { deleted.push(key); return stores.delete(key); },
  };
  let claimed = 0;
  const self = { registration: { scope: site }, clients: { claim: async () => claimed++ }, addEventListener: (name, fn) => listeners.set(name, fn) };
  const ctx = { self, caches: cacheAPI, URL, Map, fetch: async (req, options) => {
    const url = String(req.url || req);
    requests.push({ url, options });
    if (!network || url.endsWith(broken ?? 'a-unique-unused-sentinel')) throw Error('offline or invalid integrity');
    return { ok: true, status: 200, redirected: false, url };
  } };
  runInNewContext(expected.workerJs, ctx);
  const life = async name => { let task; listeners.get(name)({ waitUntil: t => task = t }); return await task; };
  const fetchEvent = (url, { method = 'GET', mode = 'navigate', headers = [] } = {}) => {
    let task;
    listeners.get('fetch')({ request: { url, method, mode, headers: new Map(headers) }, respondWith: t => task = t });
    return task;
  };
  return { stores, opened, requests, deleted, life, fetchEvent, setNetwork: n => { network = n; }, claimed: () => claimed };
}

test('worker precaches only listed verified files, atomically declines a failed install, and isolates sibling caches', async () => {
  const pwa = worker();
  await pwa.life('install');
  const key = pwa.opened[0];
  const saved = pwa.stores.get(key);
  assert.ok(saved.size > 20);
  assert.ok(!saved.has(site+'version.json'));
  assert.ok(saved.has(site+'mobile.html'));
  for (const request of pwa.requests) {
    assert.ok(request.url.startsWith(site));
    assert.equal(request.options.redirect, 'error');
    const bytes = await read(request.url.slice(site.length));
    assert.equal(request.options.integrity, 'sha256-'+createHash('sha256').update(bytes).digest('base64'));
  }
  await pwa.life('activate');
  assert.deepEqual(pwa.deleted, [prefix+'old']);
  assert.ok(pwa.stores.has('reference-atlas'));
  assert.equal(pwa.claimed(), 1);
  const failure = worker({ broken: 'cv.html' });
  await assert.rejects(failure.life('install'));
  assert.ok(failure.stores.has(prefix+'old'));
  assert.ok(!failure.stores.has(failure.opened[0]));
});

test('only exact public pages/assets use the network-first fallback and versions stay network-only', async () => {
  const pwa = worker(); await pwa.life('install');
  const originalCount = pwa.requests.length;
  assert.equal((await pwa.fetchEvent(site+'?x=1')).url, site+'?x=1');
  assert.equal(pwa.requests.length, originalCount + 1);
  pwa.setNetwork(false);
  assert.equal((await pwa.fetchEvent(site+'?x=1')).url, site+'index.html');
  assert.equal((await pwa.fetchEvent(site+'cv.html')).url, site+'cv.html');
  assert.equal((await pwa.fetchEvent(site+'mobile.html?q=offline')).url, site+'mobile.html');
  assert.equal((await pwa.fetchEvent(site+'jeon-munjun-portfolio.pdf', { mode: 'cors' })).url, site+'jeon-munjun-portfolio.pdf');
  for (const [url, opts] of [
    [site+'version.json?_axp_check=1', {}], [site+'does-not-exist', {}],
    ['https://technoetic.github.io/reference-atlas/', {}], ['https://other.example/', {}],
    [site+'cv.html', { method: 'POST' }], [site+'cv.html', { headers: [['Authorization','test']] }],
    [site+'jeon-munjun-portfolio.pdf', { headers: [['Range','bytes=0-1']] }],
    [site+'assets/pwa/icon-192.png?x=1',{ mode:'cors' }],
  ]) assert.equal(pwa.fetchEvent(url, opts), undefined, url);
});
