import assert from 'node:assert/strict';
import test from 'node:test';
import { DeckScreen } from '../src/js/screens/deck-screen.js';
import { SLIDE_IDS } from '../src/js/shared/routes.js';

class NodeStub extends EventTarget {
  constructor(id = '') {
    super();
    this.id = id;
    this.dataset = {};
    this.style = {};
    this.children = [];
    const tokens = new Set();
    this.classList = {
      contains: value => tokens.has(value),
      add: (...values) => values.forEach(value => tokens.add(value)),
      remove: (...values) => values.forEach(value => tokens.delete(value)),
      toggle: (value, active) => active ? tokens.add(value) : tokens.delete(value),
    };
  }
  querySelector() { return null; }
  contains(node) { return this === node || this.children.includes(node); }
  replaceChildren(...children) { this.children = children; }
  appendChild(child) { this.children.push(child); }
  setAttribute(name, value) { this[name] = String(value); }
  removeAttribute(name) { delete this[name]; }
  focus() { this.focused = true; }
  emit(name, data = {}) {
    return this.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), data));
  }
}

const settle = () => new Promise(resolve => setImmediate(resolve));

function setup(t, { hash = '#s0', mobile = true } = {}) {
  const window = Object.assign(new EventTarget(), { emit: NodeStub.prototype.emit });
  const root = new NodeStub();
  const query = Object.assign(new NodeStub(), { matches: mobile });
  const frames = new Set();
  const entries = [];
  const checks = [];
  const controls = Object.fromEntries(['section-select', 'section-status', 'counter', 'progress', 'dots', 'prev', 'next']
    .map(id => [id, new NodeStub(id)]));
  const slides = SLIDE_IDS.map((id, index) => {
    const slide = new NodeStub(id);
    slide.dataset = { title: id, group: index < 5 ? 'one' : 'two' };
    slide.getBoundingClientRect = () => ({ top: 116 + index * 1000 - window.scrollY, height: 1000 });
    return slide;
  });
  Object.assign(window, {
    innerWidth: 390, innerHeight: 800, scrollY: 0,
    scrollTo({ top }) { this.scrollY = top; this.emit('scroll'); },
    matchMedia: media => media === '(max-width: 760px)' ? query : Object.assign(new NodeStub(), { matches: true }),
    requestAnimationFrame(fn) { frames.add(fn); return fn; },
    cancelAnimationFrame(fn) { frames.delete(fn); },
    clearTimeout,
  });
  Object.assign(root, {
    documentElement: Object.assign(new NodeStub(), { scrollHeight: 116 + slides.length * 1000 + 76 }),
    defaultView: window,
    body: new NodeStub(),
    querySelectorAll: selector => selector === '#deck > .slide' ? slides : [],
    querySelector: selector => selector === '.site-header' ? { getBoundingClientRect: () => ({ bottom: 116 }) } : null,
    getElementById: id => controls[id] ?? slides.find(slide => slide.id === id),
    createElement: tag => new NodeStub(tag),
  });
  const location = new URL('https://example.org/work/?retained=1' + hash);
  const history = {
    state: { retained: true }, scrollRestoration: 'auto',
    replaceState(state, title, url) {
      this.state = state;
      if (url !== undefined) location.href = new URL(url, location.href).href;
    },
    pushState(state, title, url) {
      entries.push({ href: location.href, state: this.state });
      this.replaceState(state, title, url);
    },
    back() {
      const entry = entries.pop();
      this.replaceState(entry.state, '', entry.href);
      window.emit('popstate');
      window.emit('hashchange');
    },
  };
  const version = {
    async navigation(target, read) {
      checks.push(target);
      return { kind: read().dirty || read().saving ? 'protect' : 'spa' };
    },
    async refresh() {},
  };
  const Option = class { constructor(text, value) { Object.assign(this, { text, value }); } };
  const originals = new Map();
  let deck;
  t.after(() => {
    try { deck?.dispose(); }
    finally {
      for (const [key, descriptor] of originals) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    }
  });
  for (const [key, value] of Object.entries({ window, history, location, Option, Element: NodeStub })) {
    originals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    globalThis[key] = value;
  }
  const frame = () => {
    for (const fn of [...frames]) { frames.delete(fn); fn(); }
  };
  deck = new DeckScreen({ root, version, reducedMotion: true });
  deck.mount();
  frame();
  return { deck, window, root, history, location, controls, slides, entries, checks, query, frame, frames };
}

test('mobile deep links and legacy hashes open below the header and leave neighbors enabled', t => {
  const { deck, controls, slides, window, location, checks, entries } = setup(t, { hash: '#spr' });
  const nav = controls['section-select'];
  assert.deepEqual(nav.children.map(group => group.label), ['one', 'two']);
  assert.deepEqual(nav.children.flatMap(group => group.children.map(option => option.value)), SLIDE_IDS);
  assert.equal(location.hash, '#sdr');
  assert.equal(location.search, '?retained=1');
  assert.equal(nav.value, 'sdr');
  assert.equal(window.scrollY, SLIDE_IDS.indexOf('sdr') * 1000);
  assert.equal(slides[deck.currentIndex].classList.contains('active'), true);
  assert.ok(slides.every(slide => !slide.inert && slide['aria-hidden'] === 'false'));
  assert.equal(checks.length, 0);
  assert.equal(entries.length, 0);
});

test('scroll updates chapter controls once per frame without changing focus, checking builds or pushing history', t => {
  const { window, root, controls, slides, location, checks, frames, entries, frame, deck } = setup(t);
  const input = root.activeElement = { value: 'unsaved draft' };
  slides[0].appendChild(input);
  deck.setEditState({ dirty: true });
  window.scrollTo({ top: 600 });
  window.scrollTo({ top: 6400 });
  assert.equal(frames.size, 1);
  frame();
  assert.equal(controls['section-select'].value, 'spgt');
  assert.equal(controls.counter.textContent, '07 / 21');
  assert.equal(controls.dots.children[6]['aria-current'], 'step');
  assert.equal(location.hash, '#spgt');
  assert.equal(entries.length, 0);
  assert.equal(checks.length, 0);
  assert.equal(slides.filter(slide => slide.classList.contains('active')).length, 1);
  assert.equal(slides[6].focused, undefined);
  assert.equal(input.value, 'unsaved draft');
  assert.equal(deck.readEditState().dirty, true);
  window.scrollTo({ top: root.documentElement.scrollHeight - window.innerHeight });
  frame();
  assert.equal(location.hash, '#s8');
  assert.equal(controls.next.disabled, true);
});

test('a reflow within mobile keeps the chapter and its last reading position', t => {
  const { slides, window, frame, location, entries } = setup(t, { hash: '#sdhis' });
  window.scrollTo({ top: 1060 });
  frame();
  slides[1].getBoundingClientRect = () => ({ top: 1420 - window.scrollY, height: 740 });
  window.innerWidth = 760;
  window.emit('resize');
  frame();
  frame();
  assert.equal(location.hash, '#sdhis');
  assert.equal(slides[1].getBoundingClientRect().top, 56);
  assert.equal(entries.length, 0);
});

test('explicit chapter navigation preserves the reading offset on back and ignores duplicate hashchange', async t => {
  const { controls, history, entries, window, location, checks, frame } = setup(t);
  window.scrollTo({ top: 5250 });
  frame();
  controls['section-select'].value = 'sref';
  controls['section-select'].emit('change');
  await settle();
  frame();
  assert.equal(window.scrollY, 8000);
  assert.equal(location.hash, '#sref');
  assert.equal(controls.counter.textContent, '09 / 21');
  assert.equal(entries.length, 1);
  history.back();
  await settle();
  frame();
  assert.equal(location.hash, '#spg');
  assert.equal(controls['section-select'].value, 'spg');
  assert.equal(window.scrollY, 5250);
  assert.equal(history.state.retained, true);
  assert.equal(checks.length, 2);
});

for (const { resize, offset, height, viewport } of [
  { resize: 'shorter chapter', offset: 900, height: 600, viewport: 800 },
  { resize: 'shorter viewport', offset: -100, height: 1200, viewport: 356 },
]) {
  test('back stays in the bookmarked chapter after reflow to a ' + resize, async t => {
    const { deck, controls, slides, root, history, window, location, frame } = setup(t);
    function layout(size) {
      slides.forEach((slide, index) => {
        slide.getBoundingClientRect = () => ({ top: 116 + index * size - window.scrollY, height: size });
      });
      root.documentElement.scrollHeight = 116 + slides.length * size + 76;
    }
    layout(1200);
    window.scrollTo({ top: SLIDE_IDS.indexOf('sdr') * 1200 + offset });
    frame();
    assert.equal(location.hash, '#sdr');
    await deck.navigateToIndex(SLIDE_IDS.indexOf('sref'));
    frame();
    layout(height);
    window.innerHeight = viewport;
    window.scrollTo({ top: SLIDE_IDS.indexOf('sref') * height });
    window.emit('resize');
    frame();
    assert.equal(location.hash, '#sref');
    history.back();
    await settle();
    // Browsers deliver scroll after the history handler has completed.
    window.emit('scroll');
    frame();
    assert.equal(location.hash, '#sdr');
    assert.equal(controls['section-select'].value, 'sdr');
    assert.equal(slides[deck.currentIndex].id, 'sdr');
  });
}

test('mobile native scrolling and reduced-motion keyboard navigation preserve the save guard', async t => {
  const { deck, window, controls, checks, location } = setup(t);
  for (const key of ['PageUp', 'PageDown', ' ']) assert.equal(window.emit('keydown', { key }), true);
  window.emit('wheel', { deltaX: 0, deltaY: 600 });
  assert.equal(checks.length, 0);
  deck.setEditState({ saving: true });
  controls['section-select'].value = 'sxc';
  controls['section-select'].emit('change');
  await settle();
  assert.equal(controls['section-select'].value, 's0');
  location.hash = '#sav';
  window.emit('hashchange');
  await settle();
  assert.equal(window.scrollY, 0);
  assert.equal(location.hash, '#s0');
  deck.setEditState({ saving: false });
  assert.equal(window.emit('keydown', { key: 'ArrowRight' }), false);
  await settle();
  assert.equal(location.hash, '#sdhis');
  assert.equal(window.scrollY, 1000);
});

test('crossing 760px restores the current desktop slide and cancels pending scroll work on disposal', async t => {
  const { deck, slides, query, window, history, frames, frame, location } = setup(t, { hash: '#sav', mobile: false });
  assert.equal(slides.filter(slide => !slide.inert).length, 1);
  assert.equal(window.scrollY, 0);
  query.emit('change', { matches: true });
  frame();
  assert.equal(window.scrollY, 2000);
  assert.ok(slides.every(slide => !slide.inert));
  assert.equal(history.scrollRestoration, 'manual');
  query.emit('change', { matches: false });
  assert.equal(slides.filter(slide => !slide.inert).length, 1);
  assert.equal(slides[2]['aria-hidden'], 'false');
  assert.equal(history.scrollRestoration, 'auto');
  await deck.navigateToIndex(3);
  assert.equal(location.hash, '#sdr');
  assert.equal(slides[3].inert, false);
  query.emit('change', { matches: true });
  assert.equal(frames.size, 1);
  deck.dispose();
  assert.equal(history.scrollRestoration, 'auto');
  assert.equal(frames.size, 0);
  window.scrollTo({ top: 0 });
  assert.equal(frames.size, 0);
});
