// The parts of the browser test that need no browser. tests/public-files.test.mjs loads this file, so "npm test" runs it.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rmdir, symlink, unlink } from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import vm from 'node:vm';
import { FLOW_WIDTH } from '../../src/js/shared/reading-flow.js';
import { APPENDIX_SLIDE_IDS, MAIN_SLIDE_IDS } from '../../src/js/shared/routes.js';
import { buildScript, lengthOnWindows, readResult, readScenarios } from './aside.mjs';
import { chooseBrowser, startChrome } from './chrome.mjs';
import { element, miniApp, miniFlow, miniPage, slide, text } from './mini-deck.mjs';
import { pick, plan, print } from './plan.mjs';
import { faults } from './run.mjs';
import * as scenarios from './scenarios.mjs';
import { contentType, siteFile, startServer } from './server.mjs';

const { addStop, addresses, aim, deployment, keysAfterClick, newReading, unknownAddress, unread, walk } = scenarios;
const root = fileURLToPath(new URL('../../', import.meta.url));

// fetch() would tidy the address up before it sends it.
const ask = (url, { method = 'GET', path = new URL(url).pathname } = {}) => new Promise((done, fail) => {
  http.request(url, { method, path }, response => {
    let body = '';
    response.setEncoding('utf8').on('data', part => { body += part; }).on('end', () => done({ status: response.statusCode, headers: response.headers, body }));
  }).on('error', fail).end();
});

test('the server gives out the public files and nothing else', async t => {
  const server = await startServer({ root });
  t.after(() => server.close());

  for (const [file, type] of [
    ['', 'text/html; charset=utf-8'],
    ['cv.html', 'text/html; charset=utf-8'],
    ['version.json', 'application/json; charset=utf-8'],
    ['jeon-munjun-portfolio.pdf', 'application/pdf'],
    ['assets/og-card.png', 'image/png'],
    ['src/js/main.js', 'text/javascript; charset=utf-8'],
  ]) {
    const { status, headers } = await ask(server.url + file, { method: 'HEAD' });
    assert.deepEqual([file, status, headers['content-type'], headers['cache-control']], [file, 200, type, 'no-store']);
    assert.ok(Number(headers['content-length']) > 0);
  }
  assert.equal(contentType('font.woff2'), 'font/woff2');
  assert.equal(contentType('noname'), 'application/octet-stream');

  const page = await ask(`${server.url}404.html`);
  for (const path of [
    'no/such/page', '.git/config', 'assets/.hidden', '..%2f..%2fpackage.json', '%5c..%5cpackage.json', 'C:%5cfile.txt',
    'index.html%00.png', 'assets//og-card.png', '%zz',
  ]) {
    const answer = await ask(server.url, { path: `/ax-portfolio/${path}` });
    assert.deepEqual([path, answer.status, answer.body === page.body], [path, 404, true]);
  }
  for (const path of ['/package.json', '/ax-portfolio/../package.json', '/ax-portfolio/%2e%2e/package.json', '/']) {
    const answer = await ask(server.url, { path });
    assert.deepEqual([path, answer.status, answer.body.includes('ax-portfolio')], [path, 404, false]);
  }
  assert.equal((await ask(server.url, { method: 'POST' })).status, 405);
  assert.equal((await ask(server.control)).status, 405);
  assert.equal((await ask(server.url, { path: '/ax-portfolio' })).headers.location, '/ax-portfolio/');
  assert.equal((await ask(`${server.url}assets`)).headers.location, '/ax-portfolio/assets/');
  assert.equal(siteFile(root, '/ax-portfolio/index.html'), siteFile(root, '/ax-portfolio/'));
});

test('the server holds version.json back and names another build in the page and in the version file', async t => {
  const held = [];
  const server = await startServer({ root, later: (reply, delay) => held.push({ reply, delay }) });
  t.after(() => server.close());
  const change = async body => {
    const answer = await fetch(server.control, { method: 'POST', body });
    return answer.ok ? answer.json() : answer.status;
  };
  const built = async file => /<meta name="app-build-id" content="([^"]+)"/.exec((await ask(server.url + file)).body)[1];

  const own = JSON.parse((await ask(`${server.url}version.json`)).body).buildId;
  assert.equal(await built('index.html'), own);
  assert.deepEqual(await change('{}'), { build: '', delay: 0, pages: 1, asked: 1, answered: 1, waiting: 0 });

  assert.equal((await change('{"build":"axp-next","delay":1500}')).build, 'axp-next');
  const late = ask(`${server.url}version.json?_axp_check=1`);
  while (!held.length) await new Promise(setImmediate);
  assert.equal(held[0].delay, 1500);
  assert.equal(server.report().waiting, 1);
  held[0].reply();
  assert.equal(JSON.parse((await late).body).buildId, 'axp-next');
  assert.equal(server.report().waiting, 0);

  assert.equal(await built(''), 'axp-next');
  assert.equal(await built('cv.html'), 'axp-next');
  const page = (await ask(server.url)).body;
  assert.ok(page.includes(`portfolio.${own}.css`), 'the files of the build keep their names');
  assert.equal(server.report().pages, 3);
  assert.equal(await change('not json'), 400);
  assert.equal(await change(`"${'x'.repeat(5000)}"`), 400);
  assert.equal((await change('{"build":"","delay":0}')).build, '');
  assert.equal(await built(''), own);
});

const word = (key, top, more = {}) => ({ key, text: key, top, bottom: top + 20, left: 100, right: 160, opacity: 1, cut: false, ...more });
const band = { top: 76, bottom: 563, width: 1366 };
const read = (stops, moving) => {
  const reading = newReading();
  for (const words of stops) addStop(reading, { ...band, words });
  return unread(reading, moving);
};

test('a word is read only when one stop shows it completely', () => {
  assert.deepEqual(read([[word('at-the-top', 76), word('at-the-bottom', 543)]]), []);
  assert.deepEqual(read([[word('under', 74), word('the', 80), word('bar', 545), word('again', 600)]]), ['under', 'bar again']);
  // Two halves at two stops are not one readable word.
  assert.deepEqual(read([[word('halved', 555)], [word('halved', 66)]]), ['halved']);
  assert.deepEqual(read([[word('later', 700)], [word('later', 298)]]), []);
  assert.deepEqual(read([[word('faint', 300, { opacity: 0.4 }), word('cut', 300, { cut: true })]]), ['faint cut']);
  assert.deepEqual(read([[word('left', 300, { left: -20 }), word('right', 300, { right: 1380 })]]), ['left right']);
});

test('while examples move, only the words that stay have to be read', () => {
  const stops = [[word('fixed', 700), word('swapped', 900)], [word('fixed', 700)]];
  assert.deepEqual(read(stops), ['fixed swapped']);
  assert.deepEqual(read(stops, true), ['fixed']);
});

// Lines of ten words from the top of a slide to its end, as the real slides have them: free space for both bars at the ends.
const lines = (name, count) => Array.from({ length: count }, (_, index) => element('p', {}, text(98 + index * 30, `${name} line ${index} `.repeat(3))));
const deck = () => [slide('one', 641, ...lines('one', 5)), slide('two', 1700, ...lines('two', 50)), slide('three', 900, ...lines('three', 20))];
const play = (t, slides, options, args) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const page = miniPage(slides, { tick: milliseconds => t.mock.timers.tick(milliseconds), ...options });
  return walk(page, { url: 'http://127.0.0.1/ax-portfolio/', ids: ['one', 'two', 'three'], ...args });
};

test('the walk with Space passes on a deck that shows everything', async t => {
  const { problems, note } = await play(t, deck(), {}, { back: true });
  assert.deepEqual(problems, []);
  assert.equal(note, '화면 3개, 멈춘 곳 7번, 낱말 675개, 웹 글꼴로 잼');
});

test('the walk with movement ends at the end of each scroll', async t => {
  assert.deepEqual((await play(t, deck(), {}, { motion: true })).problems, []);
});

test('the walk says when it read without the web font, or before the page had come to rest', async t => {
  // Another font breaks the lines elsewhere. That is no fault of the page, but the result then says less.
  for (const [options, end] of [
    [{ faces: [] }, '웹 글꼴 없이 잰 곳 7번'],
    [{ faces: ['error', 'unloaded'] }, '웹 글꼴 없이 잰 곳 7번'],
    [{ fonts: 'loading' }, '웹 글꼴로 잼, 글꼴이나 움직임이 4초 안에 끝나지 않은 곳 7번'],
  ]) {
    const { problems, note } = await play(t, deck(), options);
    assert.deepEqual([problems, note], [[], `화면 3개, 멈춘 곳 7번, 낱말 675개, ${end}`]);
    t.mock.timers.reset();
  }
});

for (const [name, options, expected] of [
  ['steps that are too long', { step: 700 }, /^#two: Space만으로 읽을 수 없는 글 \d+곳: two line 1[56]/],
  ['a slide that is left out', { jump: id => (id === 'one' ? 'three' : null) }, /^Space로 읽는 순서가 다릅니다: one three$/],
  ['a key that does nothing', { stuck: 'two' }, /^#two: Space 키를 눌러도 움직이지 않습니다\. \{.*"key":"Space"/],
]) {
  test(`the walk reports ${name}`, async t => {
    const { problems } = await play(t, deck(), options);
    assert.match(problems.join('\n'), new RegExp(expected.source, 'm'));
  });
}

test('the walk reports a last slide that Space leaves, and a wrong way back', async t => {
  const slides = [...deck(), slide('other-part', 641, ...lines('other', 5))];
  assert.deepEqual((await play(t, slides)).problems, ['#three의 끝에서 Space를 누르면 #other-part로 움직입니다.']);
  t.mock.timers.reset();
  const { problems } = await play(t, deck(), { jump: (id, direction) => (direction < 0 && id === 'three' ? 'one' : null) }, { back: true });
  assert.deepEqual(problems, ['Shift+Space로 돌아가는 순서가 다릅니다: three one']);
});

test('the walk asks for all text that is meant for the eye, and for no other text', async t => {
  const hidden = { overflowX: 'hidden', overflowY: 'hidden' };
  const slides = [slide(
    'one',
    641,
    ...lines('plain', 3),
    element('p', { attributes: { 'aria-hidden': 'true' } }, text(2000, 'silent decoration')),
    element('p', { attributes: { 'aria-hidden': 'true' }, className: 'big countup-value' }, text(2030, '1,234')),
    element('p', { style: hidden, size: { left: 100, top: 300, width: 1, height: 1 } }, text(2060, 'for screen readers')),
    element('p', { style: { visibility: 'hidden' } }, text(2090, 'other example')),
    element('details', {}, element('summary', {}, text(2120, 'open me')), element('div', {}, text(2150, 'folded away'))),
    element('details', { open: true }, element('summary', {}, text(330, 'close me')), element('div', {}, text(2180, 'unfolded'))),
    element('p', { style: { opacity: '0.2' } }, element('b', {}, text(360, 'faint'))),
    element('pre', { style: hidden, size: { left: 100, top: 390, width: 300, height: 40 } }, text(390, 'inside'), text(450, 'below the frame')),
  )];
  const { problems } = await play(t, slides, {}, { ids: ['one'] });
  assert.deepEqual(problems, ['#one: Space만으로 읽을 수 없는 글 3곳: 1,234 open me / unfolded faint / below the frame']);
});

test('the walk with movement waits for text that is fading in, but not for ever', async t => {
  // Half a second after the start the text is there. It never comes in the second deck.
  const fading = visible => [slide('one', 641, ...lines('plain', 5), element('p', { style: { get opacity() { return Date.now() >= visible ? '1' : '0.2'; } } }, text(300, 'late')))];
  assert.deepEqual((await play(t, fading(500), {}, { ids: ['one'], motion: true })).problems, []);
  t.mock.timers.reset();
  assert.deepEqual((await play(t, fading(Infinity), {}, { ids: ['one'], motion: true })).problems, ['#one: Space만으로 읽을 수 없는 글 1곳: late']);
});

test('the walk with movement counts the words that it does not ask for', async t => {
  // At the second stop the example has one more piece of text. So the three words behind it are in three new places, and
  // their three old places have lost them. The first of these holds an "x" now. It must not count as a word that stayed.
  const example = element('code', {});
  Object.defineProperty(example, 'children', {
    get: () => Array.from({ length: example.slide.scrollTop ? 2 : 1 }, (_, index) => Object.assign(text(300, 'x', 100 + index * 20), { parentElement: example })),
  });
  const slides = [slide('one', 900, ...lines('plain', 5), example, element('p', {}, text(870, 'behind the bar')))];
  const { problems, note } = await play(t, slides, {}, { ids: ['one'], motion: true });
  assert.deepEqual(problems, []);
  assert.match(note, /, 글이 바뀌어 따지지 않은 낱말 6개, 웹 글꼴로 잼$/);
});

test('a slide without text does not pass', async t => {
  const { problems } = await play(t, [slide('one', 641)], {}, { ids: ['one'] });
  assert.deepEqual(problems, ['#one: 화면에서 낱말을 0개만 찾았습니다.']);
});

test('each address has to open its own slide', async t => {
  t.mock.timers.enable({ apis: ['Date'] });
  const page = miniPage(deck(), { tick: milliseconds => t.mock.timers.tick(milliseconds), aliases: { old: 'two' } });
  const url = 'http://127.0.0.1/ax-portfolio/';
  assert.deepEqual((await addresses(page, { url, targets: [['three', 'three'], ['old', 'two']] })).problems, []);
  assert.deepEqual((await addresses(page, { url, targets: [['gone', 'three']] })).problems, [
    '#gone 주소가 #three 대신 #one 화면을 엽니다.',
    '#gone 주소를 열면 주소창에 #one가 남습니다.',
  ]);
});

test('two addresses in a row that do not open end the check, a single one does not', async t => {
  t.mock.timers.enable({ apis: ['Date'] });
  const play = async broken => {
    const visited = [];
    const { problems, note } = await addresses({
      media: async () => {},
      setViewport: async () => {},
      wait: async milliseconds => t.mock.timers.tick(milliseconds),
      goto: async url => { visited.push(url.split('#')[1]); },
      evaluate: async () => ({ ready: !broken.includes(visited.at(-1)), id: visited.at(-1), hash: visited.at(-1), fonts: true }),
    }, { url: '', targets: ['a', 'b', 'c', 'd', 'e'].map(id => [id, id]) });
    return [visited.join(''), problems.map(problem => problem.split(':')[0]), note];
  };
  assert.deepEqual(await play([]), ['abcde', [], '주소 5개']);
  assert.deepEqual(await play(['b', 'd']), ['abcde', ['#b', '#d'], '주소 5개']);
  assert.deepEqual(await play(['b', 'c', 'd']), ['abc', ['#b', '#c', '나머지 주소 2개는 열지 않았습니다.'], '주소 3개']);
});

test('a page that does not start is reported before a time limit ends the run', async t => {
  t.mock.timers.enable({ apis: ['Date'] });
  const tick = milliseconds => t.mock.timers.tick(milliseconds);
  // A job over its time is cancelled, and then no step keeps the pictures. So the test step has to end before the job.
  const workflow = await readFile(path.join(root, '.github/workflows/verify.yml'), 'utf8');
  const [job, step] = [...workflow.slice(workflow.indexOf('browser-checks:')).matchAll(/timeout-minutes: (\d+)/g)].map(([, minutes]) => minutes * 60000);
  assert.ok(step <= job - 180000, `the step may take ${step} ms of ${job} ms`);

  // Either the scripts of the page fail, or it does not load at all. The driver waits 30 seconds for that.
  for (const loading of [0, 30000]) {
    const page = {
      media: async () => {},
      setViewport: async () => {},
      press: async () => {},
      click: async () => {},
      wait: async milliseconds => tick(milliseconds),
      goto: async () => {
        tick(loading);
        if (loading) throw new Error('not loaded');
      },
      evaluate: async () => ({ ready: false, links: [] }),
    };
    const begin = Date.now();
    for (const { name, scenario, args } of plan({ url: '', control: '' })) {
      const start = Date.now();
      const { problems } = await scenarios[scenario](page, args).catch(error => ({ problems: [error.message] }));
      assert.ok(problems.length, name);
      // One call of the aside console may last two minutes.
      assert.ok(Date.now() - start <= 60000, `${name}: ${Date.now() - start} ms`);
    }
    assert.ok(Date.now() - begin < step, `all together: ${Date.now() - begin} ms`);
  }
});

test('a scenario that has nothing to check does not pass', async () => {
  const page = { media: async () => {}, setViewport: async () => {}, goto: async () => {} };
  for (const [scenario, args] of [
    ['addresses', { targets: [] }],
    ['widths', { parts: [], sizes: [{ width: 320, height: 568 }] }],
    ['widths', { parts: [['one']], sizes: [] }],
    ['withoutScript', { ids: [] }],
  ]) {
    const { problems } = await scenarios[scenario](page, { url: '', ...args });
    assert.deepEqual([scenario, problems], [scenario, ['확인한 것이 없습니다.']]);
  }
});

test('a click goes to the centre of an element that is in sight', () => {
  // `sights`: whether the point shows the element, before and after scrolling.
  const point = (...sights) => {
    let scrolled = 0;
    const el = {
      contains: other => other === el,
      getClientRects: () => [{ left: 10, top: 20, width: 100, height: 40 }, { left: 10, top: 60, width: 30, height: 40 }],
      scrollIntoView: () => { scrolled++; },
    };
    const document = { querySelector: () => (sights.length ? el : null), elementFromPoint: () => (sights.shift() ? el : null) };
    return { ...vm.runInNewContext(`(${aim})`, { document })('#next'), scrolled };
  };
  assert.deepEqual(point(true), { x: 60, y: 40, scrolled: 0 });
  assert.deepEqual(point(false, true), { x: 60, y: 40, scrolled: 1 });
  assert.match(point(false, false).error, /가려졌거나/);
  assert.match(point().error, /없습니다/);
});

test('an overflow is reported with the slide and the innermost element that causes it', async () => {
  const el = (name, right, ...children) => ({
    localName: 'div',
    children,
    textContent: ` ${name} text `,
    getAttribute: () => name,
    getBoundingClientRect: () => ({ left: 0, right }),
    contains(other) { return other === this || children.some(child => child.contains(other)); },
  });
  const all = node => node.children.flatMap(child => [child, ...all(child)]);
  const section = (scrollWidth, ...children) => ({ clientWidth: 320, scrollWidth, getBoundingClientRect: () => ({ left: 0 }), querySelectorAll: () => all({ children }) });
  const bar = (className, right) => ({ className, clientWidth: 300, scrollWidth: 300, getBoundingClientRect: () => ({ left: 0, right }) });
  const slides = { fits: section(320, el('fine', 320)), wide: section(360, el('outer', 360, el('inner', 360), el('fine', 300))), gone: { clientWidth: 0, scrollWidth: 0 } };
  const measure = async (ids, { page = 320, nav = 320 } = {}) => {
    let found;
    const document = {
      scrollingElement: { scrollWidth: page },
      getElementById: id => slides[id],
      querySelectorAll: () => [bar('site-header', 320), bar('nav', nav)],
    };
    // The function is not exported. The scenario hands it to the page.
    await scenarios.widths({
      media: async () => {},
      setViewport: async () => {},
      goto: async () => {},
      wait: async () => {},
      evaluate: async (question, argument) => {
        if (question.name === 'tooWide') found = vm.runInNewContext(`(${question})`, { document })(argument);
        return question.name === 'tooWide' ? found : { ready: true, fonts: true, id: ids[0] };
      },
    }, { url: '', flow: FLOW_WIDTH, parts: [ids], sizes: [{ width: 320, height: 568 }] });
    return found;
  };
  assert.equal((await measure(['fits'])).length, 0);
  assert.deepEqual([...await measure(['fits', 'wide', 'gone'])], ['#wide 360px > 320px: div.inner "inner text"', '#gone 보이지 않음']);
  assert.deepEqual([...await measure(['fits'], { page: 400, nav: 330 })], ['#fits 문서 400px', '#fits .nav']);
});

test('a window up to the border is measured as one page, a wider one slide by slide', async () => {
  const measured = async width => {
    const groups = [];
    let id;
    await scenarios.widths({
      media: async () => {},
      setViewport: async () => {},
      goto: async () => {},
      wait: async () => {},
      evaluate: async (question, argument) => {
        if (question.name === 'tooWide') groups.push([...argument.ids]);
        else if (argument) id = argument;
        return question.name === 'tooWide' ? [] : { ready: true, fonts: true, id };
      },
    }, { url: '', flow: FLOW_WIDTH, parts: [['one', 'two']], sizes: [{ width, height: 768 }] });
    return groups;
  };
  for (const width of [390, 768, 1024, FLOW_WIDTH]) assert.deepEqual(await measured(width), [['one', 'two']], `${width}px`);
  assert.deepEqual(await measured(FLOW_WIDTH + 1), [['one'], ['two']]);
});

const parts = [['one', 'two', 'stools', 'last'], ['tool', 'other']];
const readFlow = (t, options) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const page = miniFlow(parts, { tick: milliseconds => t.mock.timers.tick(milliseconds), ...options });
  return scenarios.flow(page, { url: 'http://127.0.0.1/ax-portfolio/', size: { width: 1024, height: 768 }, main: parts[0], appendix: parts[1] });
};

test('the flow passes on one long page that follows the reader and the chapter list', async t => {
  const { problems, note } = await readFlow(t);
  assert.deepEqual(problems, []);
  assert.equal(note, '본편 4개, 부록 2개, 목차에서 3번 이동, 목록과 #tool 사이 왕복');
});

for (const [name, options, expected] of [
  ['sections that do not follow each other', { overlaps: 'two' }, /^#two: 앞 화면 바로 아래에 이어지지 않습니다\(-40px\)/],
  ['a section that scrolls by itself', { scrolls: 'other' }, /^#other: 화면 안에서 따로 스크롤합니다/],
  ['a section that is too wide', { wide: 'stools' }, /^#stools 1054px > 1024px/],
  ['an address that stays while the reader scrolls', { deaf: true }, /^#two 화면까지 스크롤해도 주소가 바뀌지 않습니다/],
  ['a chapter list that does nothing', { dead: true }, /^목차에서 고른 #other 화면이 열리지 않습니다/],
  ['a chapter list that lands beside the section', { beside: 60 }, /^목차에서 고른 #other의 처음이 머리글 바로 아래에 오지 않습니다/],
]) {
  test(`the flow reports ${name}`, async t => {
    const { problems } = await readFlow(t, options);
    assert.match(problems[0] ?? '', expected);
  });
}

test('after a click on the button the keys have to belong to the slide', async t => {
  t.mock.timers.enable({ apis: ['Date'] });
  const tick = milliseconds => t.mock.timers.tick(milliseconds);
  const slides = () => [...deck(), slide('four', 641, ...lines('four', 5))];
  const args = { url: 'http://127.0.0.1/ax-portfolio/', ids: ['one', 'two', 'three', 'four'] };
  assert.deepEqual((await keysAfterClick(miniPage(slides(), { tick }), args)).problems, []);
  await assert.rejects(keysAfterClick(miniPage(slides(), { tick, keepsFocus: true }), args), /Space가 #three 화면을 읽지 않습니다/);
});

test('a new version has to load the open page again, once and without delaying the move', async t => {
  t.mock.timers.enable({ apis: ['Date'] });
  const held = [];
  const server = await startServer({ root, later: (reply, delay) => held.push([Date.now() + delay, reply]) });
  t.after(() => server.close());
  const tick = milliseconds => {
    t.mock.timers.tick(milliseconds);
    while (held.length && held[0][0] <= Date.now()) held.shift()[1]();
  };
  const slides = ['one', 'two', 'three', 'four'].map(id => slide(id, 641, ...lines(id, 5)));
  const app = options => deployment(miniApp(slides, { tick, url: server.url, ...options }), { url: server.url, control: server.control, ids: slides.map(({ id }) => id) });

  const { problems, note } = await app();
  assert.deepEqual(problems, []);
  assert.match(note, /답은 1500ms 뒤, 새 버전에서 한 번만 다시 불러옴$/);
  assert.equal(server.report().build, '', 'the server is as before');

  assert.match((await app({ waits: true })).problems[0], /^#two 화면이 버전 확인을 기다린 뒤에야 열립니다/);
  // Late on its own account, but still before the answer.
  assert.match((await app({ late: 1000 })).problems[0], /^#two 화면이 단추를 누르고 1000ms 뒤에야 열립니다/);
  assert.deepEqual((await app({ late: 500 })).problems, []);
  await assert.rejects(app({ reloads: false }), /새 버전이 나와도 페이지를 다시 불러오지 않습니다/);
  assert.match((await app({ loops: true })).problems[0], /^버전이 같은데 페이지를 다시 불러옵니다/);
});

test('the links of the 404 page are tried although that page may connect to nothing', async () => {
  const link = address => ({ href: `http://127.0.0.1${address}`, getAttribute: () => address });
  let deck = false;
  const names = {
    document: {
      querySelector: () => ({ content: 'noindex' }),
      scrollingElement: { scrollWidth: 320 },
      links: [link('/ax-portfolio/index.html#stools'), link('/ax-portfolio/gone.html')],
    },
    // A content policy can forbid the 404 page all connections. The deck needs them for version.json.
    fetch: async address => {
      if (!deck) throw new TypeError('Failed to fetch');
      return { status: address.endsWith('gone.html') ? 404 : 200 };
    },
  };
  const { problems, note } = await unknownAddress({
    media: async () => {},
    setViewport: async () => {},
    goto: async () => {},
    click: async selector => { deck = selector === 'a[href$="#stools"]'; },
    evaluate: async (question, argument) => (question.name === 'look' ? { ready: deck, id: 'stools' } : vm.runInNewContext(`(${question})`, names)(argument)),
  }, { url: 'http://127.0.0.1/ax-portfolio/' });
  assert.deepEqual(problems, ['/ax-portfolio/gone.html 링크가 404로 답합니다.']);
  assert.equal(note, '링크 2개, 도구 목록까지 이동');
});

test('the plan covers both parts, all addresses and all widths, and Aside gets what works without movement', () => {
  const server = { url: 'http://127.0.0.1:1/ax-portfolio/', control: 'http://127.0.0.1:1/browser-test' };
  const all = plan(server);
  for (const { scenario } of all) assert.equal(typeof scenarios[scenario], 'function');
  const walks = all.filter(({ scenario }) => scenario === 'walk').map(({ args }) => [args.ids, Boolean(args.motion)]);
  assert.deepEqual(walks, [[MAIN_SLIDE_IDS, false], [APPENDIX_SLIDE_IDS, false], [MAIN_SLIDE_IDS, true], [APPENDIX_SLIDE_IDS, true]]);
  const { targets } = all.find(({ name }) => name === 'addresses').args;
  assert.equal(targets.length, 27);
  assert.deepEqual(targets.slice(-4), [['s4', 'sav'], ['s5', 'sav'], ['spr', 'sdr'], ['sw6', 'sw7']]);
  assert.deepEqual([MAIN_SLIDE_IDS.length, APPENDIX_SLIDE_IDS.length], [13, 10]);
  for (const { args } of all.filter(({ scenario }) => scenario === 'widths')) assert.deepEqual(args.parts, [MAIN_SLIDE_IDS, APPENDIX_SLIDE_IDS]);
  assert.deepEqual(all.find(({ scenario }) => scenario === 'withoutScript').args.ids, [...MAIN_SLIDE_IDS, ...APPENDIX_SLIDE_IDS]);
  const sizes = all.filter(({ scenario }) => scenario === 'widths').flatMap(({ args }) => args.sizes.map(({ width, height }) => `${width}x${height}`));
  assert.deepEqual(sizes, ['1920x945', '1440x789', '1366x641', '1024x768', '768x1024', '390x844', '320x568']);

  const flows = all.filter(({ scenario }) => scenario === 'flow');
  assert.deepEqual(flows.map(({ name, args: { size: { width, height } } }) => [name, width, height]),
    [['phone', 390, 844], ['tablet-wide', 1024, 768], ['tablet-tall', 768, 1024]]);
  for (const { args } of flows) assert.deepEqual([args.main, args.appendix, args.size.width <= FLOW_WIDTH], [MAIN_SLIDE_IDS, APPENDIX_SLIDE_IDS, true]);
  for (const { args } of all.filter(({ scenario }) => scenario === 'widths')) assert.equal(args.flow, FLOW_WIDTH);

  const aside = plan({ ...server, aside: true });
  assert.deepEqual(all.filter(({ name }) => !aside.some(entry => entry.name === name)).map(({ name }) => name),
    ['read-main-moving', 'read-appendix-moving', 'without-script']);
  for (const { args } of aside.filter(({ scenario }) => scenario === 'flow')) assert.equal(args.covered, true);
  assert.equal(pick(all, 'phone').length, 1);
  assert.throws(() => pick(all, 'nothing'), /read-main, /);
});

test('results are printed in one line, with one line for each problem', () => {
  assert.equal(print({ title: '휴대폰' }, { problems: [], note: '화면 13개' }, 1234), '통과  휴대폰 (1.2초): 화면 13개');
  assert.equal(print({ title: '휴대폰' }, { problems: ['하나', '둘'] }, 0), '실패  휴대폰 (0.0초)\n      - 하나\n      - 둘');
});

test('the script for each scenario fits into one argument of the aside console and runs there', async () => {
  const source = await readScenarios();
  // Block comments and text over several lines would not survive the way through the console.
  assert.doesNotMatch(source, /\/\*|\bimport\b(?!s)|\brequire\b|\bprocess\./);
  assert.equal((source.match(/`/g) ?? []).filter((_, index) => index % 2 === 0).length, source.split('\n').filter(line => /^\/\/.*`.*`/.test(line)).length);

  for (const entry of plan({ url: 'http://127.0.0.1:65535/ax-portfolio/', control: 'http://127.0.0.1:65535/browser-test', aside: true })) {
    const script = buildScript(source, entry);
    assert.ok(!script.includes('import(') && !/^(export|\/\/)/m.test(script), entry.name);
    assert.ok(lengthOnWindows(script) < 30000, `${entry.name}: ${lengthOnWindows(script)}`);

    // A console with a tab that answers no question. The script has to report that and to close the tab.
    const printed = [];
    const used = [];
    const context = vm.createContext({
      setTimeout: done => setImmediate(done),
      openTab: async url => {
        used.push(url);
        return {
          setViewportSize: async () => {},
          emulateMedia: async options => { used.push(options); },
          goto: async () => {},
          evaluate: async () => { throw new Error('no answer'); },
        };
      },
      closeTab: async () => { used.push('closed'); },
      console: { log: line => printed.push(line) },
      Date: { now: (time => () => (time += 10000))(0) },
    });
    await new vm.Script(`(async () => {\n${script}\n})()`).runInContext(context);
    assert.equal(printed.length, 1);
    assert.match(readResult(`something else\n${printed[0]}\nand more`).problems.join(), /no answer/, entry.name);
    assert.deepEqual([used[0], used.at(-1)], ['about:blank', 'closed']);
    assert.ok(used.some(({ media, reducedMotion }) => media === 'screen' && reducedMotion === 'reduce'), entry.name);
  }
  assert.throws(() => buildScript(source + 'x'.repeat(33000), { scenario: 'walk', args: {} }), /스크립트가 깁니다/);
  assert.match(readResult('something went wrong').problems[0], /something went wrong/);
});

test('the script for the aside console reads the deck to its end and back', async () => {
  const deckPage = miniPage(deck(), { tick: () => {} });
  let held = '';
  const printed = [];
  const context = vm.createContext({
    setTimeout: done => setImmediate(done),
    openTab: async () => ({
      ...deckPage,
      setViewportSize: deckPage.setViewport,
      emulateMedia: deckPage.media,
      keyboard: {
        down: async key => { held = `${key}+`; },
        press: key => deckPage.press(held + key),
        up: async () => { held = ''; },
      },
    }),
    closeTab: async () => {},
    console: { log: line => printed.push(line) },
  });
  const script = buildScript(await readScenarios(), { scenario: 'walk', args: { url: 'http://127.0.0.1/ax-portfolio/', ids: ['one', 'two', 'three'], back: true } });
  await new vm.Script(`(async () => {\n${script}\n})()`).runInContext(context);
  assert.deepEqual(readResult(printed.join('\n')), { problems: [], note: '화면 3개, 멈춘 곳 7번, 낱말 675개, 웹 글꼴로 잼' });
});

test('no other browser starts on the PC of the owner', () => {
  assert.throws(() => chooseBrowser({ env: {} }), /--browser/);
  assert.throws(() => chooseBrowser({ env: { CHROME_PATH: '/opt/chrome' } }), /--browser/);
  assert.throws(() => chooseBrowser({ env: { CI: 'false' } }), /--browser/);
  assert.equal(chooseBrowser({ env: { CI: 'true' } }), 'google-chrome');
  assert.equal(chooseBrowser({ env: { CI: 'true', CHROME_PATH: '/opt/chrome' } }), '/opt/chrome');
  assert.equal(chooseBrowser({ flag: '/opt/other', env: { CI: 'true', CHROME_PATH: '/opt/chrome' } }), '/opt/other');
});

const fake = (...faultNames) => ({ command: process.execPath, lead: [fileURLToPath(new URL('fake-browser.mjs', import.meta.url)), ...faultNames], limit: 10000 });

test('the driver sends real keys and clicks, collects errors and cleans up', async () => {
  const page = await startChrome(fake());
  const flags = await page.evaluate(() => flags);
  const profile = flags.find(flag => flag.startsWith('--user-data-dir=')).split('=')[1];
  try {
    assert.equal(page.version, 'FakeBrowser/1.0');
    assert.ok(flags.includes('--headless=new') && !flags.includes('--no-sandbox'));
    assert.ok(existsSync(profile));

    await page.goto('http://127.0.0.1/page');
    await page.goto('http://127.0.0.1/page#same-document');
    await assert.rejects(page.goto('http://127.0.0.1/refused'), /ERR_CONNECTION_REFUSED/);
    await page.setViewport({ width: 390, height: 844 });
    await page.setViewport({ width: 1366, height: 641 });
    await page.media({ reducedMotion: 'reduce' });
    await page.press('Space');
    await page.press('Shift+Space');
    await page.press('ArrowRight');
    await page.scripts(false);
    assert.equal(await page.evaluate(async ([a, b]) => a + b, [1, 2]), 3);
    await assert.rejects(page.evaluate(() => { throw new Error('from the page'); }), /from the page/);
    await assert.rejects(page.click('#next'), /document is not defined/);

    const all = await page.evaluate(() => calls);
    assert.equal(all.find(({ method }) => method === 'Target.attachToTarget').params.targetId, 'blank');
    const calls = all.filter(({ sessionId }) => sessionId);
    const of = method => calls.filter(call => call.method === method).map(({ params }) => params);
    assert.deepEqual(of('Emulation.setDeviceMetricsOverride').map(({ width, mobile }) => [width, mobile]), [[390, true], [1366, false]]);
    assert.deepEqual(of('Emulation.setEmulatedMedia'), [{ features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }]);
    assert.deepEqual(of('Emulation.setScriptExecutionDisabled'), [{ value: true }]);
    assert.deepEqual(of('Input.dispatchKeyEvent').map(({ type, key, text = '', modifiers = 0 }) => [type, key, text, modifiers]), [
      ['keyDown', ' ', ' ', 0], ['keyUp', ' ', '', 0],
      ['rawKeyDown', 'Shift', '', 8], ['keyDown', ' ', ' ', 8], ['keyUp', ' ', '', 8], ['keyUp', 'Shift', '', 0],
      ['rawKeyDown', 'ArrowRight', '', 0], ['keyUp', 'ArrowRight', '', 0],
    ]);

    const errors = page.errors();
    assert.deepEqual(errors.map(({ text }) => text), ['Error: broken script', 'a console error 7', 'status 404']);
    assert.deepEqual(page.errors(), []);
    assert.deepEqual(faults([...errors, ...errors], 'http://127.0.0.1'), [
      '화면이 오류를 남겼습니다: Error: broken script',
      '화면이 오류를 남겼습니다: a console error 7',
      '화면이 오류를 남겼습니다: status 404 http://127.0.0.1/missing.png',
    ]);
    assert.deepEqual(faults([{ text: 'offline', url: 'https://fonts.example/', source: 'network' }], 'http://127.0.0.1'), []);
    assert.equal((await page.picture()).toString(), 'a picture');
  } finally {
    await page.close();
  }
  assert.ok(!existsSync(profile));
  await assert.rejects(page.evaluate(() => 1), /연결이 끊겼습니다/);
});

test('a run that is stopped takes the profile with it', async () => {
  const { command, lead } = fake();
  const script = `
    import { startChrome } from ${JSON.stringify(new URL('chrome.mjs', import.meta.url).href)};
    const page = await startChrome(${JSON.stringify({ command, lead })});
    console.log((await page.evaluate(() => flags)).find(flag => flag.startsWith('--user-data-dir=')).split('=')[1]);
    process.exit(3);`;
  const { code, stdout } = await promisify(execFile)(process.execPath, ['--input-type=module', '-e', script]).catch(error => error);
  assert.equal(code, 3);
  assert.match(stdout, /axp-browser-/);
  assert.ok(!existsSync(stdout.trim()));
});

test('both programs also start through a link to their folder', async t => {
  const folder = await mkdtemp(path.join(os.tmpdir(), 'axp-link-'));
  const link = path.join(folder, 'site');
  await symlink(root, link, 'junction');
  // Never recursive: behind the link lies the repository.
  t.after(async () => { await unlink(link); await rmdir(folder); });
  // An unknown name ends both before any browser starts.
  await Promise.all(['run.mjs', 'aside.mjs'].map(async file => {
    const { code, stderr } = await promisify(execFile)(process.execPath, [path.join(link, 'tests/browser', file), '--only', 'nothing'], {
      env: { ...process.env, ASIDE_BOOTSTRAP: '' },
    }).catch(error => error);
    assert.deepEqual([file, code], [file, 1]);
    assert.match(stderr, /--only|--browser/);
  }));
});

test('a browser without an empty page gets one', async () => {
  const page = await startChrome(fake('no-page'));
  const calls = await page.evaluate(() => calls);
  assert.equal(calls.find(({ method }) => method === 'Target.attachToTarget').params.targetId, 'created');
  await page.close();
});

test('a browser that does not start leaves a useful message', async () => {
  await assert.rejects(startChrome(fake('broken')), /브라우저가 시작하다가 끝났습니다\(7\)\.\na library is missing/);
  await assert.rejects(startChrome({ command: 'no-such-browser-here' }), /브라우저를 시작하지 못했습니다: .*ENOENT/);
  await assert.rejects(startChrome({ ...fake('silent'), limit: 300 }), /0\.3초 안에 준비되지 않았습니다/);
  await assert.rejects(startChrome(fake('old')), /Log\.enable: not in this browser/);
});
