// Independent browser profile: prove install metadata, scope, offline navigation and cached PDF.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chooseBrowser, startChrome } from './chrome.mjs';
import { startServer } from './server.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { values } = parseArgs({ options: { browser: { type: 'string' } } });
const server = await startServer({ root });
let page;
try {
  page = await startChrome({ command: chooseBrowser({ flag: values.browser, env: process.env }) });
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(server.url+'mobile.html');
  const report = await page.appManifest();
  assert.equal(report.errors.length, 0, JSON.stringify(report.errors));
  assert.equal(report.url, server.url+'manifest.webmanifest');
  const manifest = JSON.parse(report.data);
  assert.equal(manifest.display, 'standalone');
  const registration = await page.evaluate(async () => {
    await caches.open('reference-atlas-test');
    const ready = await Promise.race([navigator.serviceWorker.ready, new Promise((_, reject) => setTimeout(() => reject(Error('SW ready timed out')), 25000))]);
    for (let i=0; !navigator.serviceWorker.controller && i<100; i++) await new Promise(r => setTimeout(r,100));
    const keys = await caches.keys();
    const key = keys.find(k => k.startsWith('axp-pwa:/ax-portfolio/:'));
    return { scope: ready.scope, active: !!navigator.serviceWorker.controller, keys, cached: (await (await caches.open(key)).keys()).map(r=>r.url) };
  });
  assert.equal(registration.scope, server.url);
  assert.ok(registration.active);
  assert.ok(registration.keys.includes('reference-atlas-test'));
  assert.ok(registration.cached.includes(server.url+'cv.html'));
  assert.ok(registration.cached.includes(server.url+'mobile.html'));
  assert.ok(registration.cached.includes(server.url+'jeon-munjun-portfolio.pdf'));
  assert.ok(!registration.cached.includes(server.url+'version.json'));
  // Server really drops requests; offline success cannot come from an HTTP response.
  server.set({ offline: true });
  await page.goto(server.url+'mobile.html?offline=cards#s0');
  await page.media({ reducedMotion: 'reduce' });
  assert.ok(await page.evaluate(()=>document.documentElement.dataset.mobileUi==='true' && !document.getElementById('s0').hidden));
  const railTop = await page.evaluate(()=>document.getElementById('feature-rail').getBoundingClientRect().top);
  await page.touchSwipe({ x:335, y:Math.round(railTop+70), dx:-250, dy:0 });
  assert.ok(await page.evaluate(()=>document.getElementById('feature-rail').scrollLeft>100));
  await page.goto(server.url+'mobile.html?offline=1#sbqa');
  const deck = await page.evaluate(() => ({ build: document.body.dataset.buildId, title: document.title, slide: !!document.getElementById('sbqa'), hash: location.hash }));
  assert.ok(deck.build && deck.slide && deck.hash === '#sbqa', JSON.stringify(deck));
  // The installed app starts at the repository root; its cached entry must redirect to the cached mobile view.
  await page.evaluate(url=>{setTimeout(()=>location.assign(url),0);},server.url+'?offline=root#s0');
  let offlineRoot=false;
  for(let i=0;i<100;i++){
    try {offlineRoot=await page.evaluate(()=>location.pathname.endsWith('/mobile.html')&&new URL(location.href).searchParams.get('offline')==='root'&&document.documentElement?.dataset.mobileUi==='true'&&!document.getElementById('s0')?.hidden);}
    catch{/* intermediate navigation */}
    if(offlineRoot)break;
    await page.wait(60);
  }
  assert.ok(offlineRoot,'offline root must open the independent mobile page');
  await page.goto(server.url+'cv.html#projects');
  const cv = await page.evaluate(async () => {
    const pdf = await fetch('jeon-munjun-portfolio.pdf');
    let fresh = true;
    try { await fetch('version.json?_axp_check=offline', { cache:'no-store' }); } catch { fresh = false; }
    return { build: document.body.dataset.buildId, main: !!document.getElementById('main'), hash:location.hash, pdf: (await pdf.text()).startsWith('%PDF-'), fresh };
  });
  assert.ok(cv.build && cv.main && cv.hash === '#projects' && cv.pdf && !cv.fresh, JSON.stringify(cv));
  assert.equal(cv.build, deck.build);
  server.set({ offline: false });
  await page.goto(server.url+'mobile.html#s0');
  const online = await page.evaluate(async () => {
    const missing = await fetch('not-a-real-resource');
    return { version: (await (await fetch('version.json?_axp_check=online', { cache:'no-store' })).json()).buildId, status: missing.status };
  });
  assert.equal(online.version, deck.build);
  assert.equal(online.status, 404);
  console.log(page.version+': manifest, scope, '+registration.cached.length+' cached files, offline mobile swipe/detail/CV/PDF and fresh version/404 checks passed');
} finally {
  await page?.close();
  await server.close();
}
