import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CvScreen } from '../src/js/screens/cv-screen.js';
import { DeckScreen } from '../src/js/screens/deck-screen.js';
import { VersionService } from '../src/js/services/version-service.js';
import { APPENDIX_SLIDE_IDS, LEGACY_SLIDE_ALIASES, MAIN_SLIDE_IDS, SLIDE_IDS } from '../src/js/shared/routes.js';

// Both screens run here in a small browser without a network: a tree of elements with capture and
// bubble phases, a focus, the keys and links that a browser handles by itself, and a history that
// sends popstate and hashchange. Time passes only through page.wait().
const SITE = 'https://example.org/work/';
const LOADED = 'axp-build-a00001';
const DEPLOYED = 'axp-build-b00001';
const TOUCHES = ['pointerdown', 'touchstart', 'keydown', 'wheel'];
const settle = () => new Promise(resolve => setImmediate(resolve));
let page;

const SIMPLE = /^([a-z]\w*)?((?:[.#][\w-]+|\[[^\]]+\]|:not\([^)]*\))*)$/;
const CONDITION = /[.#][\w-]+|\[[^\]]+\]|:not\([^)]*\)/g;

function fits(el, selector) {
  return selector.split(/,(?![^(]*\))/).some(part => {
    const simple = SIMPLE.exec(part.trim());
    assert.ok(simple, 'the test browser cannot read the selector ' + part);
    const [, tag, conditions] = simple;
    return (!tag || el.tag === tag) && (conditions.match(CONDITION) ?? []).every(condition => {
      if (condition[0] === '.') return el.classList.contains(condition.slice(1));
      if (condition[0] === '#') return el.id === condition.slice(1);
      if (condition[0] === ':') return !fits(el, condition.slice(5, -1));
      const [, name, , value] = /^\[([\w-]+)(="(.*)")?\]$/.exec(condition);
      return value === undefined ? el.hasAttribute(name) : el.getAttribute(name) === value;
    });
  });
}

class Emitter {
  listeners = [];
  // Browsers take these listeners of the window and the document as passive unless a script asks for more.
  addEventListener(type, run, {
    signal, capture = false, passive = /^(?:wheel|touchstart|touchmove)$/.test(type) && !(this instanceof El),
  } = {}) {
    if (signal?.aborted) return;
    const entry = { type, run, capture, passive };
    this.listeners.push(entry);
    signal?.addEventListener('abort', () => { this.listeners = this.listeners.filter(other => other !== entry); });
  }
  emit(event, capture) {
    for (const entry of this.listeners) {
      if (entry.type !== event.type || entry.capture !== capture) continue;
      event.passive = entry.passive;
      entry.run(event);
    }
  }
}

class Tree extends Emitter {
  children = [];
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  querySelectorAll(selector) {
    const [own, parent] = selector.split(' > ').reverse();
    return this.descendants().filter(el => fits(el, own) && (!parent || fits(el.parentElement, parent)));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  append(...nodes) {
    for (const node of nodes) node.parentElement = this;
    this.children.push(...nodes);
  }
  appendChild(node) { this.append(node); }
  replaceChildren(...nodes) {
    this.children = [];
    this.append(...nodes);
  }
}

class El extends Tree {
  #top = 0;
  #inert = false;
  constructor(tag, attributes = {}, ...children) {
    super();
    const names = new Set(attributes.class?.split(' '));
    Object.assign(this, {
      tag, attributes: new Map(Object.entries(attributes)), id: attributes.id ?? '',
      parentElement: null, dataset: {}, style: {}, css: {}, disabled: false, checked: false,
      clientHeight: 800, scrollHeight: 800, clientWidth: 1200, scrollWidth: 1200,
      classList: {
        contains: name => names.has(name),
        add: (...values) => values.forEach(name => names.add(name)),
        remove: (...values) => values.forEach(name => names.delete(name)),
        toggle: (name, on) => { if (on) names.add(name); else names.delete(name); },
      },
    });
    this.append(...children);
  }
  get target() { return this.getAttribute('target') ?? ''; }
  get hash() { return new URL(this.getAttribute('href'), location.href).hash; }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  hasAttribute(name) { return this.attributes.has(name); }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) { this.attributes.delete(name); }
  matches(selector) { return fits(this, selector); }
  closest(selector) {
    for (let el = this; el; el = el.parentElement) if (fits(el, selector)) return el;
    return null;
  }
  contains(other) {
    for (let el = other; el; el = el.parentElement) if (el === this) return true;
    return false;
  }
  focus() { page.focused = this; }
  // The focus leaves an element that cannot be reached any more.
  get inert() { return this.#inert; }
  set inert(value) {
    this.#inert = value;
    if (value && this.contains(page.focused)) page.focused = null;
  }
  get scrollTop() { return this.#top; }
  set scrollTop(value) { this.#top = Math.max(0, Math.min(value, this.scrollHeight - this.clientHeight)); }
  scrollBy({ top, behavior }) {
    this.scrollBehavior = behavior;
    this.scrollTop += top;
  }
  scrollIntoView() { page.shown.push(this.id); }
  getBoundingClientRect() { return { top: 0, bottom: this.clientHeight, height: this.clientHeight }; }
}

class Doc extends Tree {
  hidden = false;
  constructor(html) {
    super();
    this.children = [html];
    this.documentElement = html;
  }
  get body() { return this.querySelector('body'); }
  get activeElement() { return page.focused ?? this.body; }
  createElement(tag) { return new El(tag); }
  getElementById(id) { return this.descendants().find(el => el.id === id) ?? null; }
}

class Choice extends El {
  constructor(text, value) {
    super('option', { value });
    Object.assign(this, { value, textContent: text });
  }
}

const el = id => document.getElementById(id);

function dispatch(target, type, fields = {}) {
  const event = {
    type, target, cancelable: true, defaultPrevented: false,
    preventDefault() { if (event.cancelable && !event.passive) event.defaultPrevented = true; },
    ...fields,
  };
  const path = [];
  for (let node = target; node; node = node.parentElement) path.push(node);
  if (path.at(-1) === document.documentElement) path.push(document);
  if (path.at(-1) !== window) path.push(window);
  for (const node of [...path].reverse()) node.emit(event, true);
  for (const node of path) node.emit(event, false);
  return event;
}

// detail counts the clicks of a mouse. It is 0 for a key and for a screen reader.
function click(target, { detail = 1, ...fields } = {}) {
  if (detail) {
    dispatch(target, 'pointerdown');
    target.focus();
  }
  if (target.disabled) return;
  const event = dispatch(target, 'click', { button: 0, detail, ...fields });
  if (event.defaultPrevented || target.tag !== 'a') return;
  const url = new URL(target.getAttribute('href'), location.href);
  const [document_, here] = [url.href, location.href].map(href => href.split('#')[0]);
  if (document_ === here && url.hash && !target.target && !fields.ctrlKey) page.jump(url.hash);
  else page.opened.push(url.href);
}

function scrollNatively(target, distance) {
  for (let node = target; node instanceof El; node = node.parentElement) {
    const before = node.scrollTop;
    if (/auto|scroll/.test(node.css.overflowY)) node.scrollTop += distance;
    if (node.scrollTop !== before) return;
  }
}

// A key goes to the element with the focus. The browser uses it when no script has taken it.
function press(key, fields = {}) {
  const target = document.activeElement;
  if (dispatch(target, 'keydown', { key, ...fields }).defaultPrevented) return 'deck';
  if (target.disabled) return 'nobody';
  if (key === 'Enter' ? target.matches('a[href],button') : key === ' ' && target.matches('button')) click(target, { detail: 0 });
  else if (!target.matches('input,textarea,select')) {
    const step = { ' ': fields.shiftKey ? -700 : 700, PageDown: 700, PageUp: -700, ArrowDown: 40, ArrowUp: -40 }[key];
    if (step) scrollNatively(target, step);
  }
  return 'browser';
}

// One spin of the wheel is a run of events that follow each other closely. The browser scrolls with
// those that no script has stopped, and it may look for the slide under the pointer only afterwards.
function spin(count, deltaY, { over, gap = 16, ...fields } = {}) {
  const under = () => over ?? document.querySelector('.slide.active');
  for (let i = 0; i < count; i++) {
    page.wait(gap);
    const event = dispatch(under(), 'wheel', { deltaX: 0, deltaY, timeStamp: page.now, ...fields });
    if (!event.defaultPrevented && !fields.ctrlKey) scrollNatively(under(), deltaY);
  }
}

// A finger goes down at the first point, moves over the others and leaves at the last one.
function swipe(target, ...points) {
  const [start, ...path] = points.map(([clientX, clientY]) => ({ clientX, clientY }));
  dispatch(target, 'touchstart', { touches: [start] });
  for (const point of path) dispatch(target, 'touchmove', { touches: [point] });
  dispatch(target, 'touchend', { touches: [], changedTouches: [path.at(-1)] });
}

// A choice from the chapter list. Afterwards Chromium sends a click to the list, and Firefox to the
// option that was clicked. Neither of them is a new action of the reader.
function choose(id, clicked = list => list) {
  const list = el('section-select');
  click(list);
  list.value = id;
  dispatch(list, 'change');
  dispatch(clicked(list), 'click', { button: 0, detail: 0 });
}

function openPage(t, address, content) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const window = Object.assign(new Emitter(), {
    innerWidth: 1440, innerHeight: 900, matchMedia: () => ({ matches: false, addEventListener() {} }),
    setTimeout: (...args) => setTimeout(...args), clearTimeout: id => clearTimeout(id),
  });
  const document = Object.assign(new Doc(new El('html', {}, new El('body', {}, ...content))), { defaultView: window });
  const entries = [];
  let at = 0;
  const history = {
    scrollRestoration: 'auto',
    get length() { return entries.length; },
    get state() { return entries[at].state; },
    replaceState(state, _, url) {
      if (url !== undefined) location.href = new URL(url, location.href).href;
      entries[at] = { state, href: location.href };
    },
    pushState(state, _, url) {
      entries.length = ++at;
      this.replaceState(state, '', url);
    },
    // Returns the second event, which a browser sends a little later.
    travel(steps) {
      at += steps;
      const { hash } = location;
      location.href = entries[at].href;
      dispatch(window, 'popstate');
      return () => { if (hash !== location.hash) dispatch(window, 'hashchange'); };
    },
    back() { this.travel(-1)(); },
    forward() { this.travel(1)(); },
  };
  const location = Object.assign(new URL(address, SITE), {
    assign: url => page.assigned.push(url),
    replace: url => page.replaced.push(url),
  });
  const requests = [];
  page = {
    now: 1000, focused: null, start: null, shown: [], opened: [], assigned: [], replaced: [], requests,
    wait(ms) {
      page.now += ms;
      t.mock.timers.tick(ms);
    },
    fetch: (url, { signal }) => new Promise((resolve, reject) => {
      const request = { resolve, reject };
      requests.push(request);
      signal.addEventListener('abort', () => {
        requests.splice(requests.indexOf(request), 1);
        reject(new Error('Aborted'));
      });
    }),
    async answer(buildId) {
      assert.equal(requests.length, 1, 'one version request should be waiting');
      requests.pop().resolve({ ok: true, json: async () => ({ schema: 1, buildId }) });
      await settle();
    },
    async loseNetwork() {
      requests.pop().reject(new TypeError('Failed to fetch'));
      await settle();
    },
    // A link or an edited address inside the same document.
    jump(hash) {
      const changed = hash !== location.hash;
      history[changed ? 'pushState' : 'replaceState'](null, '', hash);
      Object.assign(page, { focused: null, start: hash });
      page.shown.push(hash.slice(1));
      dispatch(window, 'popstate');
      if (changed) dispatch(window, 'hashchange');
    },
    // Where each reload leads and which build it asks for. The rest of the parameter is random.
    reloads: () => [...page.replaced, ...page.assigned].map(href => {
      const url = new URL(href);
      const [build] = url.searchParams.get('_axp').match(/^axp-build-\w+/);
      url.searchParams.delete('_axp');
      return `${build} ${url.href.replace(SITE, '')}`;
    }),
  };
  history.replaceState(null, '');
  const globals = {
    window, document, history, location, Element: El, Option: Choice, fetch: page.fetch,
    getComputedStyle: target => ({ overflowX: 'visible', overflowY: 'visible', ...target.css }),
  };
  const originals = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  t.after(() => {
    page.screen?.dispose();
    for (const [key, original] of originals) {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    }
  });
}

function deckContent({ tall = {}, inside = {} } = {}) {
  const slides = SLIDE_IDS.map(id => Object.assign(
    new El('section', { id, class: 'slide' }, ...(inside[id] ?? [])),
    {
      dataset: { title: id, group: '본편', ...(APPENDIX_SLIDE_IDS.includes(id) && { group: '부록', part: 'appendix' }) },
      css: { overflowX: 'hidden', overflowY: 'auto', scrollPaddingTop: '90px', scrollPaddingBottom: '110px' },
      scrollHeight: tall[id] ?? 800,
    },
  ));
  return [
    Object.assign(new El('meta', { name: 'app-build-id' }), { content: LOADED }),
    new El('a', { id: 'skip', class: 'skip-link', href: '#deck' }),
    new El('header', { class: 'site-header' },
      new El('select', { id: 'section-select' }),
      new El('a', { id: 'cv', href: 'cv.html' }),
      new El('a', { id: 'contact', href: '#s8', 'data-slide-target': '' })),
    new El('p', { id: 'section-status' }),
    new El('p', { id: 'update-status' }),
    new El('div', { id: 'progress' }),
    new El('nav', { id: 'dots' }),
    new El('main', { id: 'deck' }, ...slides),
    new El('span', { id: 'counter' }),
    new El('button', { id: 'prev' }),
    new El('button', { id: 'next' }),
  ];
}

const service = () => new VersionService({ baseUrl: SITE, loadedBuild: LOADED, fetcher: page.fetch });

function openDeck(t, hash = '', { reducedMotion = false, ...layout } = {}) {
  openPage(t, hash, deckContent(layout));
  const deck = page.screen = new DeckScreen({ root: document, version: service(), reducedMotion });
  deck.mount();
  return deck;
}

let boots = 0;
// The real entry modules, with the first version request still waiting.
async function boot(t, file, address, content) {
  openPage(t, address, content);
  await import(`../src/js/${file}?boot=${++boots}`);
}

// The slide on screen. Everything that names the current slide has to agree on it.
function look() {
  const slides = document.querySelectorAll('#deck > .slide');
  const active = slides.filter(slide => slide.classList.contains('active'));
  assert.equal(active.length, 1);
  const [{ id, dataset }] = active;
  assert.deepEqual(slides.filter(slide => !slide.inert).map(slide => slide.id), [id]);
  for (const slide of slides) assert.equal(slide.getAttribute('aria-hidden'), String(slide.id !== id), slide.id);
  assert.equal(location.hash || '#s0', '#' + id);
  assert.equal(el('section-select').value, id);
  assert.equal(document.documentElement.dataset.part, dataset.part ?? 'main');
  return id;
}

const banner = (id = 'update-status') => el(id).hidden ? '' : el(id).textContent;
const dotFor = id => el('dots').children.find(dot => dot.getAttribute('aria-controls') === id);

for (const { part, ids, prefix } of [
  { part: 'main', ids: MAIN_SLIDE_IDS, prefix: '' },
  { part: 'appendix', ids: APPENDIX_SLIDE_IDS, prefix: '부록 ' },
]) {
  test(`previous, next, dots, counter, Home and End stay inside the ${part} part`, t => {
    openDeck(t, '#' + ids[0]);
    assert.equal(el('dots').children.length, SLIDE_IDS.length);
    ids.forEach((id, index) => {
      assert.equal(look(), id);
      assert.equal(el('counter').textContent, `${prefix}${String(index + 1).padStart(2, '0')} / ${ids.length}`);
      assert.equal(el('section-status').textContent, `${prefix}${index + 1} / ${ids.length} · ${id}`);
      assert.equal(el('progress').style.transform, `scaleX(${index / (ids.length - 1)})`);
      const dots = el('dots').children.filter(dot => !dot.hidden);
      assert.deepEqual(dots.map(dot => dot.getAttribute('aria-controls')), ids);
      assert.deepEqual(dots.map(dot => dot.getAttribute('aria-current')).indexOf('step'), index);
      assert.equal(dots[index].getAttribute('aria-label'), `${prefix}${index + 1}. ${id}`);
      assert.equal(el('prev').disabled, index === 0);
      assert.equal(el('next').disabled, index === ids.length - 1);
      click(el('next'));
    });
    press('ArrowRight');
    press('PageDown');
    assert.equal(look(), ids.at(-1), 'nothing leaves the part at its end');
    press('Home');
    assert.equal(look(), ids[0]);
    press('ArrowLeft');
    press('PageUp');
    assert.equal(look(), ids[0], 'nothing leaves the part at its start');
    press('End');
    assert.equal(look(), ids.at(-1));
    click(el('prev'));
    assert.equal(look(), ids.at(-2));
    click(dotFor(ids[3]));
    assert.equal(look(), ids[3]);
  });
}

test('a direct tool link uses its mark in the tab and leaving the appendix restores the portfolio mark', t => {
  const icon = new El('link', { rel: 'icon', href: 'portfolio.svg' });
  const vault = new El('img', { id: 'tool-icon-sav', src: 'vault.svg' });
  const router = new El('img', { id: 'tool-icon-sdr', src: 'router.svg' });
  openDeck(t, '#sav', { inside: { stools: [icon, vault, router] } });
  assert.equal(icon.getAttribute('href'), 'vault.svg');
  choose('sdr');
  assert.equal(icon.getAttribute('href'), 'router.svg');
  choose('stools');
  assert.equal(icon.getAttribute('href'), 'portfolio.svg');
});

test('the chapter list and the slide links lead from one part to the other', t => {
  const open = new El('a', { href: '#sxc', 'data-slide-target': '' });
  const back = new El('a', { href: '#stools', 'data-slide-target': '' });
  openDeck(t, '#stools', { inside: { stools: [open], sxc: [back] } });
  const groups = el('section-select').children;
  assert.deepEqual(groups.map(group => group.label), ['본편', '부록']);
  assert.deepEqual(groups.flatMap(group => group.children.map(option => option.value)), SLIDE_IDS);
  assert.equal(groups[1].children[2].textContent, '부록 3. sxc');
  click(open);
  assert.equal(look(), 'sxc');
  assert.equal(document.activeElement, el('sxc'), 'a link hands the focus to the slide it opens');
  assert.equal(el('counter').textContent, '부록 03 / 10');
  click(back);
  assert.equal(look(), 'stools');
  assert.equal(el('counter').textContent, '08 / 13');
  choose('snaver');
  assert.equal(look(), 'snaver');
  assert.equal(document.activeElement, el('section-select'));
  assert.deepEqual(page.opened, []);
});

test('a move is on screen before the version request is answered', async t => {
  openDeck(t);
  press('ArrowRight');
  assert.equal(look(), 'sdhis');
  assert.equal(history.length, 2);
  press('ArrowRight');
  assert.equal(look(), 's3');
  assert.equal(page.requests.length, 1, 'two fast moves share one request');
  await page.answer(LOADED);
  assert.equal(look(), 's3');
  assert.deepEqual(page.replaced, []);
  assert.equal(banner(), '');
});

for (const { name, act, slide } of [
  { name: 'a key', act: () => press('ArrowRight'), slide: 'sdhis' },
  { name: 'two fast keys', act: () => { press('ArrowRight'); press('ArrowRight'); }, slide: 's3' },
  { name: 'a double click', act: () => { click(el('next')); click(el('next'), { detail: 2 }); }, slide: 's3' },
  { name: 'a dot', act: () => click(dotFor('s6')), slide: 's6' },
  { name: 'the chapter list in Chrome and Edge', act: () => choose('sxc'), slide: 'sxc' },
  { name: 'the chapter list in Firefox', act: () => choose('sxc', list => list.querySelectorAll('option').at(-1)), slide: 'sxc' },
  { name: 'the wheel', act: () => spin(20, 100), slide: 'sdhis' },
  { name: 'an address edited by hand', act: () => page.jump('#spr'), slide: 'sdr' },
  { name: 'an address edited while a check is running', act: () => { press('ArrowRight'); page.jump('#s6'); }, slide: 's6' },
  { name: 'a step back while a check is running', act: () => { press('End'); press('Home'); history.back(); }, slide: 's8' },
]) {
  test(`${name} loads a new deployment once, on the slide that has just opened`, async t => {
    openDeck(t);
    act();
    await page.answer(DEPLOYED);
    assert.equal(look(), slide);
    assert.deepEqual(page.reloads(), [`${DEPLOYED} #${slide}`]);
    assert.deepEqual(page.assigned, [], 'the reload replaces the entry of the move');
  });
}

for (const type of TOUCHES) {
  test(`${type} after a move keeps the page and leaves the update to the next move`, async t => {
    openDeck(t);
    press('ArrowRight');
    dispatch(el('sdhis'), type, { key: 'Tab', deltaX: 0, deltaY: 1, timeStamp: page.now, touches: [] });
    await page.answer(DEPLOYED);
    assert.deepEqual(page.replaced, []);
    assert.match(banner(), /다음 슬라이드로 이동하면 적용합니다/);
    assert.equal(look(), 'sdhis');
    press('ArrowRight');
    assert.equal(look(), 's3');
    await page.answer(DEPLOYED);
    assert.deepEqual(page.reloads(), [`${DEPLOYED} #s3`]);
  });
}

test('a reader who opens the chapter list again during the check keeps the page', async t => {
  openDeck(t);
  choose('s6');
  dispatch(el('section-select'), 'pointerdown');
  await page.answer(DEPLOYED);
  assert.deepEqual(page.replaced, []);
  choose('sxc');
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} #sxc`], 'the next choice applies the update');
});

test('an unsaved input never stops a move, only the reload', async t => {
  const deck = openDeck(t);
  deck.setEditState({ dirty: true });
  press('ArrowRight');
  assert.equal(look(), 'sdhis');
  await page.answer(DEPLOYED);
  assert.match(banner(), /입력한 값이 사라지지 않게/);
  deck.setEditState({ dirty: false });
  assert.match(banner(), /다음 슬라이드로 이동하면 적용합니다/);
  press('ArrowRight');
  deck.setEditState({ saving: true });
  await page.answer(DEPLOYED);
  assert.equal(look(), 's3');
  assert.deepEqual(page.replaced, [], 'an input that appears during the request counts as well');
  deck.setEditState({ saving: false });
  press('ArrowRight');
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} #scv`]);
});

test('a lost or slow version request leaves the opened slide alone', async t => {
  openDeck(t);
  press('ArrowRight');
  await page.loseNetwork();
  assert.equal(look(), 'sdhis');
  press('ArrowRight');
  page.wait(1800);
  await settle();
  assert.equal(look(), 's3');
  assert.equal(page.requests.length, 0);
  assert.deepEqual(page.replaced, []);
  assert.equal(banner(), '');
  press('ArrowRight');
  assert.equal(page.requests.length, 1, 'the next move asks again');
});

test('a known deployment is not loaded while the server cannot be reached', async t => {
  openDeck(t);
  press('ArrowRight');
  press('Shift');
  await page.answer(DEPLOYED);
  press('ArrowRight');
  await page.loseNetwork();
  assert.equal(look(), 's3');
  assert.deepEqual(page.replaced, [], 'a reload would replace a working page with an error page');
  assert.match(banner(), /새 버전이 배포됐습니다/);
  press('ArrowRight');
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} #scv`]);
});

test('a return to the tab shows a new deployment but does not load it', async t => {
  openDeck(t);
  dispatch(window, 'focus');
  dispatch(document, 'visibilitychange');
  dispatch(window, 'pageshow', { persisted: true });
  await page.answer(DEPLOYED);
  assert.match(banner(), /다음 슬라이드로 이동하면 적용합니다/);
  assert.deepEqual(page.reloads(), []);
  document.hidden = true;
  dispatch(document, 'visibilitychange');
  dispatch(window, 'pageshow', { persisted: false });
  assert.equal(page.requests.length, 0);
  dispatch(window, 'focus');
  await page.answer(LOADED);
  assert.equal(banner(), '', 'a rollback takes the message back');
});

test('a disposed deck ignores the answer it was waiting for and every later input', async t => {
  const deck = openDeck(t);
  spin(1, 100);
  assert.equal(look(), 'sdhis');
  deck.dispose();
  await page.answer(DEPLOYED);
  page.wait(2000);
  assert.deepEqual(page.replaced, []);
  assert.ok(el('s0').classList.contains('is-leaving'), 'no timer is left that changes the page');
  press('ArrowRight');
  click(el('next'));
  history.back();
  assert.equal(document.querySelector('.slide.active').id, 'sdhis');
  assert.equal(window.listeners.length + document.listeners.length, 0);
});

test('Space and PageDown read a long slide to its end before they open the next one', t => {
  openDeck(t, '#sdhis', { tall: { sdhis: 2000 } });
  const slide = el('sdhis');
  const readable = 800 - 90 - 110;
  for (const [key, back] of [[' ', { shiftKey: true }], ['PageDown', {}]]) {
    const stops = [0];
    while (stops.at(-1) < 1200) {
      assert.equal(press(key), 'deck');
      assert.equal(look(), 'sdhis');
      const step = slide.scrollTop - stops.at(-1);
      assert.ok(step > 0 && step <= readable, `a step of ${step}px must not skip a line`);
      stops.push(slide.scrollTop);
    }
    assert.equal(slide.scrollBehavior, 'smooth');
    assert.equal(stops.length, 4);
    press(key);
    assert.equal(look(), 's3');
    const up = key === ' ' ? ' ' : 'PageUp';
    press(up, back);
    assert.equal(look(), 'sdhis', 'the same keys lead back');
    slide.scrollTop = 1200;
    press(up, back);
    assert.equal(look(), 'sdhis');
    assert.ok(slide.scrollTop < 1200 && slide.scrollTop >= 1200 - readable);
    slide.scrollTop = 0;
  }
  press('PageUp');
  assert.equal(look(), 's0');
});

test('a slide without overflow is left at once, and reduced motion scrolls without animation', t => {
  openDeck(t, '', { reducedMotion: true, tall: { sdhis: 1000 } });
  press(' ');
  assert.equal(look(), 'sdhis');
  press(' ');
  assert.equal(look(), 'sdhis');
  assert.equal(el('sdhis').scrollBehavior, 'instant');
  press(' ');
  assert.equal(look(), 's3');
});

test('Home and End lead to the start and the end of a long slide that is already open', t => {
  openDeck(t, '#s7', { tall: { s0: 2000, s8: 2000 } });
  for (const [key, id, scrolled] of [['End', 's8', 1200], ['Home', 's0', 0]]) {
    press(key);
    assert.equal(look(), id);
    assert.equal(el(id).scrollTop, 0, 'a move opens the slide at its top');
    el(id).scrollTop = 500;
    assert.equal(press(key), 'deck');
    assert.equal(look(), id);
    assert.equal(el(id).scrollTop, scrolled);
    assert.equal(el(id).scrollBehavior, 'smooth');
  }
});

test('a scrollable example inside a slide keeps the keys and the wheel until its end', t => {
  const wide = Object.assign(new El('pre', { tabindex: '0' }), { css: { overflowX: 'auto' }, scrollWidth: 2000 });
  const example = Object.assign(new El('div', { tabindex: '0' }), {
    css: { overflowY: 'auto' }, clientHeight: 200, scrollHeight: 1000,
  });
  openDeck(t, '#sxc', { inside: { sxc: [example, wide] }, tall: { sxc: 900 } });
  example.focus();
  assert.equal(press(' '), 'browser');
  assert.equal(press('ArrowDown'), 'browser');
  assert.equal(press('PageDown'), 'browser');
  assert.equal(example.scrollTop, 800);
  assert.equal(el('sxc').scrollTop, 0);
  assert.equal(press(' '), 'deck', 'then the slide itself is read');
  assert.equal(el('sxc').scrollTop, 100);
  press(' ');
  assert.equal(look(), 'spg');
  press('ArrowLeft');
  example.scrollTop = 0;
  spin(40, 60, { over: example });
  assert.equal(example.scrollTop, 800);
  assert.equal(look(), 'sxc');
  page.wait(300);
  spin(1, 60, { over: example });
  assert.equal(look(), 'spg');
  press('ArrowLeft');
  wide.focus();
  assert.equal(press('ArrowRight'), 'browser', 'a wide example scrolls sideways');
  spin(3, 100, { over: wide });
  assert.equal(look(), 'sxc');
});

const KEYS = [' ', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageDown', 'PageUp', 'Home', 'End'];
const ARROWS = KEYS.filter(key => key.startsWith('Arrow'));
for (const { name, tag, attributes, checked, keeps } of [
  { name: 'a button', tag: 'button', keeps: [' ', 'Enter'] },
  { name: 'a link', tag: 'a', attributes: { href: 'https://example.com/' }, keeps: ['Enter'] },
  { name: 'a disclosure', tag: 'summary', keeps: [' ', 'Enter'] },
  { name: 'the chosen radio button', tag: 'input', attributes: { type: 'radio' }, checked: true, keeps: ARROWS },
  { name: 'another radio button', tag: 'input', attributes: { type: 'radio' }, keeps: [' ', ...ARROWS] },
  { name: 'a checkbox', tag: 'input', attributes: { type: 'checkbox' }, keeps: [' ', 'Enter'] },
  { name: 'a text field', tag: 'input', attributes: { type: 'email' }, keeps: KEYS },
  { name: 'a field without a type', tag: 'input', keeps: KEYS },
  { name: 'a text area', tag: 'textarea', keeps: KEYS },
  { name: 'a select', tag: 'select', keeps: KEYS },
  { name: 'an editable block', tag: 'div', attributes: { contenteditable: 'true' }, keeps: KEYS },
]) {
  test(`${name} keeps only the keys it needs itself`, t => {
    const control = Object.assign(new El(tag, attributes), { checked: Boolean(checked) });
    const label = new El('span');
    control.append(label);
    const deck = openDeck(t, '#s3', { inside: { s3: [control] }, tall: { s3: 3000 } });
    for (const place of tag === 'button' ? [control, label] : [control]) {
      for (const key of KEYS) {
        deck.showSlide(2, { historyMode: 'replace', immediate: true });
        el('s3').scrollTop = 500;
        place.focus();
        // Up and down scroll the slide around the control, which the browser does by itself.
        const deckKey = key !== 'Enter' && !['ArrowUp', 'ArrowDown'].includes(key) && !keeps.includes(key);
        assert.equal(press(key), deckKey ? 'deck' : 'browser', `${name}: ${JSON.stringify(key)}`);
      }
    }
    deck.showSlide(2, { historyMode: 'replace', immediate: true });
    control.focus();
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
      assert.equal(press('ArrowRight', { [modifier]: true }), 'browser');
    }
    assert.equal(look(), 's3');
  });
}

test('a key that another script has taken does not move the deck', t => {
  const example = new El('div', { tabindex: '0' });
  example.addEventListener('keydown', event => event.preventDefault());
  openDeck(t, '#s3', { inside: { s3: [example] } });
  example.focus();
  for (const key of KEYS) press(key);
  assert.equal(look(), 's3');
});

test('arrow keys scroll the slide even when the focus is in the header', t => {
  openDeck(t, '#sdhis', { tall: { sdhis: 2000 } });
  el('cv').focus();
  assert.equal(press('ArrowDown'), 'deck');
  assert.ok(el('sdhis').scrollTop > 0);
  assert.equal(document.activeElement, el('sdhis'));
  const { scrollTop } = el('sdhis');
  assert.equal(press('ArrowDown'), 'browser', 'the slide holds the focus now and scrolls by itself');
  assert.ok(el('sdhis').scrollTop > scrollTop);
  press('ArrowUp');
  press('ArrowUp');
  el('contact').focus();
  assert.equal(press(' '), 'deck', 'Space does not open a link');
  assert.equal(look(), 'sdhis');
  assert.equal(document.activeElement, el('contact'));
  assert.equal(press('ArrowRight'), 'deck');
  assert.equal(look(), 's3');
  assert.equal(document.activeElement, el('contact'), 'a move does not take the focus out of the header');
});

test('after a mouse click on a control the keys belong to the slide, after a key they stay', t => {
  openDeck(t, '', { tall: { sdhis: 2000 } });
  for (const control of [() => el('next'), () => dotFor('sdhis')]) {
    click(control());
    assert.equal(look(), 'sdhis');
    assert.equal(document.activeElement, el('sdhis'));
    press(' ');
    assert.equal(look(), 'sdhis', 'Space must not press the button again');
    assert.ok(el('sdhis').scrollTop > 0);
    click(el('prev'));
    assert.equal(document.activeElement, el('s0'));
  }
  el('next').focus();
  press('Enter');
  assert.equal(look(), 'sdhis');
  assert.equal(document.activeElement, el('next'));
  press('PageDown');
  assert.ok(el('sdhis').scrollTop > 0);
  press(' ');
  assert.equal(look(), 's3');
  assert.equal(document.activeElement, el('next'));
  dotFor('s6').focus();
  press('Enter');
  assert.equal(look(), 's6');
  assert.equal(document.activeElement, dotFor('s6'));
});

test('a button that has just been switched off at the end of the part keeps neither the focus nor a key', t => {
  openDeck(t, '#sdhis', { tall: { s8: 1000 } });
  el('prev').focus();
  press('Enter');
  assert.equal(look(), 's0');
  assert.equal(document.activeElement, el('s0'));
  press('End');
  press('ArrowLeft');
  el('next').focus();
  press('Enter');
  assert.equal(look(), 's8');
  assert.equal(el('next').disabled, true);
  assert.equal(document.activeElement, el('s8'));
  el('next').focus();
  assert.equal(press(' '), 'deck', 'not even in a browser that leaves the focus on it');
  assert.equal(el('s8').scrollTop, 200);
  assert.equal(press(' ', { shiftKey: true }), 'deck');
  press(' ', { shiftKey: true });
  assert.equal(look(), 's7');
});

test('the focus follows a move only when it was inside the slide that closes', t => {
  const link = new El('a', { href: 'https://example.com/' });
  openDeck(t, '#s3', { inside: { s3: [link] } });
  link.focus();
  press('ArrowRight');
  assert.equal(document.activeElement, el('scv'));
  history.back();
  assert.equal(document.activeElement, el('s3'));
  click(el('skip'));
  assert.equal(document.activeElement, el('s3'), 'the skip link leads to the current slide');
  assert.equal(look(), 's3');
});

test('the focus leaves a dot that disappears with its part', t => {
  openDeck(t, '#sxc');
  choose('s3');
  dotFor('scv').focus();
  press('Enter');
  assert.equal(document.activeElement, dotFor('scv'));
  history.back();
  assert.equal(document.activeElement, dotFor('scv'), 'the dot is still there');
  history.back();
  assert.equal(look(), 'sxc');
  assert.equal(document.activeElement, el('sxc'));
});

test('a spin that reaches the end of a slide does not also leave it', t => {
  openDeck(t, '#sdhis', { tall: { sdhis: 2000 } });
  spin(60, 100);
  assert.equal(el('sdhis').scrollTop, 1200);
  assert.equal(look(), 'sdhis');
  page.wait(300);
  spin(1, 100);
  assert.equal(look(), 's3');
  page.wait(1000);
  spin(1, -100);
  assert.equal(look(), 'sdhis');
  assert.equal(el('sdhis').scrollTop, 0);
  page.wait(1000);
  spin(1, 100);
  page.wait(1000);
  spin(5, -100);
  assert.equal(look(), 'sdhis', 'the same holds at the top');
});

test('one long spin opens one slide, however short the slides are', t => {
  openDeck(t);
  spin(150, 40);
  assert.equal(look(), 'sdhis');
  page.wait(300);
  spin(150, 40);
  assert.equal(look(), 's3');
  page.wait(300);
  spin(150, -40);
  assert.equal(look(), 'sdhis');
});

for (const { name, rest } of [
  { name: 'reaches the slide under the pointer', rest: () => ({}) },
  // Chromium sends a gesture to the element on which it began. Once it scrolls, no script can stop it.
  { name: 'still belongs to the closing slide', rest: () => ({ over: el('sdhis'), cancelable: false }) },
]) {
  test(`the spin that opens a long slide leaves it at its top, when the rest ${name}`, t => {
    openDeck(t, '#sdhis', { tall: { s3: 1600 } });
    spin(60, 40, rest());
    assert.equal(look(), 's3');
    assert.equal(el('s3').scrollTop, 0);
    page.wait(300);
    spin(3, 40, rest());
    assert.equal(el('s3').scrollTop, 120, 'the next spin reads the slide');
  });
}

test('the rest of a spin scrolls the opened slide neither over its controls nor after a key', t => {
  const field = new El('textarea');
  const wide = Object.assign(new El('pre'), { css: { overflowX: 'auto' }, scrollWidth: 2000 });
  openDeck(t, '#sdhis', { tall: { s3: 1600, scv: 1600 }, inside: { s3: [field, wide] } });
  spin(1, 100);
  assert.equal(look(), 's3');
  for (const over of [field, wide, el('cv'), el('s3')]) spin(20, 40, { over });
  assert.equal(el('s3').scrollTop, 0);
  page.wait(300);
  spin(5, 40);
  assert.equal(el('s3').scrollTop, 200);
  press('ArrowRight');
  spin(20, 40);
  assert.equal(look(), 'scv');
  assert.equal(el('scv').scrollTop, 0, 'the swipe was meant for the slide before');
});

test('a spin that finds no further slide can turn back at once', t => {
  openDeck(t, '#s8', { tall: { s8: 1600 } });
  el('s8').scrollTop = 800;
  spin(3, 100);
  spin(3, -100);
  assert.equal(look(), 's8');
  assert.equal(el('s8').scrollTop, 500);
});

test('the spin that opens a slide is no touch, however long it is', async t => {
  openDeck(t, '', { tall: { sdhis: 1600 } });
  spin(100, 40);
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} #sdhis`]);
});

test('a second spin counts as a touch, however soon the reader begins to read', async t => {
  openDeck(t, '', { tall: { sdhis: 1600 } });
  spin(1, 100);
  page.wait(300);
  spin(1, 40);
  assert.equal(el('sdhis').scrollTop, 40);
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), []);
  assert.match(banner(), /다음 슬라이드로 이동하면 적용합니다/);
});

test('small wheel deltas read a slide but never leave it', t => {
  openDeck(t, '#sdhis', { tall: { sdhis: 1000 } });
  spin(200, 4);
  assert.equal(el('sdhis').scrollTop, 200);
  page.wait(300);
  spin(400, 4);
  assert.equal(look(), 'sdhis');
  page.wait(300);
  for (const delta of [1, 3, 7, 14]) spin(1, delta);
  assert.equal(look(), 's3', 'a spin that starts slowly still counts');
});

test('the wheel works over the header and ignores zoom, sideways turns and form fields', t => {
  const field = new El('input', { type: 'email' });
  openDeck(t, '#sdhis', { tall: { sdhis: 1000 }, inside: { sdhis: [field] } });
  spin(1, 100, { over: el('cv') });
  assert.equal(el('sdhis').scrollTop, 100);
  const event = dispatch(el('cv'), 'wheel', { deltaX: 0, deltaY: 0.5, timeStamp: page.now });
  assert.equal(event.defaultPrevented, true, 'the deck scrolls here, so the browser must not do it as well');
  spin(1, 100, { over: el('cv') });
  page.wait(300);
  spin(3, 100, { ctrlKey: true });
  spin(3, 50, { deltaX: 90 });
  spin(3, 100, { over: field });
  assert.equal(look(), 'sdhis');
  page.wait(300);
  spin(1, 100, { over: el('cv') });
  assert.equal(look(), 's3');
});

for (const { name, points, over = () => el('s3'), opens = 's3' } of [
  { name: 'a swipe to the left opens the next slide', points: [[600, 300], [500, 305], [420, 310]], opens: 'scv' },
  { name: 'a swipe to the right opens the previous slide', points: [[300, 300], [380, 296], [480, 290]], opens: 'sdhis' },
  { name: 'a drag that begins downwards and ends sideways only scrolls', points: [[600, 300], [590, 400], [400, 420]] },
  { name: 'a steep swipe does not move', points: [[600, 300], [500, 390]] },
  { name: 'a short swipe does not move', points: [[600, 300], [560, 300]] },
  { name: 'a swipe over a wide example scrolls the example', points: [[600, 300], [420, 300]], over: () => el('wide') },
  { name: 'a swipe on a link does not move', points: [[600, 300], [420, 300]], over: () => el('link') },
]) {
  test(name, t => {
    const wide = Object.assign(new El('pre', { id: 'wide' }), { css: { overflowX: 'auto' }, scrollWidth: 2000 });
    openDeck(t, '#s3', { inside: { s3: [wide, new El('a', { id: 'link', href: 'https://example.com/' })] } });
    swipe(over(), ...points);
    assert.equal(look(), opens);
  });
}

test('two fingers and a cancelled touch do not move', t => {
  openDeck(t, '#s3');
  const [start, end] = [{ clientX: 600, clientY: 300 }, { clientX: 300, clientY: 300 }];
  for (const steps of [
    [['touchstart', { touches: [start, start] }]],
    [['touchstart', { touches: [start] }], ['touchmove', { touches: [start, end] }]],
    [['touchstart', { touches: [start] }], ['touchcancel']],
  ]) {
    for (const [type, fields] of steps) dispatch(el('s3'), type, fields);
    dispatch(el('s3'), 'touchend', { touches: [], changedTouches: [end] });
    assert.equal(look(), 's3');
  }
});

test('the closing slide is out of reach at once and off the screen after its animation', t => {
  openDeck(t, '#s3');
  const closing = () => document.querySelectorAll('.is-leaving').map(slide => slide.id);
  press('ArrowRight');
  assert.equal(look(), 'scv');
  assert.deepEqual(closing(), ['s3']);
  page.wait(520);
  assert.deepEqual(closing(), []);
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowLeft']) {
    press(key);
    page.wait(100);
  }
  assert.equal(look(), 's3', 'a slide that opens again during its animation');
  assert.deepEqual(closing(), ['scv']);
  page.wait(420);
  assert.deepEqual(closing(), []);
  assert.equal(look(), 's3');
});

test('back and forward are handled once and add no history', async t => {
  openDeck(t);
  press('ArrowRight');
  press('ArrowRight');
  await page.answer(LOADED);
  assert.equal(history.length, 3);
  for (const [step, slide] of [['back', 'sdhis'], ['back', 's0'], ['forward', 'sdhis'], ['forward', 's3']]) {
    const checks = page.screen.navSeq;
    history[step]();
    assert.equal(look(), slide);
    assert.equal(page.screen.navSeq, checks + 1, 'popstate and hashchange are one move');
    await page.answer(LOADED);
  }
  // Two fast steps back can deliver both popstate events before the first hashchange.
  const late = [history.travel(-1), history.travel(-1)];
  for (const send of late) send();
  assert.equal(look(), 's0');
  assert.equal(history.length, 3);
  history.forward();
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} #sdhis`], 'a step back or forward also loads a new deployment');
});

test('old addresses are replaced and unknown ones open the cover, at the start and by hand', t => {
  const old = Object.entries(LEGACY_SLIDE_ALIASES);
  assert.deepEqual(old, [['s4', 'sav'], ['s5', 'sav'], ['spr', 'sdr'], ['sw6', 'sw7']]);
  openDeck(t, '#s6');
  for (const [from, to] of [...old, ['no-such-slide', 's0'], ['%', 's0'], ['constructor', 's0']]) {
    page.jump('#' + from);
    assert.equal(look(), to);
    assert.equal(location.hash, '#' + to);
    assert.equal(history.length, 2, 'only the entry the reader made by hand');
    history.back();
    assert.equal(look(), 's6');
  }
  page.jump('#%73xc');
  assert.equal(document.querySelector('.slide.active').id, 'sxc', 'a percent-encoded address is a known one');
  page.screen.dispose();
  for (const [from, to] of old) {
    history.replaceState(null, '', '#' + from);
    page.screen = new DeckScreen({ root: document, version: service() });
    page.screen.mount();
    assert.equal(look(), to);
    assert.equal(location.hash, '#' + to);
    page.screen.dispose();
  }
});

test('a link to the CV opens at once, and a known deployment only changes its address', async t => {
  const deck = openDeck(t);
  click(el('cv'));
  assert.deepEqual(page.opened, [SITE + 'cv.html']);
  assert.equal(page.requests.length, 0, 'the CV checks the version itself');
  press('ArrowRight');
  press('Shift');
  await page.answer(DEPLOYED);
  click(el('cv'));
  assert.deepEqual(page.opened, [SITE + 'cv.html']);
  assert.deepEqual(page.assigned.length, 1);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} cv.html`]);
  deck.setEditState({ dirty: true });
  click(el('cv'));
  assert.equal(page.assigned.length, 2, 'text in the example does not hold a visitor back who asks for the CV');
  assert.equal(page.requests.length, 0);
  click(el('cv'), { ctrlKey: true });
  assert.equal(page.opened.length, 2, 'a new tab opens as the browser does it');
});

test('a late answer does not cancel a link that a screen reader has opened', async t => {
  openDeck(t);
  press('ArrowRight');
  click(el('cv'), { detail: 0 });
  assert.deepEqual(page.opened, [SITE + 'cv.html']);
  await page.answer(DEPLOYED);
  assert.deepEqual(page.replaced, []);
});

test('a link that asks for a new tab is left to the browser', async t => {
  openDeck(t);
  press('ArrowRight');
  press('Shift');
  await page.answer(DEPLOYED);
  assert.match(banner(), /새 버전이 배포됐습니다/);
  el('cv').setAttribute('target', '_blank');
  click(el('cv'));
  assert.deepEqual(page.opened, [SITE + 'cv.html']);
  assert.deepEqual(page.assigned, []);
});

test('the first check loads a new deployment on the opened slide before the reader starts', async t => {
  await boot(t, 'main.js', '#spr', deckContent());
  assert.equal(look(), 'sdr');
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} #sdr`]);
});

test('a reload that still delivers the old build is not repeated without the reader', async t => {
  await boot(t, 'main.js', `?_axp=${DEPLOYED}-1234#sdr`, deckContent());
  await page.answer(DEPLOYED);
  assert.deepEqual(page.replaced, []);
  assert.equal(location.href, SITE + '#sdr');
  assert.match(banner(), /새 버전이 배포됐습니다/);
  for (const type of ['focus', 'pageshow']) dispatch(window, type, { persisted: true });
  await page.answer(DEPLOYED);
  assert.deepEqual(page.replaced, []);
  press('ArrowRight');
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} #sxc`], 'one move tries once more');
});

test('the first check of the deck keeps the slide that was opened while it was running', async t => {
  await boot(t, 'main.js', `?_axp=${LOADED}-1234#s3`, deckContent());
  press('ArrowRight');
  await page.answer(LOADED);
  assert.equal(look(), 'scv');
  assert.equal(location.href, SITE + '#scv');
  assert.deepEqual(page.replaced, []);
});

for (const { name, act } of [
  { name: 'has scrolled', act: () => spin(2, 100) },
  { name: 'has touched the screen', act: () => dispatch(el('s0'), 'touchstart', { touches: [] }) },
]) {
  test(`the first check does not take the page away from a reader who ${name}`, async t => {
    await boot(t, 'main.js', '', deckContent({ tall: { s0: 2000 } }));
    act();
    await page.answer(DEPLOYED);
    assert.deepEqual(page.replaced, []);
    assert.match(banner(), /다음 슬라이드로 이동하면 적용합니다/);
    press('ArrowRight');
    await page.answer(DEPLOYED);
    assert.deepEqual(page.reloads(), [`${DEPLOYED} #sdhis`]);
  });
}

test('the first check does not lead back to the slide that the reader has left by address', async t => {
  await boot(t, 'main.js', '', deckContent());
  page.jump('#s6');
  await page.answer(DEPLOYED);
  assert.equal(look(), 's6');
  assert.deepEqual(page.reloads(), [`${DEPLOYED} #s6`]);
});

function cvContent() {
  return [
    Object.assign(new El('meta', { name: 'app-build-id' }), { content: LOADED }),
    new El('a', { id: 'skip', href: '#main' }),
    new El('a', { id: 'to-career', href: '#career' }),
    new El('a', { id: 'to-about', href: '#about' }),
    new El('a', { id: 'to-deck', href: 'index.html#sdhis' }),
    new El('a', { id: 'to-slide', href: './#spgt' }),
    new El('a', { id: 'other-project', href: '/other/?view=sources' }),
    new El('a', { id: 'other-site', href: 'https://example.com/#career' }),
    new El('a', { id: 'mail', href: 'mailto:contact' }),
    new El('a', { id: 'phone', href: 'tel:000' }),
    new El('a', { id: 'pdf', href: 'portfolio.pdf', download: '' }),
    new El('p', { id: 'cv-update-status' }),
    new El('main', { id: 'main' }, new El('section', { id: 'about' }), new El('section', { id: 'career' })),
  ];
}

function openCv(t, hash = '', effects = {}) {
  openPage(t, 'cv.html' + hash, cvContent());
  const cv = page.screen = new CvScreen({ root: document, version: service(), ...effects });
  cv.mount();
  return cv;
}

const cvBanner = () => banner('cv-update-status');

test('a link inside the CV is followed by the browser before the version is known', async t => {
  openCv(t);
  click(el('to-career'));
  assert.equal(location.href, SITE + 'cv.html#career');
  assert.deepEqual(page.shown, ['career']);
  assert.equal(page.start, '#career', 'Tab continues in the opened section');
  assert.equal(page.requests.length, 1);
  await page.answer(LOADED);
  assert.deepEqual(page.shown, ['career']);
  assert.deepEqual(page.replaced, []);
  assert.equal(history.length, 2);
  click(el('to-career'));
  assert.deepEqual(page.shown, ['career', 'career'], 'the same link scrolls again');
  assert.equal(history.length, 2);
  await page.loseNetwork();
  assert.deepEqual(page.replaced, []);
  click(el('skip'));
  assert.equal(page.start, '#main', 'the skip link moves the start of the keyboard order');
});

for (const { name, hash, act } of [
  { name: 'a link inside the CV', hash: '', act: () => click(el('to-career')) },
  { name: 'an address of the CV with a section', hash: '#career', act: () => {} },
]) {
  test(`${name} shows the sections that were waiting for their animation`, t => {
    const synced = [];
    const effect = name => ({ syncScope: (scope, options) => synced.push([name, scope, options]), dispose() {} });
    openCv(t, hash, { reveal: effect('reveal'), countUp: effect('countUp') });
    act();
    assert.deepEqual(page.shown, ['career']);
    assert.deepEqual(synced, [['reveal', null, { immediate: true }], ['countUp', null, { settleAbove: true }]]);
  });
}

test('the CV loads a new deployment in the opened section, in place of the entry of the jump', async t => {
  openCv(t);
  click(el('to-about'));
  click(el('to-career'));
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} cv.html#career`]);
  assert.deepEqual(page.assigned, []);
});

for (const type of TOUCHES) {
  test(`${type} after a jump keeps the CV and leaves the update to the next jump`, async t => {
    openCv(t);
    click(el('to-career'));
    dispatch(el('career'), type, { key: 'Tab', deltaX: 0, deltaY: 1 });
    await page.answer(DEPLOYED);
    assert.deepEqual(page.replaced, []);
    assert.match(cvBanner(), /새 버전이 배포됐습니다/);
    click(el('to-about'));
    await page.answer(DEPLOYED);
    assert.deepEqual(page.reloads(), [`${DEPLOYED} cv.html#about`]);
  });
}

test('back during the check does not lead to the section that the reader has left', async t => {
  openCv(t);
  click(el('to-about'));
  await page.answer(LOADED);
  click(el('to-career'));
  history.back();
  await page.answer(DEPLOYED);
  assert.equal(location.hash, '#about');
  assert.deepEqual(page.replaced, []);
  assert.match(cvBanner(), /새 버전이 배포됐습니다/);
});

test('a lost network never stops a jump in the CV, only the reload', async t => {
  openCv(t);
  click(el('to-career'));
  dispatch(el('career'), 'wheel');
  await page.answer(DEPLOYED);
  assert.deepEqual(page.shown, ['career']);
  assert.match(cvBanner(), /새 버전이 배포됐습니다/);
  click(el('to-about'));
  await page.loseNetwork();
  assert.deepEqual(page.shown, ['career', 'about']);
  assert.deepEqual(page.replaced, []);
});

test('a link from the CV to another page opens at once, and a known deployment only changes its address', async t => {
  openCv(t);
  for (const id of ['to-deck', 'to-slide', 'other-project', 'other-site', 'mail', 'phone', 'pdf']) click(el(id));
  const plain = ['work/index.html#sdhis', 'work/#spgt', 'other/?view=sources'].map(path => 'https://example.org/' + path);
  assert.deepEqual(page.opened, [...plain, 'https://example.com/#career',
    'mailto:contact', 'tel:000', SITE + 'portfolio.pdf']);
  assert.equal(page.requests.length, 0, 'the other page checks the version itself');

  click(el('to-career'));
  dispatch(el('career'), 'wheel');
  await page.answer(DEPLOYED);
  page.opened = [];
  for (const id of ['to-deck', 'to-slide']) click(el(id));
  assert.deepEqual(page.opened, []);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} index.html#sdhis`, `${DEPLOYED} #spgt`]);
  for (const id of ['other-project', 'other-site', 'mail', 'phone', 'pdf']) click(el(id));
  assert.equal(page.opened.length, 5, 'addresses of other sites and projects stay as they are');
  assert.equal(page.opened[0], 'https://example.org/other/?view=sources');

  page.opened = [];
  click(el('to-deck'), { ctrlKey: true });
  assert.equal(page.opened.length, 1, 'a new tab opens as the browser does it');
});

test('a return to the CV tab shows a new deployment but does not load it', async t => {
  openCv(t);
  for (const [target, type] of [[window, 'focus'], [document, 'visibilitychange'], [window, 'pageshow']]) {
    dispatch(target, type, { persisted: true });
    await page.answer(DEPLOYED);
    assert.match(cvBanner(), /새 버전이 배포됐습니다/);
    dispatch(target, type, { persisted: true });
    await page.answer(LOADED);
    assert.equal(cvBanner(), '', 'a rollback takes the message back');
  }
  assert.deepEqual(page.reloads(), []);
});

test('the style sheet scrolls the CV to a section, without animation when the reader prefers less motion', async () => {
  const css = await readFile(new URL('../src/css/cv-base.css', import.meta.url), 'utf8');
  const [usual, reduced, ...rest] = css.split(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.equal(rest.length, 0);
  assert.match(usual, /(?:^|\})\s*html\s*\{[^}]*\bscroll-behavior:\s*smooth\b/);
  assert.match(reduced, /^\s*\{\s*html\s*\{[^}]*\bscroll-behavior:\s*auto\b/);
});

test('a disposed CV ignores the answer it was waiting for', async t => {
  const cv = openCv(t);
  click(el('to-career'));
  cv.dispose();
  await page.answer(DEPLOYED);
  assert.deepEqual(page.replaced, []);
  assert.equal(window.listeners.length + document.listeners.length, 0);
});

test('the first check of the CV loads a new deployment only for a reader who has not started', async t => {
  await boot(t, 'cv-main.js', 'cv.html#career', cvContent());
  await page.answer(DEPLOYED);
  assert.deepEqual(page.reloads(), [`${DEPLOYED} cv.html#career`]);
});

for (const { name, act } of [
  { name: 'has scrolled', act: () => dispatch(el('about'), 'wheel') },
  { name: 'has edited the address', act: () => page.jump('#about') },
]) {
  test(`the first check does not take the CV away from a reader who ${name}`, async t => {
    await boot(t, 'cv-main.js', 'cv.html', cvContent());
    act();
    await page.answer(DEPLOYED);
    assert.deepEqual(page.replaced, []);
    assert.match(cvBanner(), /새 버전이 배포됐습니다/);
  });
}

test('the first check of the CV keeps the section that was opened while it was running', async t => {
  await boot(t, 'cv-main.js', `cv.html?_axp=${LOADED}-1234#about`, cvContent());
  click(el('to-career'));
  await page.answer(LOADED);
  assert.equal(location.href, SITE + 'cv.html#career');
  assert.deepEqual(page.replaced, []);
});
