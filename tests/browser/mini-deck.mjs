// A deck without a browser. It lets Node try the scenarios and their functions for the page. As in a browser, a function
// travels as text and finds only the names of the page. The layout is fixed: a letter is 10 px wide, a line 20 px high.
import vm from 'node:vm';

const WIDTH = 1366;
const HEIGHT = 641;
const HEADER = 76;
const BAR = 77;

const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });

class Element {
  constructor(localName, { id = '', className = '', style = {}, size = null, attributes = {}, open = false } = {}, children = []) {
    Object.assign(this, { localName, id, style, size, attributes, open, children, parentElement: null, scrollTop: 0, dataset: {} });
    this.classList = { contains: name => className.split(' ').includes(name) };
    for (const child of children) child.parentElement = this;
  }

  getAttribute(name) { return this.attributes[name] ?? null; }
  getAnimations() { return []; }
  get slide() { return this.localName === 'section' ? this : this.parentElement.slide; }
  getBoundingClientRect() {
    const { left = 0, top = 0, width = WIDTH, height = 10000 } = this.size ?? {};
    return box(left, top - (this.localName === 'section' ? 0 : this.slide.scrollTop), width, height);
  }
}

// element('p', { … }, text(120, 'words at 120 px from the top of the slide'))
export const element = (localName, options, ...children) => new Element(localName, options, children);
export const text = (top, data, left = 100) => ({ data, top, left, parentElement: null });
export const slide = (id, height, ...children) => Object.assign(element('section', { id, size: { height: HEIGHT } }, ...children), {
  scrollHeight: height,
  clientHeight: HEIGHT,
  clientWidth: WIDTH,
});

const textsOf = node => (node.children ?? [node]).flatMap(child => (child.children ? textsOf(child) : [child]));

// The page interface over these slides. The deck behaves wrongly with
//   step (pixels of one press), jump(id, direction) (another slide than the next one), stuck (the id where Space stops working),
//   keepsFocus (the pressed button keeps the keys)
// `faces` are the states of the web fonts, one for each, and `fonts` is their common state. `names` are further names of the page.
export function miniPage(slides, {
  tick, step = 402, jump = () => null, stuck = null, keepsFocus = false, aliases = {}, faces = ['loaded'], fonts = 'loaded', names = {},
} = {}) {
  let current = slides[0];
  let focus = null;
  const listeners = {};
  const find = id => slides.find(({ id: name }) => name === id);
  const header = element('header', { size: { height: HEADER } });
  const nav = element('div', { size: { top: HEIGHT - 60, height: 44 } });
  for (const bar of [header, nav]) bar.parentElement = { slide: { scrollTop: 0 } };
  const root = { classList: { contains: name => name === 'js' }, dataset: { part: 'main' } };

  const button = { id: 'next', addEventListener: (type, listener) => { listeners[`next ${type}`] = listener; } };

  const page = vm.createContext({
    ...names,
    innerHeight: HEIGHT,
    location: { hash: '' },
    CSSTransition: class {},
    NodeFilter: { SHOW_TEXT: 4 },
    addEventListener: (type, listener) => { listeners[type] = listener; },
    getComputedStyle: (el, pseudo) => (pseudo ? { height: `${BAR}px`, borderTopWidth: '1px' }
      : { opacity: '1', visibility: 'visible', overflowX: 'visible', overflowY: 'visible', ...el.style }),
    document: {
      documentElement: root,
      get activeElement() { return focus; },
      readyState: 'complete',
      fonts: Object.assign(faces.map(status => ({ status })), { status: fonts }),
      getElementById: find,
      querySelector: selector => ({ '#deck > .slide.active': current, '.site-header': header, '.nav': nav, '#next': button, ...names.elements })[selector] ?? null,
      createRange: () => ({
        setStart(node, start) { Object.assign(this, { node, start }); },
        setEnd(node, end) { this.end = end; },
        getClientRects() {
          const { node, start, end } = this;
          return [box(node.left + start * 10, node.top - node.parentElement.slide.scrollTop, (end - start) * 10, 20)];
        },
      }),
      createTreeWalker(start) {
        const texts = textsOf(start);
        return { nextNode() { this.currentNode = texts.shift(); return this.currentNode ?? null; } };
      },
    },
  });
  page.window = page;

  const show = next => {
    current = next;
    current.scrollTop = 0;
    page.location.hash = `#${current.id}`;
  };
  const turn = direction => {
    const next = find(jump(current.id, direction)) ?? slides[slides.indexOf(current) + direction];
    if (next) show(next);
  };
  const read = direction => {
    const left = direction > 0 ? current.scrollHeight - HEIGHT - current.scrollTop : current.scrollTop;
    if (left > 2) current.scrollTop += direction * Math.min(step, left);
    else turn(direction);
    listeners.scrollend?.();
  };
  const click = () => {
    focus = keepsFocus ? button : null;
    listeners['next click']?.();
    turn(1);
  };

  return {
    goto: async url => {
      const { hash, search } = new URL(url);
      const id = hash.slice(1);
      page.location.search = search;
      show(find(aliases[id] ?? id) ?? slides[0]);
    },
    setViewport: async () => {},
    media: async () => {},
    wait: async milliseconds => tick(milliseconds),
    click: async () => click(),
    press: async key => {
      listeners.keydown?.({ key });
      if (key.startsWith('Arrow')) turn(key === 'ArrowRight' ? 1 : -1);
      else if (focus) click();
      else if (current.id !== stuck) read(key === 'Space' ? 1 : -1);
    },
    evaluate: async (question, argument = null) => {
      const answer = await vm.runInContext(`(${question})`, page)(argument);
      return answer === undefined ? undefined : JSON.parse(JSON.stringify(answer));
    },
  };
}

// The same with documents from the test server: a click also asks for the version, and a new version loads the page again.
// It behaves wrongly when it `waits` for the answer before it moves, moves `late` (in milliseconds), never reloads, or `loops`.
export function miniApp(slides, { tick, url, waits = false, late = 0, reloads = true, loops = false }) {
  let page;
  let due = null; // the move that is still to come
  const gone = () => {}; // The test is over, and the server has closed.
  const ask = async (address, options) => {
    const answer = await fetch(address, options);
    return address.includes('.json') || options ? answer.json() : answer.text();
  };
  const open = async address => {
    const checks = [];
    const html = await ask(address.split('#')[0]);
    const [, build] = /app-build-id" content="([^"]+)"/.exec(html);
    const names = { fetch, performance: { getEntriesByType: () => checks }, elements: { 'meta[name="app-build-id"]': { content: build } } };
    const mine = page = miniPage(slides, { tick, names });
    await page.goto(address);
    const check = async () => {
      const name = `${url}version.json?_axp_check=1`;
      const { buildId } = await ask(name);
      checks.push({ name, responseEnd: 1 });
      return buildId;
    };
    mine.click = async () => {
      const answer = check();
      if (late) due = { at: Date.now() + late, page: mine };
      else if (!waits) await mine.press('ArrowRight');
      answer.then(async next => {
        if (waits) await mine.press('ArrowRight');
        if (loops || (reloads && next !== build)) await open(`${url}#${(await mine.evaluate(() => location.hash)).slice(1)}`);
      }).catch(gone);
    };
    check().catch(gone);
  };
  return {
    goto: open,
    setViewport: async () => {},
    media: async () => {},
    wait: async milliseconds => {
      tick(milliseconds);
      if (due && due.at <= Date.now()) {
        await due.page.press('ArrowRight');
        due = null;
      }
      // A question to the server gives the other answers the time to arrive.
      await ask(`${url}404.html`);
    },
    click: selector => page.click(selector),
    evaluate: (question, argument) => page.evaluate(question, argument),
  };
}
