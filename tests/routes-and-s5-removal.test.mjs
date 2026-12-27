import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { APP_ROOT, computeBuildArtifacts } from '../scripts/build.mjs';
import { FLOW_WIDTH } from '../src/js/shared/reading-flow.js';
import {
  APPENDIX_SLIDE_IDS,
  BOOTSTRAP_PARAM,
  buildReloadUrl,
  cleanBootstrapUrl,
  LEGACY_SLIDE_ALIASES,
  MAIN_SLIDE_IDS,
  parseSlideHash,
  SLIDE_IDS,
} from '../src/js/shared/routes.js';

test('keyboard navigation can focus the destination as soon as a slide transition starts', async () => {
  const css = await readFile(path.join(APP_ROOT, 'src/css/components.css'), 'utf8');
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const declarations = selector => rules
    .filter(([, selectors]) => selectors.split(',').some(item => item.trim() === selector))
    .map(([, , body]) => body).join('\n');
  const base = declarations('.slide');
  assert.match(base, /\bvisibility\s*:\s*hidden\b/);
  assert.doesNotMatch(base, /\btransition(?:-property)?\s*:[^;}]*\b(?:visibility|all)\b/);
  for (const state of ['active', 'is-entering', 'is-leaving']) {
    const styles = declarations(`html.js .slide.${state}`);
    assert.match(styles, /\bdisplay\s*:\s*flex\b/, `the ${state} slide should participate in layout`);
    assert.match(styles, /\bvisibility\s*:\s*visible\b/, `the ${state} slide should be visible immediately`);
  }
});

test('the deck reserves its initial layout before modules load and releases it even if they fail', async () => {
  const html = await readFile(path.join(APP_ROOT, 'index.html'), 'utf8');
  const head = html.split('</head>')[0];
  const startup = head.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(startup, 'the document needs a synchronous layout bootstrap in its head');
  assert.match(head.slice(0, startup.index), /<style media="screen">\s*html\[data-entry-slide\]\s*\{\s*overflow:\s*hidden;/,
    'the root scrollbar must stay hidden even before the external stylesheet arrives');

  const addresses = [...SLIDE_IDS, ...Object.keys(LEGACY_SLIDE_ALIASES), '%73av', 'no-such-slide', '%', 'constructor'];
  for (const hash of ['', ...addresses.map(id => '#' + id)]) {
    const document = new EventTarget();
    document.documentElement = { dataset: {} };
    runInNewContext(startup[1], { document, location: { hash } });
    assert.equal(document.documentElement.dataset.entrySlide, parseSlideHash(hash).id);
    document.dispatchEvent(new Event('DOMContentLoaded'));
    assert.equal(document.documentElement.dataset.entrySlide, undefined);
  }
});

test('the main flow holds 13 slides, the appendix holds 11 tools, and #s5/#s4 stay retired', async () => {
  const [indexHtml, cvHtml] = await Promise.all([
    readFile(path.join(APP_ROOT, 'index.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'cv.html'), 'utf8'),
  ]);

  const main = ['s0', 's3', 'scv', 'spgt', 'sbqa', 'svb6', 'stools', 'sdhis', 'stut', 'sbcp', 's6', 's7', 's8'];
  const appendix = ['sav', 'sdr', 'sxc', 'spg', 'scli', 'sref', 'smv', 'sbt', 'sw7', 'sctt', 'snaver'];
  assert.deepEqual(MAIN_SLIDE_IDS, main);
  assert.deepEqual(APPENDIX_SLIDE_IDS, appendix);
  assert.deepEqual(SLIDE_IDS, [...main, ...appendix]);

  const sections = [...indexHtml.matchAll(/<section\b[^>]*\bclass="[^"]*\bslide\b[^"]*"[^>]*\bid="([^"]+)"[^>]*>/g)];
  assert.deepEqual(sections.map(([, id]) => id), [...main, ...appendix]);
  assert.equal(sections.length, 24);
  const part = tag => tag.match(/\bdata-part="([^"]*)"/)?.[1];
  assert.deepEqual(sections.filter(([tag]) => part(tag) === undefined).map(([, id]) => id), main);
  assert.deepEqual(sections.filter(([tag]) => part(tag) === 'appendix').map(([, id]) => id), appendix);
  const naverSlide = indexHtml.match(/<section\b[^>]*\bid="snaver"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.match(naverSlide, /href="https:\/\/github\.com\/Technoetic\/naver-blog-seo-geo"/);
  const initialCounter = indexHtml.match(/<span class="counter" id="counter">([^<]+)<\/span>/)?.[1];
  assert.equal(initialCounter, '01 / 13', 'the counter names the main flow before the script runs');

  const forbiddenTokens = [
    'id="s5"',
    'id="stepDetail"',
    'commands-data.js',
    'steps-data.js',
    'marked.min.js',
    'd2coding',
    'D2Coding',
    'JetBrains Mono',
    'claude-code-commands',
    '커스텀 슬래시 커맨드',
    'Claude Code 커스텀 커맨드',
    'nova.igrowth.kr',
  ];
  for (const token of forbiddenTokens) {
    assert.ok(!indexHtml.includes(token), `index.html must not contain retired/dead token: ${token}`);
    assert.ok(!cvHtml.includes(token), `cv.html must not contain retired/dead token: ${token}`);
  }
});

test('every published address opens its own slide, and only unknown ones fall back to the cover', () => {
  // All addresses of the deck before it was split into two parts. People have shared them.
  const published = [
    's0', 'sdhis', 'sav', 'sdr', 'sxc', 'spg', 'spgt', 'sbqa', 'svb6', 'sref', 'smv',
    'sbt', 'sw7', 'sctt', 'stut', 'sbcp', 's3', 'scv', 's6', 'snaver', 's7', 's8',
  ];
  assert.equal(new Set(published).size, 22);
  assert.deepEqual(SLIDE_IDS.filter(id => !published.includes(id)), ['stools', 'scli']);
  for (const id of [...published, 'stools', 'scli']) {
    assert.deepEqual(parseSlideHash('#' + id), { id, aliased: false, unknown: false, hadHash: true });
  }
  assert.deepEqual(LEGACY_SLIDE_ALIASES, { s4: 'sav', s5: 'sav', spr: 'sdr', sw6: 'sw7' });
  for (const [retired, id] of Object.entries(LEGACY_SLIDE_ALIASES)) {
    assert.ok(!SLIDE_IDS.includes(retired));
    assert.deepEqual(parseSlideHash('#' + retired), { id, aliased: true, unknown: false, hadHash: true });
  }
  assert.deepEqual(parseSlideHash(''), { id: 's0', aliased: false, unknown: false, hadHash: false });
  for (const hash of ['#unknown-slide', '#%', '#constructor', '#SAV', '#sav/']) {
    assert.deepEqual(parseSlideHash(hash), { id: 's0', aliased: false, unknown: true, hadHash: true });
  }
});

test('bootstrap URL helpers preserve hashes and strip only the bootstrap query parameter', () => {
  const reloadUrl = buildReloadUrl(
    'https://technoetic.github.io/ax-portfolio/#sav',
    'axp-123456789abc',
    'nonce1',
    BOOTSTRAP_PARAM,
  );
  assert.equal(
    reloadUrl,
    'https://technoetic.github.io/ax-portfolio/?_axp=axp-123456789abc-nonce1#sav',
  );
  assert.equal(
    cleanBootstrapUrl(reloadUrl, BOOTSTRAP_PARAM),
    'https://technoetic.github.io/ax-portfolio/#sav',
  );
});

test('reference-atlas.html redirects to index.html#sref', async () => {
  const redirectHtml = await readFile(path.join(APP_ROOT, 'reference-atlas.html'), 'utf8');
  assert.match(redirectHtml, /url=index\.html#sref/);
  assert.match(redirectHtml, /index\.html#sref/);
});

test('phones and tablets keep the deck and its neighbors in normal document flow on screen only', async () => {
  const css = (await readFile(path.join(APP_ROOT, 'src/css/mobile-flow.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /^\s*@media screen and \(max-width: __FLOW_WIDTH__\)/);
  assert.match(css, /html\.js body\s*\{[^}]*height:\s*auto;[^}]*overflow:\s*visible;/);
  assert.match(css, /html\.js #deck\s*\{[^}]*height:\s*auto;/);
  const slide = css.match(/html\.js #deck > \.slide\s*\{([^}]+)\}/)?.[1];
  for (const style of ['display: flex', 'position: relative', 'overflow: visible', 'visibility: visible', 'opacity: 1']) {
    assert.ok(slide?.includes(style), style);
  }
  assert.match(css, /\.slide \.rise,[^{}]*\.slide \.reveal-pending,[^{}]*\{[^{}]*opacity:\s*1;/);
  assert.match(css, /#deck > #s0\s*\{[^}]*display:\s*flex;/);
  assert.doesNotMatch(css, /overflow-y:\s*scroll|scroll-snap-type:/);
  // Otherwise the slide before the last one cannot reach the header, and its address turns into the last one.
  const last = css.match(/html\.js #deck > :is\(([^)]*)\)\s*\{\s*min-height:\s*calc\(100svh[^}]*\}/)?.[1];
  assert.deepEqual(last?.split(',').map(item => item.trim()), ['#' + MAIN_SLIDE_IDS.at(-1), '.slide:last-child']);
  const hidden = css.match(/([^{}]+)\{\s*display:\s*none;\s*\}/)?.[1];
  assert.deepEqual(hidden?.split(',').map(item => item.trim()), [
    'html.js[data-part="main"] #deck > [data-part="appendix"]',
    'html.js[data-part="appendix"] #deck > .slide:not([data-part="appendix"])',
  ], 'the flow shows the part that holds the current slide');
});

// The style sheet as a visitor gets it, cut down to the rules that apply to one window: the last value of each declaration
// for each selector. Without a size it holds the rules outside of all media queries.
const { distFiles } = await computeBuildArtifacts();
const deckCss = [...distFiles].find(([name]) => name.endsWith('.css'))[1].replace(/\/\*[\s\S]*?\*\//g, '');
function rulesFor(width, height) {
  const found = new Map();
  const add = text => {
    for (const [, selectors, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const selector of selectors.split(/,(?![^(]*\))/)) {
        const known = found.get(selector.trim()) ?? {};
        for (const [, name, value] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) known[name] = value.trim();
        found.set(selector.trim(), known);
      }
    }
  };
  const applies = query => query.split(',').some(one => !/print|prefers|pointer/.test(one)
    && [...one.matchAll(/\((min|max)-(width|height):\s*(\d+)px\)/g)].every(([, side, axis, limit]) => {
      const size = axis === 'width' ? width : height;
      return side === 'min' ? size >= limit : size <= limit;
    }));
  for (const [, query, inside, plain] of deckCss.matchAll(/@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*)\s*\}|((?:^|(?<=\}))[^{}@]+\{[^{}]*\})/g)) {
    if (plain) add(plain);
    else if (applies(query)) add(inside);
  }
  return selector => found.get(selector) ?? {};
}

test('the style sheets and the deck use one border for the reading flow', () => {
  assert.equal(FLOW_WIDTH, 1050);
  assert.doesNotMatch(deckCss, /__[A-Z_]+__/);
  for (const [width, height] of [[390, 844], [760, 900], [761, 900], [768, 1024], [1024, 768], [1050, 700], [1051, 700], [1440, 789]]) {
    const rule = rulesFor(width, height);
    const flows = width <= FLOW_WIDTH;
    const where = `${width}x${height}`;
    assert.equal(rule('html.js #deck > .slide').position, flows ? 'relative' : undefined, where);
    assert.equal(rule('html.js #deck > .slide').overflow, flows ? 'visible' : undefined, where);
    assert.equal(rule('.dots').display, flows ? 'none' : 'flex', `${where}: dots`);
    assert.equal(rule('.hint .desktop-only').display, flows ? 'none' : undefined, `${where}: hint`);
    assert.equal(rule('.hint .mobile-only').display, flows ? 'inline' : 'none', `${where}: hint`);
    // A tool whose demo stands below its text is too long for a deck with single slides.
    const columns = rule('.project-layout')['grid-template-columns'];
    assert.equal(columns, flows ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1.04fr)', `${where}: tool columns`);
  }
});

test('tablets read in the flow without the phone layout', () => {
  for (const [width, height] of [[761, 1024], [768, 1024], [820, 1180], [1024, 768], [1050, 1300]]) {
    const rule = rulesFor(width, height);
    const phone = rulesFor(760, height);
    const where = `${width}x${height}`;
    assert.equal(phone('.metrics')['grid-template-columns'], '1fr');
    assert.notEqual(rule('.metrics')['grid-template-columns'], '1fr', `${where}: metrics`);
    assert.equal(phone('.linkbtn .url').display, 'none');
    assert.notEqual(rule('.linkbtn .url').display, 'none', `${where}: addresses on buttons`);
    assert.equal(rule(':root')['--header-height'], '76px', where);
    // The cover must not change its columns when it is no longer the current chapter.
    const cover = rule('html.js:not([data-part="appendix"]) #deck > #s0');
    assert.equal(cover.display, width > 900 ? 'grid' : 'flex', `${where}: cover`);
    if (width > 900) assert.equal(cover['grid-template-columns'], rule('html.js #deck > #s0:is(.active, .is-entering, .is-leaving)')['grid-template-columns']);
    // The first paint and the flow put the opened slide in the same place.
    const entry = rule('html[data-entry-slide]:not(.js) #deck > .slide');
    assert.deepEqual([entry['justify-content'], entry['padding-top']], ['flex-start', 'calc(var(--header-height) + 48px)'], `${where}: first paint`);
    if (width > 900) assert.equal(rule('html[data-entry-slide]:not(.js) #deck > #s0')['align-content'], cover['align-content'], `${where}: first paint of the cover`);
    assert.equal(phone('html[data-entry-slide]:not(.js) #deck > .slide')['padding-top'], undefined, 'phones stay as they are');
  }
});

test('low windows get lower bars, and only the deck with single slides gets closer text', () => {
  for (const [width, low, close] of [[760, false, false], [844, true, false], [1024, true, false], [1050, true, false], [1051, true, true]]) {
    const rule = rulesFor(width, 650);
    assert.equal(rule(':root')['--header-height'], low ? '60px' : '76px', `${width}px: header`);
    assert.equal(rule('.project-features')['font-size'], close ? '14px' : 'clamp(14px, 1.06vw, 16px)', `${width}px: text`);
  }
});

// "#deck > #s0" has two ids and would win against the hiding rule, so it must name the part.
test('no rule of the flow keeps a main slide on screen while the appendix is open', async () => {
  const css = (await readFile(path.join(APP_ROOT, 'src/css/mobile-flow.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => {
    const [, value, important] = body.match(/\bdisplay:\s*([\w-]+)(\s*!important)?/) ?? [];
    if (!value) return [];
    return selectors.split(/,(?![^(]*\))/).map(item => {
      const selector = item.trim();
      const count = pattern => selector.match(pattern)?.length ?? 0;
      return { selector, value, weight: (important ? 1e4 : 0) + count(/#[\w-]+/g) * 100 + count(/\.[\w-]+|\[[^\]]+\]/g) };
    });
  });
  const hide = rules.find(rule => rule.value === 'none' && rule.selector.startsWith('html.js[data-part="appendix"]'));
  const shows = rules.filter(rule => rule.value !== 'none' && !rule.selector.includes('data-part'));
  assert.ok(hide && shows.length);
  for (const rule of shows) assert.ok(hide.weight > rule.weight, `"${rule.selector}" wins against "${hide.selector}"`);
});

test('#s6 activity chart fits without horizontal scroll container or fixed min-width', async () => {
  const [css, html] = await Promise.all([
    readFile(path.join(APP_ROOT, 'src/css/components.css'), 'utf8'),
    readFile(path.join(APP_ROOT, 'index.html'), 'utf8'),
  ]);
  const grassWrap = css.match(/\.grass-wrap\s*\{([^}]+)\}/)?.[1] ?? '';
  assert.ok(grassWrap, 'missing .grass-wrap rule');
  assert.doesNotMatch(grassWrap, /overflow(?:-x)?:\s*(?:auto|scroll)/);
  const grass = css.match(/\.grass\s*\{([^}]+)\}/)?.[1] ?? '';
  assert.ok(grass, 'missing .grass rule');
  assert.match(grass, /grid-auto-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(grass, /min-width:\s*0/);
  assert.doesNotMatch(grass, /min-width:\s*\d+px/);
  const s6 = html.match(/<section\b[^>]*\bid="s6"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? '';
  assert.ok(s6, 'missing #s6 slide');
  assert.match(s6, /<div class="grass-wrap" role="region" aria-label="GitHub 활동 차트">/);
  assert.doesNotMatch(s6, /가로 스크롤|class="grass-wrap"[^>]*tabindex="0"/);
});
