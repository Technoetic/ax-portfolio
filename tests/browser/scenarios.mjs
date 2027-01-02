// What a visitor does, as scenarios for a real browser. They know the browser only as `page`:
//   goto(url), setViewport({ width, height }), media({ reducedMotion }), evaluate(function, argument),
//   press(key), click(selector), wait(milliseconds)
// The text of this file also goes into the console of another browser. So it imports nothing, uses no Node API,
// and has no block comments and no text over several lines. `evaluate` sends only the source of a function,
// so each function for the page stands alone.
// A scenario returns { problems, note }. Without problems it has passed.

const DESK = { width: 1366, height: 641 };
const PRESSES = 200;
const NOTHING = '확인한 것이 없습니다.';

// The point for a real click: the centre of the first box of an element. It scrolls only when that is not in sight.
export function aim(selector) {
  const el = document.querySelector(selector);
  if (!el) return { error: '화면에 없습니다.' };
  const centre = () => {
    const box = el.getClientRects()[0];
    if (!box) return null;
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
  };
  const point = centre();
  if (point) return point;
  el.scrollIntoView({ block: 'center', behavior: 'instant' });
  return centre() ?? { error: '다른 것에 가려졌거나 창 밖에 있습니다.' };
}

// Where the reader is.
function look() {
  const root = document.documentElement;
  const slide = document.querySelector('#deck > .slide.active');
  // A phone reaching a normal public link (including a 404 recovery link)
  // opens the independent mobile page; its current view is the equivalent route.
  if (!slide && root.dataset.mobileUi === 'true' && document.readyState === 'complete') {
    const view = document.querySelector('[data-view]:not([hidden])');
    return { ready: !!view, id: view?.id, hash: location.hash.slice(1), part: 'mobile' };
  }
  if (!slide || !root.classList.contains('js') || document.readyState !== 'complete') return { ready: false };
  return {
    ready: true,
    id: slide.id,
    hash: location.hash.slice(1),
    part: root.dataset.part,
    top: slide.scrollTop,
    // This asks for the layout, and the layout asks for the fonts of the slide. So look at the fonts afterwards.
    rest: slide.scrollHeight - slide.clientHeight - slide.scrollTop,
    fonts: document.fonts.status === 'loaded',
    webFont: [...document.fonts].some(face => face.status === 'loaded'),
    moving: slide.getAnimations({ subtree: true }).some(move => move instanceof CSSTransition && move.playState === 'running'),
    ends: window.axpEnds,
    key: window.axpKey,
  };
}

// Counts finished scroll movements. The last key helps to explain a key that did nothing.
function watch() {
  window.axpEnds = 0;
  addEventListener('scrollend', () => { window.axpEnds++; }, true);
  addEventListener('keydown', event => { window.axpKey = event.key; }, true);
}

// The words of a slide that are meant for the eye, with their place in the window, and the band between the header
// and the bottom bar. Words and not lines, because a word stays the same one when a late font breaks the lines anew.
function readWords(id) {
  const slide = document.getElementById(id);
  const px = value => parseFloat(value) || 0;
  const states = new Map([[slide, { opacity: px(getComputedStyle(slide).opacity), clips: [] }]]);
  const stateOf = el => {
    if (states.has(el)) return states.get(el);
    const up = stateOf(el.parentElement);
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const clips = style.overflowX !== 'visible' || style.overflowY !== 'visible';
    const folded = el.parentElement.localName === 'details' && !el.parentElement.open && el.localName !== 'summary';
    // The big numbers are hidden from screen readers only: a copy for them stands beside. The eye reads the big ones.
    const silent = el.getAttribute('aria-hidden') === 'true' && !el.classList.contains('countup-value');
    const unseen = clips && box.width <= 2 && box.height <= 2;
    const state = !up || folded || silent || unseen ? null : {
      opacity: up.opacity * px(style.opacity),
      clips: clips ? [...up.clips, box] : up.clips,
    };
    states.set(el, state);
    return state;
  };

  const words = [];
  const range = document.createRange();
  const texts = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let index = 0; texts.nextNode(); index++) {
    const node = texts.currentNode;
    if (!node.data.trim()) continue;
    const state = stateOf(node.parentElement);
    if (!state || getComputedStyle(node.parentElement).visibility !== 'visible') continue;
    for (const match of node.data.matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const boxes = [...range.getClientRects()].filter(box => box.width && box.height);
      if (!boxes.length) continue;
      const top = Math.min(...boxes.map(box => box.top));
      const bottom = Math.max(...boxes.map(box => box.bottom));
      const left = Math.min(...boxes.map(box => box.left));
      const right = Math.max(...boxes.map(box => box.right));
      // The box of a word is higher than its letters, so a tight frame may cut a quarter of it.
      const slack = (bottom - top) / 4;
      const cut = state.clips.some(box => top < box.top - slack || bottom > box.bottom + slack || left < box.left - 2 || right > box.right + 2);
      words.push({ key: index + '.' + match.index, text: match[0], top, bottom, left, right, opacity: state.opacity, cut });
    }
  }

  const nav = document.querySelector('.nav');
  const bar = getComputedStyle(nav, '::before');
  return {
    words,
    top: document.querySelector('.site-header').getBoundingClientRect().bottom,
    bottom: Math.min(nav.getBoundingClientRect().top, innerHeight - px(bar.height) - px(bar.borderTopWidth)),
    width: slide.getBoundingClientRect().left + slide.clientWidth,
  };
}

// What reaches out of a window of this width, with the innermost elements that do so.
function tooWide({ ids, width }) {
  const found = [];
  const page = document.scrollingElement.scrollWidth;
  if (page > width + 1) found.push('#' + ids[0] + ' 문서 ' + page + 'px');
  for (const bar of document.querySelectorAll('.site-header, .nav')) {
    const box = bar.getBoundingClientRect();
    if (box.left < -1 || box.right > width + 1 || bar.scrollWidth > bar.clientWidth + 1) found.push('#' + ids[0] + ' .' + bar.className);
  }
  for (const id of ids) {
    const slide = document.getElementById(id);
    if (!slide.clientWidth) found.push('#' + id + ' 보이지 않음');
    if (slide.scrollWidth <= slide.clientWidth + 1) continue;
    const edge = slide.getBoundingClientRect().left + slide.clientWidth + 1;
    const wide = [...slide.querySelectorAll('*')].filter(el => el.getBoundingClientRect().right > edge);
    const inner = wide.filter(el => !wide.some(other => other !== el && el.contains(other))).slice(0, 3);
    const names = inner.map(el => el.localName + '.' + el.getAttribute('class') + ' "' + el.textContent.trim().slice(0, 30) + '"');
    found.push('#' + id + ' ' + slide.scrollWidth + 'px > ' + slide.clientWidth + 'px: ' + names.join(', '));
  }
  return found;
}

// In the flow each section starts where the one above it ends, and none keeps a scroll position of its own.
function stacked(ids) {
  const found = [];
  let end = null;
  for (const id of ids) {
    const slide = document.getElementById(id);
    const box = slide.getBoundingClientRect();
    if (end !== null && Math.abs(box.top - end) > 1) found.push('#' + id + ': 앞 화면 바로 아래에 이어지지 않습니다(' + Math.round(box.top - end) + 'px).');
    if (getComputedStyle(slide).overflowY !== 'visible') found.push('#' + id + ': 화면 안에서 따로 스크롤합니다.');
    end = box.bottom;
  }
  return found;
}

const shown = () => [...document.querySelectorAll('#deck > .slide')].filter(slide => slide.offsetHeight).map(slide => slide.id);

// How far the start of a section is from the bottom of the header.
const place = id => document.getElementById(id).getBoundingClientRect().top - document.querySelector('.site-header').getBoundingClientRect().bottom;

export const newReading = () => ({ stops: 0, words: new Map() });

// Adds what the reader sees at one stop. A word is read when it once stood completely inside the band.
export function addStop(reading, { words, top, bottom, width }) {
  reading.stops++;
  for (const word of words) {
    const known = reading.words.get(word.key);
    const readable = word.opacity >= 0.5 && !word.cut
      && word.top >= top - 1 && word.bottom <= bottom + 1 && word.left >= -1 && word.right <= width + 1;
    // Another text in the same place is another word.
    const stops = known?.text === word.text ? known.stops + 1 : 1;
    reading.words.set(word.key, { text: word.text, stops, read: readable || Boolean(known?.read) });
  }
}

// While examples move, they swap their text between two stops. Then only the words that stood there at every stop have
// to be read. The others are counted, so that the result says how much it leaves open.
const swapped = (reading, word) => !word.read && word.stops !== reading.stops;

// The words that no stop showed, with neighbours as one phrase.
export function unread(reading, moving = false) {
  const phrases = [];
  let open = false;
  for (const word of reading.words.values()) {
    const missed = !word.read && !(moving && swapped(reading, word));
    if (missed && !open) phrases.push([]);
    if (missed) phrases.at(-1).push(word.text);
    open = missed;
  }
  return phrases.map(phrase => phrase.join(' '));
}

const reason = error => String(error?.message ?? error).split('\n')[0];

// Asks until the answer is good. While the page is being replaced a question can fail, so that is no result yet.
async function until(page, problem, question, argument, good, limit = 5000) {
  const end = Date.now() + limit;
  for (;;) {
    let answer;
    try {
      answer = await page.evaluate(question, argument);
      if (good(answer)) return answer;
    } catch (error) {
      answer = reason(error);
    }
    if (Date.now() > end) throw new Error(problem + ' ' + JSON.stringify(answer));
    await page.wait(50);
  }
}

// Waits for the fonts of the slide and for the end of its movement. An example can move for ever, so this has a limit.
async function settled(page) {
  const end = Date.now() + 4000;
  for (;;) {
    const now = await page.evaluate(look, null);
    if ((now.fonts && !now.moving) || Date.now() > end) return now;
    await page.wait(50);
  }
}

// What a result depends on besides the page: another font breaks the lines elsewhere, and an example that still moves
// can hide a word. `looks` are the answers of settled().
function conditions(looks) {
  if (!looks.length) return '';
  const other = looks.filter(now => !now.webFont).length;
  const early = looks.filter(now => !now.fonts || now.moving).length;
  return (other ? ', 웹 글꼴 없이 잰 곳 ' + other + '번' : ', 웹 글꼴로 잼')
    + (early ? ', 글꼴이나 움직임이 4초 안에 끝나지 않은 곳 ' + early + '번' : '');
}

let visits = 0;

async function open(page, url, address) {
  // Another query each time. With only another fragment the browser would keep the document.
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'visit=' + ++visits + '#' + address);
  await until(page, '#' + address + ': 화면이 준비되지 않습니다.', look, null, now => now.ready, 20000);
  await page.evaluate(watch, null);
  return settled(page);
}

const arrive = (page, id, after) => until(page, after + ' #' + id + ' 화면이 열리지 않습니다.', look, null, now => now.ready && now.id === id);

// Reads a part with Space only, from the start of its first slide to the end of its last one.
export async function walk(page, { url, ids, motion = false, back = false }) {
  const problems = [];
  const visited = [];
  const readings = new Map();
  const looks = [];
  const last = ids.at(-1);
  let here;

  const press = async key => {
    const before = here;
    await page.press(key);
    await until(page, '#' + before.id + ': ' + key + ' 키를 눌러도 움직이지 않습니다.', look, null, now => now.ready
      && (now.id !== before.id || (motion ? now.ends > before.ends : now.top !== before.top)));
    here = await settled(page);
  };
  const stop = async () => {
    looks.push(here);
    if (visited.at(-1) !== here.id) visited.push(here.id);
    if (!readings.has(here.id)) readings.set(here.id, newReading());
    let seen = await page.evaluate(readWords, here.id);
    // An example can fade in at this very moment. A reader waits for that, but not for ever.
    const fading = word => word.opacity < 0.5 && word.top < seen.bottom && word.bottom > seen.top;
    for (let turns = 0; motion && turns < 20 && seen.words.some(fading); turns++) {
      await page.wait(100);
      seen = await page.evaluate(readWords, here.id);
    }
    addStop(readings.get(here.id), seen);
  };

  await page.setViewport(DESK);
  await page.media({ reducedMotion: motion ? 'no-preference' : 'reduce' });
  try {
    here = await open(page, url, ids[0]);
    await stop();
    for (let presses = 0; !(here.id === last && here.rest <= 2); presses++) {
      if (presses === PRESSES) throw new Error('Space를 ' + PRESSES + '번 눌러도 #' + last + '의 끝에 닿지 않습니다.');
      await press('Space');
      await stop();
    }

    await page.press('Space');
    await page.wait(motion ? 1000 : 200);
    const after = await page.evaluate(look, null);
    if (after.id !== last || after.top !== here.top) problems.push('#' + last + '의 끝에서 Space를 누르면 #' + after.id + '로 움직입니다.');

    if (back) {
      const way = [here.id];
      for (let presses = 0; !(here.id === ids[0] && here.top <= 2); presses++) {
        if (presses === PRESSES) throw new Error('Shift+Space를 ' + PRESSES + '번 눌러도 #' + ids[0] + '의 처음에 닿지 않습니다.');
        await press('Shift+Space');
        if (way.at(-1) !== here.id) way.push(here.id);
      }
      if (way.join() !== [...ids].reverse().join()) problems.push('Shift+Space로 돌아가는 순서가 다릅니다: ' + way.join(' '));
    }
  } catch (error) {
    problems.push(reason(error));
  }

  if (visited.join() !== ids.join()) problems.push('Space로 읽는 순서가 다릅니다: ' + visited.join(' '));
  let words = 0;
  let others = 0;
  for (const [id, reading] of readings) {
    words += reading.words.size;
    if (motion) others += [...reading.words.values()].filter(word => swapped(reading, word)).length;
    // Without this, a page that shows no text at all would pass.
    if (reading.words.size < 10) problems.push('#' + id + ': 화면에서 낱말을 ' + reading.words.size + '개만 찾았습니다.');
    const missed = unread(reading, motion);
    if (missed.length) problems.push('#' + id + ': Space만으로 읽을 수 없는 글 ' + missed.length + '곳: ' + missed.join(' / ').slice(0, 400));
  }
  const note = '화면 ' + readings.size + '개, 멈춘 곳 ' + looks.length + '번, 낱말 ' + words + '개';
  return { problems, note: note + (others ? ', 글이 바뀌어 따지지 않은 낱말 ' + others + '개' : '') + conditions(looks) };
}

// A pressed button keeps the focus in a browser. The keys must still move the deck, and Space must not press the button again.
export async function keysAfterClick(page, { url, ids }) {
  const problems = [];
  await page.setViewport(DESK);
  await page.media({ reducedMotion: 'reduce' });
  await open(page, url, ids[0]);
  await page.evaluate(() => {
    window.axpClicks = 0;
    document.querySelector('#next').addEventListener('click', () => { window.axpClicks++; });
  }, null);

  await page.click('#next');
  await arrive(page, ids[1], '다음 단추를 누른 뒤');
  if (await page.evaluate(() => document.activeElement?.id, null) === 'next') problems.push('마우스로 누른 다음 단추에 초점이 남습니다.');
  await page.press('ArrowRight');
  await arrive(page, ids[2], '단추 다음에 오른쪽 화살표를 누른 뒤');
  await page.press('ArrowLeft');
  await arrive(page, ids[1], '왼쪽 화살표를 누른 뒤');

  await page.click('#next');
  await arrive(page, ids[2], '다음 단추를 다시 누른 뒤');
  const before = await settled(page);
  const reads = before.rest > 2;
  await page.press('Space');
  await until(page, '단추 다음에 누른 Space가 #' + ids[2] + ' 화면을 읽지 않습니다.', look, null, now => now.ready
    && (reads ? now.id === ids[2] && now.top > before.top : now.id === ids[3]));
  const clicks = await page.evaluate(() => window.axpClicks, null);
  if (clicks !== 2) problems.push('다음 단추를 2번 눌렀는데 ' + clicks + '번 눌린 것으로 나옵니다.');
  return { problems, note: '누른 횟수 ' + clicks + '번, 화살표와 Space 모두 움직임' };
}

// Each address in a new document. `targets` holds pairs: the address and the slide that it has to open.
export async function addresses(page, { url, targets }) {
  const problems = [];
  let count = 0;
  let failed = 0;
  await page.setViewport(DESK);
  await page.media({ reducedMotion: 'reduce' });
  for (const [address, id] of targets) {
    // Two in a row: the page itself does not start. Each further address would only cost the same time again.
    if (failed === 2) {
      problems.push('나머지 주소 ' + (targets.length - count) + '개는 열지 않았습니다.');
      break;
    }
    count++;
    try {
      const now = await open(page, url, address);
      failed = 0;
      if (now.id !== id) problems.push('#' + address + ' 주소가 #' + id + ' 대신 #' + now.id + ' 화면을 엽니다.');
      if (now.hash !== id) problems.push('#' + address + ' 주소를 열면 주소창에 #' + now.hash + '가 남습니다.');
    } catch (error) {
      failed++;
      problems.push(reason(error));
    }
  }
  if (!count) problems.push(NOTHING);
  return { problems, note: '주소 ' + count + '개' };
}

// `flow` is the largest width at which one document shows a whole part.
export async function widths(page, { url, flow, parts, sizes }) {
  const problems = [];
  const looks = [];
  let count = 0;
  await page.media({ reducedMotion: 'reduce' });
  for (const size of sizes) {
    await page.setViewport(size);
    for (const ids of parts) {
      await open(page, url, ids[0]);
      for (const group of size.width <= flow ? [ids] : ids.map(id => [id])) {
        await page.evaluate(id => { location.hash = id; }, group[0]);
        await arrive(page, group[0], '주소를 바꾼 뒤');
        looks.push(await settled(page));
        const found = await page.evaluate(tooWide, { ids: group, width: size.width });
        problems.push(...found.map(text => size.width + 'x' + size.height + ' ' + text));
        count += group.length;
      }
    }
  }
  if (!count) problems.push(NOTHING);
  return { problems, note: '창 크기 ' + sizes.length + '가지, 화면 ' + count + '번' + conditions(looks) };
}

// On phones and tablets the document scrolls. `covered`: the window may be behind another one. Then the browser draws no frames
// and reports no scrolling, so this scenario reports the scrolling itself and gives the page a timer for its frames.
export async function flow(page, { url, size, main, appendix, covered = false }) {
  const problems = [];
  let tool;
  // What one part shows: its sections and no others, one below the other, and nothing that reaches out of the window.
  const check = async (name, ids) => {
    const sections = await page.evaluate(shown, null);
    if (sections.join() !== ids.join()) problems.push(name + '에 보이는 화면이 다릅니다: ' + sections.join(' '));
    problems.push(...await page.evaluate(stacked, ids), ...await page.evaluate(tooWide, { ids, width: size.width }));
  };
  await page.setViewport(size);
  await page.media({ reducedMotion: 'reduce' });
  await open(page, url, main[0]);
  if (covered) await page.evaluate(() => { window.requestAnimationFrame = call => setTimeout(() => call(performance.now()), 16); }, null);

  try {
    await check('본편', main);
    for (const id of main) {
      await page.evaluate(({ id, covered }) => {
        const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
        scrollTo({ top: scrollY + document.getElementById(id).getBoundingClientRect().top - header, behavior: 'instant' });
        if (covered) dispatchEvent(new Event('scroll'));
      }, { id, covered });
      await until(page, '#' + id + ' 화면까지 스크롤해도 주소가 바뀌지 않습니다.', look, null, now => now.id === id && now.hash === id);
    }

    tool = await page.evaluate(ids => [...document.querySelectorAll('#stools a[data-slide-target]')]
      .map(link => link.hash.slice(1)).find(id => ids.includes(id)), appendix);
    if (!tool) throw new Error('도구 목록에 부록으로 가는 링크가 없습니다.');
    const near = distance => Math.abs(distance) <= 2;

    // The browser draws the open list outside the page. So this makes the choice and reports it as the browser does.
    for (const id of [appendix.at(-1), main[1], 'stools']) {
      await page.evaluate(id => {
        const list = document.querySelector('#section-select');
        list.value = id;
        list.dispatchEvent(new Event('change', { bubbles: true }));
      }, id);
      await until(page, '목차에서 고른 #' + id + ' 화면이 열리지 않습니다.', look, null, now => now.id === id && now.hash === id);
      await until(page, '목차에서 고른 #' + id + '의 처음이 머리글 바로 아래에 오지 않습니다.', place, id, near);
    }

    await page.click('#stools a[href="#' + tool + '"]');
    await until(page, '목록의 링크가 #' + tool + '를 열지 않습니다.', look, null, now => now.id === tool && now.hash === tool && now.part === 'appendix');
    await until(page, '#' + tool + '의 처음이 머리글 바로 아래에 오지 않습니다.', place, tool, near);
    await check('부록', appendix);
    await page.click('#' + tool + ' .project-back');
    await until(page, '돌아가는 링크가 도구 목록을 열지 않습니다.', look, null, now => now.id === 'stools' && now.hash === 'stools' && now.part === 'main');
    await until(page, '도구 목록의 처음이 머리글 바로 아래에 오지 않습니다.', place, 'stools', near);
  } catch (error) {
    // What the measurements above have found often explains why a move fails.
    problems.push(reason(error));
  }
  return { problems, note: '본편 ' + main.length + '개, 부록 ' + appendix.length + '개, 목차에서 3번 이동, 목록과 #' + tool + ' 사이 왕복' };
}

// Tells the test server what to answer, and gets its report.
const tell = async ([address, change]) => (await fetch(address, { method: 'POST', body: JSON.stringify(change) })).json();

// Which document this is, and whether it has already asked for the version.
const documentState = () => ({
  old: Boolean(window.axpOld),
  build: document.querySelector('meta[name="app-build-id"]').content,
  checked: performance.getEntriesByType('resource').some(entry => entry.name.includes('/version.json?') && entry.responseEnd),
  search: location.search,
});

// A new version is deployed while the page is open. `control` is the address that tells the test server what to answer.
export async function deployment(page, { url, control, ids, delay = 1500 }) {
  const problems = [];
  const next = 'axp-browser-test';
  const server = change => page.evaluate(tell, [control, change]);
  const reported = (problem, good) => until(page, problem, tell, [control, {}], good);
  const mark = () => page.evaluate(() => { window.axpOld = true; }, null);

  // Presses the button. The next slide has to be there at once, long before the server gives its answer.
  const move = async id => {
    const { asked } = await server({});
    const start = Date.now();
    await page.click('#next');
    await arrive(page, id, '다음 단추를 누른 뒤');
    const took = Date.now() - start;
    const now = await reported('이동할 때 새 버전을 확인하지 않습니다.', report => report.asked > asked);
    if (!now.waiting) problems.push('#' + id + ' 화면이 버전 확인을 기다린 뒤에야 열립니다(' + took + 'ms).');
    else if (took > delay / 2) problems.push('#' + id + ' 화면이 단추를 누르고 ' + took + 'ms 뒤에야 열립니다.');
    return took;
  };
  // Once all answers are out, the page stays. A loop would show itself soon after them.
  const stays = async (pages, when) => {
    await reported('버전 확인의 답이 오지 않습니다.', report => !report.waiting);
    await page.wait(500);
    const [now, report] = [await page.evaluate(documentState, null), await server({})];
    if (!now.old || report.pages !== pages) problems.push(when + ' 페이지를 다시 불러옵니다.');
  };

  await page.setViewport(DESK);
  await page.media({ reducedMotion: 'reduce' });
  await open(page, url, ids[0]);
  try {
    // The same version: only the check happens.
    await until(page, '처음 버전 확인이 끝나지 않습니다.', documentState, null, now => now.checked);
    let { pages } = await server({ build: '', delay });
    await mark();
    const quick = await move(ids[1]);
    await stays(pages, '버전이 같은데');

    // A new version: the page is loaded again on the slide that has just opened, and only once.
    await server({ build: next });
    const slow = await move(ids[2]);
    await until(page, '새 버전이 나와도 페이지를 다시 불러오지 않습니다.', documentState, null, now => !now.old && now.build === next && now.checked, 10000);
    const now = await until(page, '다시 불러온 화면이 준비되지 않습니다.', look, null, seen => seen.ready);
    if (now.id !== ids[2] || now.hash !== ids[2]) problems.push('#' + ids[2] + ' 대신 #' + now.id + ' 화면을 다시 불러옵니다.');
    await mark();
    await stays(++pages, '새 버전을 불러온 뒤에도');
    if ((await page.evaluate(documentState, null)).search.includes('_axp')) problems.push('다시 불러온 뒤 주소에 _axp가 남습니다.');
    await move(ids[3]);
    await stays(pages, '새 버전에서 이동하면');
    return { problems, note: '다음 화면까지 ' + quick + 'ms와 ' + slow + 'ms, 버전 확인의 답은 ' + delay + 'ms 뒤, 새 버전에서 한 번만 다시 불러옴' };
  } finally {
    await server({ build: '', delay: 0 }).catch(() => {});
  }
}

// Text that the visitor typed has to outlive a new version. The page stays and says why. It loads itself again at the
// first move after the text is gone.
export async function typedText(page, { url, control, ids: [id, next] }) {
  const problems = [];
  const build = 'axp-browser-typed';
  const words = 'O\u2019Brien 1024';
  const type = text => page.evaluate(value => {
    const field = document.querySelector('[data-pg-input]');
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }, text);
  const seen = () => ({
    old: Boolean(window.axpOld),
    text: document.querySelector('[data-pg-input]').value,
    told: document.querySelector('#update-status:not([hidden])')?.textContent ?? '',
  });

  await page.setViewport(DESK);
  await page.media({ reducedMotion: 'reduce' });
  await open(page, url, id);
  try {
    await until(page, '처음 버전 확인이 끝나지 않습니다.', documentState, null, now => now.checked);
    await page.evaluate(() => { window.axpOld = true; }, null);
    await type(words);
    await page.evaluate(tell, [control, { build }]);
    await page.click('#next');
    await arrive(page, next, '다음 단추를 누른 뒤');
    await until(page, '입력한 글 때문에 화면을 유지한다고 알리지 않습니다.', seen, null, now => now.told.includes('입력한 값'));
    await page.wait(500);
    const now = await page.evaluate(seen, null);
    if (!now.old) problems.push('입력한 글이 있는데 페이지를 다시 불러옵니다.');
    if (now.text !== words) problems.push('입력한 글이 달라졌습니다: ' + JSON.stringify(now.text));

    await type('');
    await page.click('#prev');
    await until(page, '입력한 글을 지운 뒤에 이동해도 새 버전을 불러오지 않습니다.', documentState, null, state => !state.old && state.build === build && state.checked, 10000);
    const back = await until(page, '다시 불러온 화면이 준비되지 않습니다.', look, null, state => state.ready);
    if (back.id !== id) problems.push('#' + id + ' 대신 #' + back.id + ' 화면을 다시 불러옵니다.');
    return { problems, note: '글이 있으면 화면을 유지하고, 지운 뒤에 이동하면 새 버전을 불러옴' };
  } finally {
    await page.evaluate(tell, [control, { build: '', delay: 0 }]).catch(() => {});
  }
}

// The driver has switched scripts off, so the page is only what the server sent and the style sheets.
export async function withoutScript(page, { url, ids }) {
  const problems = [];
  let words = 0;
  let end = 0;
  // With reduced motion the style sheet shows all text anyway, and that would hide a fault here.
  await page.media({ reducedMotion: 'no-preference' });
  await page.setViewport(DESK);
  await page.goto(url + '?visit=' + ++visits);
  for (const id of ids) {
    const box = await page.evaluate(name => {
      const section = document.getElementById(name);
      section.scrollIntoView({ block: 'start', behavior: 'instant' });
      const { top, bottom } = section.getBoundingClientRect();
      const titled = section.querySelector('h1, h2').checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      return { titled, top: top + scrollY, bottom: bottom + scrollY, inSight: top < innerHeight && bottom > 0 };
    }, id);
    const seen = (await page.evaluate(readWords, id)).words;
    words += seen.length;
    if (seen.length < 10 || !box.titled) problems.push('#' + id + ': 스크립트가 없으면 제목이나 글이 보이지 않습니다(낱말 ' + seen.length + '개).');
    const faint = seen.filter(word => word.opacity < 0.5 || word.cut).map(word => word.text);
    if (faint.length) problems.push('#' + id + ': 스크립트가 없으면 보이지 않는 글: ' + faint.join(' ').slice(0, 200));
    if (box.top < end - 1) problems.push('#' + id + ': 앞 화면과 겹치거나 순서가 다릅니다.');
    if (!box.inSight) problems.push('#' + id + ': 스크롤해도 닿지 않습니다.');
    end = box.bottom;
  }
  if (!ids.length) problems.push(NOTHING);
  return { problems, note: '화면 ' + ids.length + '개, 낱말 ' + words + '개' };
}

// GitHub Pages answers an unknown address with 404.html, at any depth.
export async function unknownAddress(page, { url }) {
  const problems = [];
  await page.media({ reducedMotion: 'reduce' });
  await page.setViewport({ width: 320, height: 568 });
  await page.goto(url + 'no/such/page');
  const seen = await page.evaluate(() => ({
    robots: document.querySelector('meta[name="robots"]')?.content,
    width: document.scrollingElement.scrollWidth,
    links: [...document.links].map(link => [link.getAttribute('href'), link.href]),
  }), null);
  if (seen.robots !== 'noindex') problems.push('검색에서 빼는 표시가 없습니다.');
  if (seen.width > 321) problems.push('폭 320px에서 문서가 ' + seen.width + 'px입니다.');
  await page.click('a[href$="#stools"]');
  await until(page, '도구 목록 링크가 목록을 열지 않습니다.', look, null, now => now.ready && now.id === 'stools', 20000);
  // The deck tries the links, because a content policy can forbid the 404 page all connections.
  const answers = await page.evaluate(links => Promise.all(links.map(async ([href, address]) => [href, (await fetch(address)).status])), seen.links);
  for (const [href, status] of answers) if (status !== 200) problems.push(href + ' 링크가 ' + status + '로 답합니다.');
  return { problems, note: '링크 ' + seen.links.length + '개, 도구 목록까지 이동' };
}
