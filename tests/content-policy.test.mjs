import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { APP_ROOT } from '../scripts/build.mjs';

const read = async name => (await readFile(path.join(APP_ROOT, name), 'utf8')).replace(/\r\n/g, '\n');
const inlineScripts = html => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => code);
const policyOf = html => new Map(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html)[1].split('; ')
  .map(rule => rule.split(' ')).map(([name, ...sources]) => [name, sources]));

test('each page allows only its own scripts and the places it really loads from', async () => {
  for (const name of ['index.html', 'cv.html', 'mobile.html', '404.html', 'reference-atlas.html']) {
    const html = await read(name);
    const policy = policyOf(html);
    assert.ok(html.indexOf('<meta http-equiv="Content-Security-Policy"') < html.search(/<(?:script|style|link)\b/), `${name}: the policy has to come first`);
    for (const rule of ['default-src', 'base-uri', 'form-action']) assert.deepEqual(policy.get(rule), ["'none'"], `${name} ${rule}`);

    // A browser refuses an inline script that is not named here, and each name has to belong to a script of this page.
    const scripts = policy.get('script-src') ?? [];
    const hashes = inlineScripts(html).map(code => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
    assert.deepEqual(scripts.filter(source => source !== "'self'").sort(), hashes.sort(), name);
    assert.equal(scripts.includes("'self'"), /<script [^>]*\bsrc="\.\//.test(html), name);

    const tags = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/g, '').match(/<[a-z][^>]*>/g);
    assert.deepEqual(tags.filter(tag => /\son[a-z]+\s*=/.test(tag)), [], `${name}: a handler inside a tag would never run`);
    for (const [, address] of html.matchAll(/<link [^>]*rel="stylesheet"[^>]*href="(https:[^"]+)"/g)) {
      const { origin } = new URL(address);
      for (const rule of ['style-src', 'font-src']) assert.ok(policy.get(rule).includes(origin), `${name}: ${rule} ${origin}`);
    }
    for (const [, address] of html.matchAll(/<img [^>]*src="([^"]+)"/g)) assert.doesNotMatch(address, /^(?:https?:)?\/\//, `${name}: ${address}`);
  }
});

test('the web font becomes a screen style as soon as it has arrived', async () => {
  const html = await read('index.html');
  assert.match(html, /<link id="web-font" rel="stylesheet" media="print" /);
  const listeners = {};
  const document = { documentElement: { dataset: {} }, addEventListener: (type, run, options) => { listeners[type] = { run, options }; } };
  runInNewContext(inlineScripts(html)[0], { document, location: { hash: '' } });
  // A load event does not bubble, so the document sees it only on its way down.
  assert.equal(listeners.load.options, true);
  const [font, other] = [{ id: 'web-font', media: 'print' }, { id: '', media: 'print' }];
  for (const target of [font, other]) listeners.load.run({ target });
  assert.deepEqual([font.media, other.media], ['all', 'print']);
});
