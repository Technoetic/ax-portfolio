import test from 'node:test';
import assert from 'node:assert/strict';
import { APPENDIX_SLIDE_IDS, LEGACY_SLIDE_ALIASES, parseSlideHash, SLIDE_IDS } from '../src/js/shared/routes.js';
import { mountShareLink } from '../src/js/shared/share-link.js';

const published = 'https://technoetic.github.io/ax-portfolio/';
const settle = () => new Promise(resolve => setImmediate(resolve));

function setup(t, writeText) {
  const button = Object.assign(new EventTarget(), { textContent: '링크 복사' });
  const status = { textContent: '', setAttribute(key, value) { this[key] = value; } };
  const writes = [], prompts = [], timers = new Map();
  const win = {
    location: new URL('https://preview.example/work/index.html?_axp=temporary&extra=1#spr'),
    navigator: { clipboard: { writeText: writeText ?? (url => writes.push(url)) } },
    prompt(message, link) { prompts.push(link); },
    setTimeout(callback, delay) { timers.set(callback, delay); return callback; },
    clearTimeout(callback) { timers.delete(callback); },
  };
  const root = {
    defaultView: win,
    active: { id: 'sref' },
    canonical: { href: published + '?source=build#old' },
    getElementById: id => ({ 'share-link': button, 'share-status': status })[id],
    querySelector(selector) {
      if (selector === '#deck > .slide.active') return this.active;
      if (selector === 'link[rel="canonical"]') return this.canonical;
      return null;
    },
  };
  const dispose = mountShareLink(root);
  t.after(dispose);
  async function click() {
    button.dispatchEvent(new Event('click'));
    await settle();
  }
  return { root, win, writes, prompts, timers, button, status, click, dispose };
}

test('copy uses the active section, strips query values, and restores the label after polite feedback', async t => {
  const { root, writes, prompts, timers, button, status, click } = setup(t);
  await click();
  assert.deepEqual(writes, [published + '#sref']);
  assert.deepEqual(prompts, []);
  assert.equal(button.textContent, '복사 완료');
  assert.equal(status['aria-live'], 'polite');
  assert.match(status.textContent, /복사했습니다/);
  root.active.id = 's0';
  await click();
  assert.equal(writes[1], published + '#s0');
  assert.equal(timers.size, 1);
  const [[reset, delay]] = timers;
  assert.ok(delay > 0 && delay <= 3000);
  reset();
  assert.equal(button.textContent, '링크 복사');
  assert.equal(status.textContent, '');
});

for (const mode of ['denied', 'unavailable']) {
  test('a manual copy prompt replaces success feedback when clipboard access is ' + mode, async t => {
    const { win, prompts, timers, button, status, click } = setup(t, async () => { throw new Error('Denied'); });
    if (mode === 'unavailable') delete win.navigator.clipboard;
    await click();
    assert.deepEqual(prompts, [published + '#sref']);
    assert.equal(button.textContent, '링크 복사');
    assert.match(status.textContent, /직접 복사/);
    assert.equal(timers.size, 0);
  });
}

test('a missing active slide resolves a legacy bookmark without leaking the preview URL', async t => {
  const { root, win, writes, click } = setup(t);
  root.canonical = root.active = null;
  await click();
  assert.deepEqual(writes, [published + '#sdr']);
  const addresses = { ...LEGACY_SLIDE_ALIASES, stools: 'stools', snaver: 'snaver', 'no-such-slide': 's0' };
  for (const [hash, id] of Object.entries(addresses)) {
    win.location.hash = '#' + hash;
    await click();
    assert.equal(writes.at(-1), published + '#' + id);
  }
});

test('the copied link of every slide opens that slide again, in the main flow and in the appendix', async t => {
  const { root, writes, click } = setup(t);
  assert.ok(APPENDIX_SLIDE_IDS.length > 0);
  for (const id of SLIDE_IDS) {
    root.active = { id };
    await click();
    const copied = new URL(writes.at(-1));
    assert.equal(copied.href, published + '#' + id);
    assert.deepEqual(parseSlideHash(copied.hash), { id, aliased: false, unknown: false, hadHash: true });
  }
});

test('stale and disposed clipboard requests cannot open an unrelated prompt', async t => {
  const rejects = [];
  const { click, prompts, dispose } = setup(t, () => new Promise((resolve, reject) => rejects.push(reject)));
  await click();
  await click();
  rejects[0](new Error('Old request'));
  await settle();
  dispose();
  rejects[1](new Error('Disposed'));
  await click();
  assert.equal(rejects.length, 2);
  assert.deepEqual(prompts, []);
});
