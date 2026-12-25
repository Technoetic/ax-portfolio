import assert from 'node:assert/strict';
import test from 'node:test';
import { DeckScreen } from '../src/js/screens/deck-screen.js';
import { FLOW_WIDTH } from '../src/js/shared/reading-flow.js';
import { APPENDIX_SLIDE_IDS, MAIN_SLIDE_IDS, SLIDE_IDS } from '../src/js/shared/routes.js';

const DEPLOYED = 'axp-build-b00001';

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
  emit(name, data = {}) {
    return this.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), data));
  }
}

const settle = () => new Promise(resolve => setImmediate(resolve));

function setup(t, { hash = '#s0', width = 390 } = {}) {
  const window = Object.assign(new EventTarget(), { emit: NodeStub.prototype.emit });
  // The scrolling of a slide does not bubble. Only a listener for the capture phase gets it on the window.
  window.addEventListener = (type, listener, options) => EventTarget.prototype.addEventListener.call(window, type,
    event => { if (!event.inside || options?.capture) listener(event); }, options);
  const root = new NodeStub();
  const query = new NodeStub();
  const asked = [];
  const matches = media => {
    const [, limit] = /^\(max-width: (\d+)px\)$/.exec(media) ?? [];
    return limit === undefined || window.innerWidth <= Number(limit);
  };
  const frames = new Set();
  const entries = [];
  const checks = [];
  const replaced = [];
  const layout = { size: 1000 };
  const controls = Object.fromEntries(['section-select', 'section-status', 'counter', 'progress', 'dots', 'prev', 'next', 'update-status']
    .map(id => [id, new NodeStub(id)]));
  const html = new NodeStub();
  // The style sheet displays only the part that the deck has named on the root element.
  const displayed = () => slides.filter(slide => (slide.dataset.part ?? 'main') === html.dataset.part);
  const slides = SLIDE_IDS.map(id => {
    const slide = new NodeStub(id);
    slide.dataset = { title: id, ...(APPENDIX_SLIDE_IDS.includes(id) ? { group: 'two', part: 'appendix' } : { group: 'one' }) };
    slide.getBoundingClientRect = () => {
      const index = displayed().indexOf(slide);
      return index < 0 ? { top: 0, height: 0 } : { top: 116 + index * layout.size - window.scrollY, height: layout.size };
    };
    return slide;
  });
  Object.defineProperty(html, 'scrollHeight', { get: () => 116 + displayed().length * layout.size + 76 });
  let scrollY = 0;
  Object.defineProperty(window, 'scrollY', {
    // A document that has become shorter pulls the position up to its new end.
    get: () => scrollY = Math.max(0, Math.min(scrollY, html.scrollHeight - window.innerHeight)),
  });
  Object.assign(window, {
    innerWidth: width, innerHeight: 800,
    scrollTo({ top }) { scrollY = top; this.emit('scroll'); },
    matchMedia(media) {
      if (!media.includes('width')) return Object.assign(new NodeStub(), { matches: true });
      asked.push(media);
      return Object.defineProperty(query, 'matches', { get: () => matches(media) });
    },
    requestAnimationFrame(fn) { frames.add(fn); return fn; },
    cancelAnimationFrame(fn) { frames.delete(fn); },
    clearTimeout,
  });
  Object.assign(root, {
    documentElement: html,
    defaultView: window,
    body: new NodeStub(),
    querySelectorAll: selector => selector === '#deck > .slide' ? slides : [],
    activeElement: null,
    querySelector: selector => selector === '.site-header' ? { getBoundingClientRect: () => ({ bottom: 116 }) } : null,
    getElementById: id => controls[id] ?? slides.find(slide => slide.id === id),
    createElement: tag => new NodeStub(tag),
  });
  for (const node of [...slides, ...Object.values(controls)]) node.focus = () => { root.activeElement = node; };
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
    pendingBuild: null,
    answered: null,
    async navigation(target, read) {
      checks.push(target);
      await version.answered;
      const kind = read().dirty || read().saving ? 'protect' : version.pendingBuild ? 'reload' : 'spa';
      return { kind, buildId: version.pendingBuild };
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
  const choose = id => {
    controls['section-select'].value = id;
    controls['section-select'].emit('change');
  };
  // As in a browser: the resize event first, then the report of a query that has changed, then the frame.
  const resize = width => {
    const before = query.matches;
    window.innerWidth = width;
    window.emit('resize');
    if (query.matches !== before) query.emit('change', { matches: query.matches });
    frame();
  };
  // Where each reload leads, without the random rest of the parameter.
  const reloads = () => replaced.map(href => href.replace(/(_axp=axp-build-\w+)-[^#]+/, '$1'));
  deck = new DeckScreen({ root, version, reducedMotion: true, replace: url => replaced.push(url) });
  deck.mount();
  frame();
  return {
    deck, window, root, history, location, controls, slides, entries, checks, query, frame, frames,
    layout, version, choose, reloads, resize, asked,
  };
}

test('mobile deep links and legacy hashes open below the header and leave neighbors enabled', t => {
  const { deck, root, controls, slides, window, location, checks, entries } = setup(t, { hash: '#spr' });
  const nav = controls['section-select'];
  assert.deepEqual(nav.children.map(group => group.label), ['one', 'two']);
  assert.deepEqual(nav.children.flatMap(group => group.children.map(option => option.value)), SLIDE_IDS);
  assert.equal(location.hash, '#sdr');
  assert.equal(location.search, '?retained=1');
  assert.equal(nav.value, 'sdr');
  assert.equal(root.documentElement.dataset.part, 'appendix');
  assert.equal(controls.counter.textContent, '부록 02 / 10');
  assert.equal(window.scrollY, 1000, 'the hidden part takes no room above the slide');
  assert.equal(slides[deck.currentIndex].id, 'sdr');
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
  window.scrollTo({ top: 4400 });
  assert.equal(frames.size, 1);
  frame();
  assert.equal(controls['section-select'].value, 'spgt');
  assert.equal(controls.counter.textContent, '05 / 13');
  assert.equal(controls.dots.children[4]['aria-current'], 'step');
  assert.equal(location.hash, '#spgt');
  assert.equal(entries.length, 0);
  assert.equal(checks.length, 0);
  assert.equal(slides.filter(slide => slide.classList.contains('active')).length, 1);
  assert.equal(root.activeElement, input);
  assert.equal(input.value, 'unsaved draft');
  assert.equal(deck.readEditState().dirty, true);
  window.scrollTo({ top: root.documentElement.scrollHeight - window.innerHeight });
  frame();
  assert.equal(location.hash, '#s8');
  assert.equal(controls.next.disabled, true);
});

for (const { part, ids, last } of [
  { part: 'main', ids: MAIN_SLIDE_IDS, last: '13 / 13' },
  { part: 'appendix', ids: APPENDIX_SLIDE_IDS, last: '부록 10 / 10' },
]) {
  test(`scrolling reads the ${part} part from its first slide to its last one and stays inside it`, t => {
    const { window, root, controls, location, checks, entries, frame } = setup(t, { hash: '#' + ids[0] });
    const read = [];
    for (let top = 0; top <= root.documentElement.scrollHeight - window.innerHeight; top += 250) {
      window.scrollTo({ top });
      frame();
      assert.equal(root.documentElement.dataset.part, part);
      assert.equal(controls['section-select'].value, location.hash.slice(1));
      if (read.at(-1) !== location.hash.slice(1)) read.push(location.hash.slice(1));
    }
    assert.deepEqual(read, ids);
    assert.equal(controls.counter.textContent, last);
    assert.equal(controls.next.disabled, true);
    window.scrollTo({ top: 0 });
    frame();
    assert.equal(location.hash, '#' + ids[0]);
    assert.equal(controls.prev.disabled, true);
    assert.equal(checks.length, 0);
    assert.equal(entries.length, 0);
  });
}

// The style sheet hides the other part with display: none. The focus would fall back to the page.
test('the focus leaves the part that a phone hides, and stays in a chapter that is still there', async t => {
  const { deck, root, slides, controls, history, window, location, frame } = setup(t, { hash: '#stools' });
  const slide = id => slides[SLIDE_IDS.indexOf(id)];
  const link = new NodeStub('link');
  slide('stools').appendChild(link);
  root.activeElement = link;
  window.emit('keydown', { key: 'ArrowRight' });
  assert.equal(location.hash, '#stut');
  assert.equal(root.activeElement, link);
  await deck.navigateToIndex(SLIDE_IDS.indexOf('sxc'));
  assert.equal(root.activeElement, slide('sxc'));
  history.back();
  await settle();
  assert.equal(location.hash, '#stut');
  assert.equal(root.activeElement, slide('stut'), 'back from a tool');
  controls['section-select'].focus();
  await deck.navigateToIndex(SLIDE_IDS.indexOf('sxc'));
  assert.equal(root.activeElement, controls['section-select'], 'the header is there in both parts');

  await deck.navigateToIndex(SLIDE_IDS.indexOf('s7'));
  controls.next.focus();
  window.scrollTo({ top: root.documentElement.scrollHeight });
  frame();
  assert.equal(location.hash, '#s8');
  assert.equal(controls.next.disabled, true);
  assert.equal(root.activeElement, controls.next, 'reading never moves the focus');
  await deck.navigateToIndex(SLIDE_IDS.indexOf('s7'));
  controls.next.emit('click', { detail: 0 });
  assert.equal(location.hash, '#s8');
  assert.equal(root.activeElement, slide('s8'), 'a press that switches the button off does');
});

test('a window that becomes wide hands the focus of a chapter that it closes to the current one', t => {
  const { root, slides, resize, window, frame, location } = setup(t, { hash: '#s3' });
  const link = new NodeStub('link');
  slides[2].appendChild(link);
  root.activeElement = link;
  window.scrollTo({ top: 3000 });
  frame();
  assert.equal(location.hash, '#scv');
  assert.equal(root.activeElement, link);
  resize(1440);
  assert.equal(slides[2].inert, true);
  assert.equal(root.activeElement, slides[3]);
});

for (const width of [760, 768, FLOW_WIDTH]) test(`a reflow to ${width}px keeps the chapter and its last reading position`, t => {
  const { slides, window, frame, location, entries } = setup(t, { hash: '#sdhis' });
  window.scrollTo({ top: 1060 });
  frame();
  slides[1].getBoundingClientRect = () => ({ top: 1420 - window.scrollY, height: 740 });
  window.innerWidth = width;
  window.emit('resize');
  frame();
  frame();
  assert.equal(location.hash, '#sdhis');
  assert.equal(slides[1].getBoundingClientRect().top, 56);
  assert.equal(entries.length, 0);
});

for (const { from, top } of [{ from: 'sbqa', top: 5250 }, { from: 's7', top: 11250 }]) {
  test(`explicit chapter navigation from ${from} preserves the reading offset on back and ignores duplicate hashchange`, async t => {
    const { root, controls, history, entries, window, location, checks, frame, choose } = setup(t);
    window.scrollTo({ top });
    frame();
    assert.equal(location.hash, '#' + from);
    choose('sref');
    assert.equal(location.hash, '#sref', 'the move does not wait for the version');
    await settle();
    frame();
    assert.equal(window.scrollY, 4000);
    assert.equal(root.documentElement.dataset.part, 'appendix');
    assert.equal(controls.counter.textContent, '부록 05 / 10');
    assert.equal(entries.length, 1);
    history.back();
    await settle();
    frame();
    assert.equal(location.hash, '#' + from);
    assert.equal(controls['section-select'].value, from);
    assert.equal(root.documentElement.dataset.part, 'main');
    assert.equal(window.scrollY, top);
    assert.equal(history.state.retained, true);
    assert.equal(checks.length, 2);
  });
}

for (const { resize, offset, height, viewport } of [
  { resize: 'shorter chapter', offset: 900, height: 600, viewport: 800 },
  { resize: 'shorter viewport', offset: -100, height: 1200, viewport: 356 },
]) {
  test('back stays in the bookmarked chapter after reflow to a ' + resize, async t => {
    const { deck, controls, slides, history, window, location, frame, layout } = setup(t, { hash: '#sav' });
    layout.size = 1200;
    window.scrollTo({ top: APPENDIX_SLIDE_IDS.indexOf('sdr') * layout.size + offset });
    frame();
    assert.equal(location.hash, '#sdr');
    await deck.navigateToIndex(SLIDE_IDS.indexOf('sref'));
    frame();
    layout.size = height;
    window.innerHeight = viewport;
    window.scrollTo({ top: APPENDIX_SLIDE_IDS.indexOf('sref') * layout.size });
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

test('mobile native scrolling stays native, and an unsaved input stops only the reload', async t => {
  const { deck, window, controls, checks, location, version, choose, reloads } = setup(t);
  for (const key of ['PageUp', 'PageDown', 'ArrowDown', 'ArrowUp', ' ']) assert.equal(window.emit('keydown', { key }), true);
  assert.equal(window.emit('keydown', { key: 'Home' }), true, 'the first chapter is open, so the browser scrolls to its start');
  assert.equal(window.emit('wheel', { deltaX: 0, deltaY: 600 }), true);
  window.emit('touchstart', { touches: [{ clientX: 300, clientY: 100 }] });
  window.emit('touchend', { touches: [], changedTouches: [{ clientX: 100, clientY: 100 }] });
  assert.equal(location.hash, '#s0');
  assert.equal(checks.length, 0);
  version.pendingBuild = DEPLOYED;
  deck.setEditState({ saving: true });
  choose('sxc');
  assert.equal(location.hash, '#sxc');
  assert.equal(window.scrollY, 2000);
  await settle();
  location.hash = '#sav';
  window.emit('hashchange');
  assert.equal(controls['section-select'].value, 'sav');
  assert.equal(window.scrollY, 0);
  await settle();
  assert.equal(checks.length, 2);
  assert.deepEqual(reloads(), []);
  assert.match(controls['update-status'].textContent, /입력한 값이 사라지지 않게/);
  deck.setEditState({ saving: false });
  assert.equal(window.emit('keydown', { key: 'ArrowRight' }), false);
  assert.equal(location.hash, '#sdr');
  assert.equal(window.scrollY, 1000);
  await settle();
  assert.deepEqual(reloads(), [`https://example.org/work/?retained=1&_axp=${DEPLOYED}#sdr`]);
});

for (const { name, act, loads } of [
  { name: 'the scrolling of the move itself', act: () => {}, loads: true },
  { name: 'reading on without a touch event, as with a screen reader', act: ({ window }) => window.scrollTo({ top: 5100 }) },
  { name: 'a touch', act: ({ window }) => window.emit('touchstart', { touches: [{ clientX: 100, clientY: 100 }] }) },
]) {
  test(`${name} ${loads ? 'does not keep' : 'keeps'} an open phone page from loading a new deployment`, async t => {
    const phone = setup(t);
    const { controls, location, version, frame, choose, reloads } = phone;
    let answer;
    version.answered = new Promise(resolve => { answer = resolve; });
    version.pendingBuild = DEPLOYED;
    choose('spgt');
    frame();
    act(phone);
    frame();
    const { hash } = location;
    answer();
    await settle();
    assert.deepEqual(reloads(), loads ? [`https://example.org/work/?retained=1&_axp=${DEPLOYED}#spgt`] : []);
    if (loads) return;
    assert.equal(location.hash, hash, 'the reader stays where the reading has led');
    assert.match(controls['update-status'].textContent, /다음 슬라이드로 이동하면 적용합니다/);
    choose('s6');
    await settle();
    assert.deepEqual(reloads(), [`https://example.org/work/?retained=1&_axp=${DEPLOYED}#s6`]);
  });
}

for (const width of [390, 761, 768, 1024, FLOW_WIDTH, FLOW_WIDTH + 1, 1440]) {
  const flows = width <= 1050;
  test(`a window of ${width}px ${flows ? 'reads all chapters in one page' : 'shows one slide at a time'}`, async t => {
    const { deck, slides, window, history, location, checks, frame, choose, asked } = setup(t, { hash: '#sdhis', width });
    assert.deepEqual(asked, ['(max-width: 1050px)'], 'one question for the reading mode');
    assert.equal(slides.filter(slide => slide.inert).length, flows ? 0 : SLIDE_IDS.length - 1);
    assert.equal(history.scrollRestoration, flows ? 'manual' : 'auto');
    assert.equal(window.scrollY, flows ? 1000 : 0);
    window.scrollTo({ top: 2050 });
    frame();
    assert.equal(location.hash, flows ? '#s3' : '#sdhis');
    // The browser scrolls the page. Only the deck with single slides handles the wheel, a swipe and the keys.
    window.emit('touchstart', { touches: [{ clientX: 300, clientY: 100 }] });
    window.emit('touchend', { touches: [], changedTouches: [{ clientX: 100, clientY: 100 }] });
    assert.equal(location.hash, '#s3');
    if (flows) assert.equal(window.emit('keydown', { key: ' ' }), true);
    await settle();
    assert.equal(checks.length, flows ? 0 : 1);
    choose('sbqa');
    assert.equal(location.hash, '#sbqa');
    assert.equal(slides[deck.currentIndex].id, 'sbqa');
    if (flows) assert.equal(window.scrollY, 5000);
  });
}

test('a tablet that is turned across the border keeps the place in the chapter', async t => {
  const { deck, slides, window, frame, resize, choose } = setup(t, { hash: '#sbqa', width: 1180 });
  const slide = slides[SLIDE_IDS.indexOf('sbqa')];
  const read = (el, top) => {
    el.scrollTop = top;
    window.dispatchEvent(Object.defineProperties(new Event('scroll'), { target: { get: () => el }, inside: { value: true } }));
  };
  read(slide, 400);
  // The slide has lost its own scrolling before the query reports the change.
  window.innerWidth = 820;
  read(slide, 0);
  window.innerWidth = 1180;
  resize(820);
  assert.equal(window.scrollY, 5400);
  assert.equal(slides[deck.currentIndex], slide);
  window.scrollTo({ top: 5650 });
  frame();
  resize(1180);
  assert.equal(slide.scrollTop, 650);

  // A slide that opens again starts at its top, whatever was read before.
  choose('svb6');
  choose('sbqa');
  await settle();
  resize(820);
  assert.equal(window.scrollY, 5000);
});

test('crossing the border restores the current desktop slide and cancels pending scroll work on disposal', async t => {
  const { deck, slides, window, history, frames, location, resize } = setup(t, { hash: '#sxc', width: FLOW_WIDTH + 1 });
  const at = SLIDE_IDS.indexOf('sxc');
  assert.equal(slides.filter(slide => !slide.inert).length, 1);
  assert.equal(window.scrollY, 0);
  resize(FLOW_WIDTH);
  assert.equal(window.scrollY, 2000);
  assert.ok(slides.every(slide => !slide.inert));
  assert.equal(history.scrollRestoration, 'manual');
  resize(FLOW_WIDTH + 1);
  assert.equal(slides.filter(slide => !slide.inert).length, 1);
  assert.equal(slides[at]['aria-hidden'], 'false');
  assert.equal(history.scrollRestoration, 'auto');
  await deck.navigateToIndex(at + 1);
  assert.equal(location.hash, '#spg');
  assert.equal(slides[at + 1].inert, false);
  resize(FLOW_WIDTH);
  window.emit('scroll');
  assert.equal(frames.size, 1);
  deck.dispose();
  assert.equal(history.scrollRestoration, 'auto');
  assert.equal(frames.size, 0);
  window.scrollTo({ top: 0 });
  assert.equal(frames.size, 0);
});
