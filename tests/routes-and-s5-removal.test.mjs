import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { APP_ROOT } from '../scripts/build.mjs';
import {
  BOOTSTRAP_PARAM,
  buildReloadUrl,
  cleanBootstrapUrl,
  LEGACY_SLIDE_ALIASES,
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

  for (const hash of ['', '#sav', '#sdr', '#spr', '#spg', '#spgt', '#sbqa', '#svb6', '#sref', '#sbt', '#sw7', '#sw6', '#snaver', '#s4', '#s5', '#%73av', '#no-such-slide', '#%', '#constructor']) {
    const document = new EventTarget();
    document.documentElement = { dataset: {} };
    runInNewContext(startup[1], { document, location: { hash } });
    assert.equal(document.documentElement.dataset.entrySlide, parseSlideHash(hash).id);
    document.dispatchEvent(new Event('DOMContentLoaded'));
    assert.equal(document.documentElement.dataset.entrySlide, undefined);
  }
});

test('the deck groups related projects, links the Naver writing skill, and retires #s5/#s4', async () => {
  const [indexHtml, cvHtml] = await Promise.all([
    readFile(path.join(APP_ROOT, 'index.html'), 'utf8'),
    readFile(path.join(APP_ROOT, 'cv.html'), 'utf8'),
  ]);

  const sectionIds = [...indexHtml.matchAll(/<section\b[^>]*\bclass="[^"]*\bslide\b[^"]*"[^>]*\bid="([^"]+)"/g)].map(
    m => m[1],
  );
  assert.deepEqual(sectionIds, [...SLIDE_IDS]);
  assert.equal(sectionIds.length, 22);
  assert.equal(sectionIds[sectionIds.indexOf('sav') + 1], 'sdr', '#sdr must follow #sav');
  const blogIndex = sectionIds.indexOf('s7');
  assert.equal(sectionIds[blogIndex - 1], 'snaver');
  const naverSlide = indexHtml.match(/<section\b[^>]*\bid="snaver"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.match(naverSlide, /href="https:\/\/github\.com\/Technoetic\/naver-blog-seo-geo"/);
  const sqlIndex = sectionIds.indexOf('sxc');
  assert.deepEqual(sectionIds.slice(sqlIndex, sqlIndex + 6), ['sxc', 'spg', 'spgt', 'sbqa', 'svb6', 'sref']);
  const mdVizIndex = sectionIds.indexOf('smv');
  assert.deepEqual(sectionIds.slice(mdVizIndex, mdVizIndex + 3), ['smv', 'sbt', 'sw7']);
  assert.ok(sectionIds.includes('sctt'), '#sctt slide must exist');
  assert.ok(!sectionIds.includes('s5'), '#s5 slide must not exist');
  assert.ok(!sectionIds.includes('s4'), '#s4 slide must not exist');
  const initialCounter = indexHtml.match(/<span class="counter" id="counter">([^<]+)<\/span>/)?.[1];
  assert.equal(initialCounter, `01 / ${sectionIds.length}`);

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

test('parseSlideHash redirects #s5 and #s4 to #sav and handles deep links & unknown hashes', () => {
  assert.equal(LEGACY_SLIDE_ALIASES.s5, 'sav');
  assert.equal(LEGACY_SLIDE_ALIASES.s4, 'sav');

  assert.deepEqual(parseSlideHash('#s5'), {
    id: 'sav',
    aliased: true,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#s4'), {
    id: 'sav',
    aliased: true,
    unknown: false,
    hadHash: true,
  });
  assert.equal(LEGACY_SLIDE_ALIASES.spr, 'sdr');
  assert.deepEqual(parseSlideHash('#sdr'), {
    id: 'sdr',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#spr'), {
    id: 'sdr',
    aliased: true,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#spgt'), {
    id: 'spgt',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#sbqa'), {
    id: 'sbqa',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#svb6'), {
    id: 'svb6',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#sref'), {
    id: 'sref',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#smv'), {
    id: 'smv',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#sbt'), {
    id: 'sbt',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.equal(LEGACY_SLIDE_ALIASES.sw6, 'sw7');
  assert.deepEqual(parseSlideHash('#sw7'), {
    id: 'sw7',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#sw6'), {
    id: 'sw7',
    aliased: true,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash('#sctt'), {
    id: 'sctt',
    aliased: false,
    unknown: false,
    hadHash: true,
  });
  assert.deepEqual(parseSlideHash(''), {
    id: 's0',
    aliased: false,
    unknown: false,
    hadHash: false,
  });
  assert.deepEqual(parseSlideHash('#unknown-slide'), {
    id: 's0',
    aliased: false,
    unknown: true,
    hadHash: true,
  });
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

test('mobile reading keeps the deck and its neighbors in normal document flow on screen only', async () => {
  const css = (await readFile(path.join(APP_ROOT, 'src/css/mobile-flow.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /^\s*@media screen and \(max-width:\s*760px\)/);
  assert.match(css, /html\.js body\s*\{[^}]*height:\s*auto;[^}]*overflow:\s*visible;/);
  assert.match(css, /html\.js #deck\s*\{[^}]*height:\s*auto;/);
  const slide = css.match(/html\.js #deck > \.slide\s*\{([^}]+)\}/)?.[1];
  for (const style of ['display: flex', 'position: relative', 'overflow: visible', 'visibility: visible', 'opacity: 1']) {
    assert.ok(slide?.includes(style), style);
  }
  assert.match(css, /\.slide \.rise,[^{}]*\.slide \.reveal-pending,[^{}]*\{[^{}]*opacity:\s*1;/);
  assert.match(css, /#deck > #s0\s*\{[^}]*display:\s*flex;/);
  assert.doesNotMatch(css, /overflow-y:\s*scroll|scroll-snap-type:/);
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
