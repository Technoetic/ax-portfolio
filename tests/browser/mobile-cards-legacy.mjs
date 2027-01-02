import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chooseBrowser, startChrome } from './chrome.mjs';
import { startServer } from './server.mjs';
import { MOBILE_MAIN_ORDER, CARD_COPY } from '../../src/js/screens/mobile-cards.js';
import { SLIDE_IDS, LEGACY_SLIDE_ALIASES, APPENDIX_SLIDE_IDS } from '../../src/js/shared/routes.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { values } = parseArgs({ options: { browser: { type: 'string' } } });
const server = await startServer({ root });
let page;
try {
  page = await startChrome({ command: chooseBrowser({ flag: values.browser, env: process.env }) });
  const state = () => page.evaluate(() => {
    const slide = document.querySelector('#deck > .slide.active');
    const rect = slide?.getBoundingClientRect();
    const card = slide?.querySelector('.mobile-card');
    const shown = [...document.querySelectorAll('#deck > .slide')].filter(el => getComputedStyle(el).display !== 'none');
    return {
      id: slide?.id, mode: document.documentElement.dataset.mobileCards, detail: document.documentElement.dataset.mobileDetail,
      visible: shown.map(el => el.id), hash: location.hash, counter: document.getElementById('counter')?.textContent,
      card: card && getComputedStyle(card).display !== 'none', width: document.documentElement.scrollWidth,
      viewport: innerWidth, scroll: slide?.scrollTop, scrollHeight: slide?.scrollHeight, height: slide?.clientHeight,
      button: slide?.querySelector('.mobile-card-button.primary')?.getBoundingClientRect().toJSON(),
      bounds: rect?.toJSON(),
    };
  });
  const waitFor = async (id, detail) => {
    let found;
    for (let i=0; i<80; i++) {
      found=await state();
      if (found.id===id && found.mode==='true' && found.detail===String(detail)) return found;
      await page.wait(50);
    }
    assert.fail(JSON.stringify(found));
  };
  const assertCard = (v, id) => {
    assert.equal(v.id,id);
    assert.deepEqual(v.visible,[id]);
    assert.ok(v.card);
    assert.equal(v.width,v.viewport);
    assert.ok(v.button.width>=44 && v.button.height>=44);
    assert.ok(v.button.bottom<=v.bounds.bottom+1, 'primary CTA clipped on '+id+' '+JSON.stringify(v.button));
  };
  const swipe = (dx, dy=0) => page.touchSwipe({ x: dx<0 ? 335 : 45, y: 285, dx, dy });
  const choose = id => page.evaluate(id => {
    const select=document.getElementById('section-select'); select.value=id; select.dispatchEvent(new Event('change',{bubbles:true}));
  }, id);
  await page.media({ reducedMotion: 'no-preference' });
  await page.setViewport({ width:390, height:844 });
  await page.goto(server.url+'?view=desktop');
  assertCard(await waitFor('s0', false),'s0');
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#s0 .mobile-card')).animationName),'mobile-card-in');
  await swipe(-250);
  assertCard(await waitFor('sdhis', false),'sdhis');
  await page.media({ reducedMotion: 'reduce' });
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#sdhis .mobile-card')).animationName),'none');
  await swipe(-250);
  assertCard(await waitFor('spgt', false),'spgt');
  await swipe(-250);
  assertCard(await waitFor('sbqa', false),'sbqa');
  await swipe(250);
  assertCard(await waitFor('spgt', false),'spgt');
  // Vertical and short gestures do not advance the deck.
  await page.touchSwipe({x:180,y:550,dx:10,dy:-260});
  assert.equal((await state()).id,'spgt');
  await page.touchSwipe({x:200,y:285,dx:-25,dy:0});
  assert.equal((await state()).id,'spgt');
  // Explicit buttons provide an equivalent way to navigate.
  await page.click('#next');
  await waitFor('sbqa', false);
  await page.click('#sbqa .mobile-card-button.primary');
  const detailed=await waitFor('sbqa', true);
  assert.equal(detailed.card,false);
  assert.ok(detailed.scrollHeight>detailed.height);
  await page.touchSwipe({x:180,y:650,dx:0,dy:-350});
  assert.ok((await state()).scroll>0);
  await page.touchSwipe({x:330,y:285,dx:-250,dy:0});
  assert.equal((await state()).id,'sbqa','detail swipe did not turn a card');
  await page.click('#sbqa .mobile-card-back');
  assertCard(await waitFor('sbqa', false),'sbqa');
  await page.evaluate(()=>history.back());
  assertCard(await waitFor('spgt', false),'spgt');
  await page.evaluate(()=>history.forward());
  assertCard(await waitFor('sbqa', false),'sbqa');
  // Every card and every existing link has a reachable, non-overflowing view.
  assert.deepEqual(new Set(Object.keys(CARD_COPY)),new Set(SLIDE_IDS));
  assert.equal(MOBILE_MAIN_ORDER.length,13);
  for (const id of [...MOBILE_MAIN_ORDER,...APPENDIX_SLIDE_IDS]) {
    if ((await state()).id!==id) await choose(id);
    assertCard(await waitFor(id,false),id);
  }
  for (const id of SLIDE_IDS) {
    await page.goto(server.url+'?view=desktop&link='+id+'#'+id);
    const v=await waitFor(id,id!=='s0');
    assert.equal(v.hash,'#'+id);
    assert.deepEqual(v.visible,[id]);
    assert.equal(v.width,v.viewport);
  }
  for (const [alias,id] of Object.entries(LEGACY_SLIDE_ALIASES)) {
    await page.goto(server.url+'?view=desktop&alias='+alias+'#'+alias);
    assert.equal((await waitFor(id,true)).hash,'#'+id);
  }
  await page.setViewport({width:320,height:568});
  await page.goto(server.url+'?view=desktop&narrow=1#s0');
  assertCard(await waitFor('s0',false),'s0');
  // A selected detail stays usable when rotated/resized; PC starts with original deck.
  await page.setViewport({width:1440,height:900});
  await page.wait(200);
  const desk=await state();
  assert.equal(desk.mode,'false'); assert.equal(desk.id,'s0'); assert.ok(!desk.card);
  await page.setViewport({width:390,height:844});
  await page.wait(200);
  assertCard(await waitFor('s0',false),'s0');
  await page.goto(server.url+'?view=reading#s0');
  await page.wait(150);
  const reading=await state();
  assert.equal(reading.mode,'false'); assert.equal(reading.visible.length,13);
  console.log(page.version+': 24 cards and 24 direct links, real horizontal/vertical touch, motion and reduced motion, short gesture, detail, buttons, history, 4 legacy links, 320px, desktop resize, continuous reading passed');
} finally {
  await page?.close();
  await server.close();
}
