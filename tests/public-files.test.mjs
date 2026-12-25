import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { APP_ROOT, computeBuildArtifacts, computeSitemap } from '../scripts/build.mjs';
import { SLIDE_IDS } from '../src/js/shared/routes.js';
// "npm test" reads only this folder. The parts of the browser test that need no browser belong to it as well.
import './browser/parts.test.mjs';

const read = async name => (await readFile(path.join(APP_ROOT, name), 'utf8')).replace(/\r\n/g, '\n');

test('sitemap.xml names the public pages with the day of their last change', async () => {
  const sitemap = await read('sitemap.xml');
  // A page that changed after the last build would get this text in place of its day.
  assert.equal(sitemap, await computeSitemap(await computeBuildArtifacts(), 'changed: run "npm run build"'));

  const site = 'https://technoetic.github.io/ax-portfolio/';
  const entries = [...sitemap.matchAll(/<loc>(.+)<\/loc>\n {4}<lastmod>(.+)<\/lastmod>/g)].map(([, address, day]) => [address, day]);
  assert.deepEqual(entries.map(([address]) => address), [site, `${site}cv.html`, `${site}jeon-munjun-portfolio.pdf`]);
  const tomorrow = Date.now() + 24 * 60 * 60 * 1000;
  for (const [address, day] of entries) {
    assert.match(day, /^\d{4}-\d\d-\d\d$/);
    assert.ok(Date.parse(day) > Date.parse('2026-01-01') && Date.parse(day) < tomorrow, `${address}: ${day}`);
    await access(path.join(APP_ROOT, address.slice(site.length) || 'index.html'));
  }
  assert.match(await read('index.html'), new RegExp(`<link rel="canonical" href="${site}">`));
});

test('the sitemap keeps a day until the content changes, and ignores the build id', async () => {
  const pages = await computeBuildArtifacts();
  const days = async change => [...(await computeSitemap({ ...pages, ...change }, '2030-01-01')).matchAll(/<lastmod>(.+)<\/lastmod>/g)].map(([, day]) => day === '2030-01-01');
  assert.deepEqual(await days({}), [false, false, false]);
  assert.deepEqual(await days({ cvHtml: `${pages.cvHtml}<!-- new -->` }), [false, true, false]);
  const next = 'axp-another';
  const renamed = html => html.replaceAll(pages.buildId, next);
  assert.deepEqual(await days({ buildId: next, indexHtml: renamed(pages.indexHtml), cvHtml: renamed(pages.cvHtml) }), [false, false, false]);
});

// The sitemap names the day of the PDF, so the build runs again after it. A build clears assets/dist, so the
// files of the published build come after the last build. The tests see the result of all of it.
test('the release command builds again after the PDF and then brings back the published files', async () => {
  const { scripts } = JSON.parse(await read('package.json'));
  assert.deepEqual(scripts.refresh.split(' && '), ['npm run build', 'npm run export:pdf', 'npm run build', 'npm run retain:assets', 'npm test']);
});

test('404.html works at any depth, stays out of search results and has the colours of the site', async () => {
  const [html, tokens] = [await read('404.html'), await read('src/css/tokens.css')];
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<h1>없는 주소입니다<\/h1>/);
  assert.doesNotMatch(html, /<script|\ssrc=|@import|url\(|rel="stylesheet"/, 'it needs no script and no other file');

  // A relative address would point to another place at every depth.
  const links = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href);
  assert.deepEqual(links, ['/ax-portfolio/', '/ax-portfolio/index.html#stools', '/ax-portfolio/cv.html']);
  for (const link of links) {
    const { pathname, hash } = new URL(link, 'https://technoetic.github.io');
    await access(path.join(APP_ROOT, pathname.slice('/ax-portfolio/'.length) || 'index.html'));
    if (hash) assert.ok(SLIDE_IDS.includes(hash.slice(1)));
  }

  const [, style] = /<style>([\s\S]+)<\/style>/.exec(html);
  const values = css => new Map([...css.matchAll(/^\s*(--[\w-]+):\s*(.+);$/gm)].map(([, name, value]) => [name, value]));
  const [own, site] = [values(style), values(tokens.slice(0, tokens.indexOf('@media')))];
  assert.ok(own.size >= 7);
  for (const [name, value] of own) assert.equal(value, site.get(name), name);
  for (const [, name] of style.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(own.has(name), name);
});
