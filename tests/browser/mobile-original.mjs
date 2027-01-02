import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chooseBrowser,startChrome } from './chrome.mjs';
import { startServer } from './server.mjs';
import { SLIDE_IDS, LEGACY_SLIDE_ALIASES } from '../../src/js/shared/routes.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const {values}=parseArgs({options:{browser:{type:'string'}}});
const server=await startServer({root});
let page;
try {
  page=await startChrome({command:chooseBrowser({flag:values.browser,env:process.env})});
  await page.setViewport({width:390,height:844});
  await page.media({reducedMotion:'reduce'});
  await page.goto(server.url+'mobile.html');
  const state=()=>page.evaluate(()=>({
    url:location.href, id:document.querySelector('[data-view]:not([hidden])')?.id,
    views:[...document.querySelectorAll('[data-view]:not([hidden])')].map(x=>x.id),
    tab:document.querySelector('.m-tabbar a[aria-current="page"]')?.dataset.tab,
    original:!!document.getElementById('deck'), viewport:innerWidth, width:document.documentElement?.scrollWidth,
    main:document.body?.dataset.buildId, position:document.querySelector('#rail-position')?.textContent,
  }));
  const wait=async (id,predicate=()=>true)=>{let s;for(let i=0;i<150;i++){try{s=await state();if(s.id===id&&s.main&&predicate(s))return s;}catch{/* navigation can briefly have no document */}await page.wait(30);}assert.fail(JSON.stringify(s));};
  const verify=(s,id,tab)=>{assert.deepEqual(s.views,[id]);assert.equal(s.id,id);if(tab)assert.equal(s.tab,tab);assert.equal(s.original,false);assert.equal(s.width,s.viewport);};
  verify(await wait('s0'),'s0','home');
  const rail=async()=>page.evaluate(()=>({y:document.getElementById('feature-rail').getBoundingClientRect().top,position:document.getElementById('rail-position').textContent,left:document.getElementById('feature-rail').scrollLeft}));
  const railWait=async expected=>{let r;for(let i=0;i<50;i++){r=await rail();if(r.position===expected)return;await page.wait(35);}assert.equal(r.position,expected);};
  const top=(await rail()).y;
  await page.touchSwipe({x:335,y:Math.round(top+70),dx:-250,dy:0});
  await railWait('02 / 03');
  await page.touchSwipe({x:335,y:Math.round(top+70),dx:-250,dy:0});
  await railWait('03 / 03');
  await page.click('#rail-prev');
  await railWait('02 / 03');
  await page.click('.m-tabbar [data-tab="work"]');
  verify(await wait('work'),'work','work');
  await page.click('.work-stack a[href="#spgt"]');
  verify(await wait('spgt'),'spgt','work');
  assert.ok(await page.evaluate(()=>document.getElementById('spgt').innerText.includes('검증 기록 및 한계')));
  await page.touchSwipe({x:170,y:660,dx:0,dy:-330});
  assert.ok(await page.evaluate(()=>scrollY>0));
  await page.evaluate(()=>history.back());
  verify(await wait('work'),'work','work');
  await page.evaluate(()=>history.forward());
  verify(await wait('spgt'),'spgt','work');
  await page.click('.m-tabbar [data-tab="tools"]');
  verify(await wait('stools'),'stools','tools');
  const search=q=>page.evaluate(value=>{const e=document.getElementById('tool-search');e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));return [...document.querySelectorAll('[data-tool-row]:not([hidden])')].map(e=>e.querySelector('strong').textContent);},q);
  assert.deepEqual(await search('barcodeqa'),['BarcodeQA']);
  assert.deepEqual(await search('nothing-here'),[]);
  assert.ok(await page.evaluate(()=>!document.getElementById('tool-empty').hidden));
  assert.equal((await search('')).length,14);
  await page.click('.tool-directory a[href="#sav"]');
  verify(await wait('sav'),'sav','tools');
  await page.click('.m-tabbar [data-tab="profile"]');
  verify(await wait('scv'),'scv','profile');
  // All previously public section bookmarks and aliases resolve to the new mobile documents.
  for(const id of SLIDE_IDS) {
    await page.goto(server.url+'mobile.html?link='+id+'#'+id);
    verify(await wait(id),id);
  }
  for(const [alias,id] of Object.entries(LEGACY_SLIDE_ALIASES)) {
    await page.goto(server.url+'mobile.html?alias='+alias+'#'+alias);
    const s=await wait(id);assert.equal(new URL(s.url).hash,'#'+id);verify(s,id);
  }
  for(const [width,height] of [[320,568],[390,844],[430,932]]) {
    await page.setViewport({width,height});await page.goto(server.url+'mobile.html?width='+width+'#s0');
    verify(await wait('s0'),'s0','home');
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.m-tabbar a')].every(e=>e.getBoundingClientRect().width>=44&&e.getBoundingClientRect().height>=44)));
    await page.goto(server.url+'mobile.html?width='+width+'#sbqa');verify(await wait('sbqa'),'sbqa','work');
  }
  // The actual root redirects on a phone, preserving the section bookmark.
  // Navigate using the page so the intermediate document's location.replace is not mistaken for a completed load.
  await page.evaluate(url=>{setTimeout(()=>location.assign(url),0);},server.url+'?mobile-route=1#sbqa');
  const redirected=await wait('sbqa',s=>new URL(s.url).searchParams.get('mobile-route')==='1');assert.ok(new URL(redirected.url).pathname.endsWith('/mobile.html'));assert.equal(new URL(redirected.url).hash,'#sbqa');
  await page.goto(server.url+'?view=reading#s0');
  assert.ok(await page.evaluate(()=>!!document.getElementById('deck')&&document.documentElement.dataset.mobileCards==='false'));
  await page.setViewport({width:1440,height:900});
  await page.goto(server.url+'?desktop=1#s0');
  assert.ok(await page.evaluate(()=>!!document.getElementById('deck')&&!document.querySelector('.m-tabbar')&&document.querySelector('.slide.active')?.id==='s0'));
  // No-script progressive enhancement exposes all content and real anchor links.
  await page.scripts(false);
  await page.goto(server.url+'mobile.html?noscript=1#s0');
  assert.equal(await page.evaluate(()=>document.querySelectorAll('[data-view]:not([hidden])').length),25);
  console.log(page.version+': independent mobile app, real swipe rail 1→2→3, buttons, history, search, 24 routes+4 aliases, 3 phone widths, root redirect and unchanged desktop passed');
} finally {await page?.close();await server.close();}
