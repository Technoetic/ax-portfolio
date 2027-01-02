import { LEGACY_SLIDE_ALIASES } from './shared/routes.axp-d52e3f8b9cad.js';
import { VersionService } from './services/version-service.axp-d52e3f8b9cad.js';
import { registerPortfolioPwa } from './services/pwa-service.axp-d52e3f8b9cad.js';

// This document has its own routes and content. No DeckScreen or desktop CSS runs here.
const views = [...document.querySelectorAll('[data-view]')];
const byId = new Map(views.map(view => [view.id,view]));
const decode = hash => { try { return decodeURIComponent(hash.slice(1)); } catch { return 's0'; } };
const resolve = hash => {
  const raw=decode(hash);
  const id=Object.hasOwn(LEGACY_SLIDE_ALIASES,raw)?LEGACY_SLIDE_ALIASES[raw]:raw;
  return byId.has(id)?id:'s0';
};
const saved = new Map();
let active = null;
let restoring = false;
const tabs = [...document.querySelectorAll('[data-tab]')];
function show(id,{focus=false,restore=false}={}) {
  const view=byId.get(id) ?? byId.get('s0');
  if(active && active!==view && !restoring) saved.set(active.id,window.scrollY);
  active=view;
  document.documentElement.dataset.mobileUi='true';
  views.forEach(el=>{el.hidden=el!==view;});
  tabs.forEach(tab=>{
    if(tab.dataset.tab===view.dataset.tabOwner) tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  });
  document.title=id==='s0'?'전문준 · AX / 모바일 포트폴리오':(view.querySelector('h1')?.textContent||'포트폴리오')+' · 전문준';
  window.scrollTo({top:restore?(saved.get(id)||0):0,behavior:'instant'});
  if(focus) view.querySelector('h1')?.focus({preventScroll:true});
  if(id==='s0') requestAnimationFrame(updateRail);
}
function handleHash({restore=false,focus=false}={}) {
  const id=resolve(location.hash);
  const raw=decode(location.hash);
  if(raw && raw!==id) history.replaceState(history.state,'','#'+id);
  if(active?.id!==id) show(id,{focus,restore});
}
history.scrollRestoration='manual';
handleHash();
document.addEventListener('click',event=>{
  const skip=event.target.closest?.('a.skip');
  if(skip){event.preventDefault();document.getElementById('mobile-main').focus();return;}
  const link=event.target.closest?.('a[data-route]');
  if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
  const id=resolve(link.hash);
  event.preventDefault();
  if(active?.id===id){window.scrollTo({top:0,behavior:'instant'});return;}
  if(active) saved.set(active.id,window.scrollY);
  history.pushState(null,'','#'+id);
  show(id,{focus:true});
});
window.addEventListener('popstate',()=>{restoring=true;handleHash({restore:true,focus:true});restoring=false;});
window.addEventListener('hashchange',()=>handleHash({restore:true,focus:true}));
window.addEventListener('scroll',()=>{if(active) saved.set(active.id,window.scrollY);},{passive:true});

// Native scrolling and snapping do the gesture work, including platform inertia.
const rail=document.getElementById('feature-rail');
const cards=rail?[...rail.children]:[];
const position=document.getElementById('rail-position');
const prev=document.getElementById('rail-prev'), next=document.getElementById('rail-next');
let selected=0;
function updateRail() {
  if(!rail||!cards.length)return;
  const start=rail.getBoundingClientRect().left+parseFloat(getComputedStyle(rail).paddingLeft);
  selected=cards.reduce((best,card,i)=>Math.abs(card.getBoundingClientRect().left-start)<Math.abs(cards[best].getBoundingClientRect().left-start)?i:best,0);
  if(position)position.textContent=String(selected+1).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0');
  if(prev)prev.disabled=selected===0;
  if(next)next.disabled=selected===cards.length-1;
}
function moveRail(delta) {
  if(!rail)return;
  const target=cards[Math.max(0,Math.min(cards.length-1,selected+delta))];
  const start=rail.getBoundingClientRect().left+parseFloat(getComputedStyle(rail).paddingLeft);
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  rail.scrollBy({left:target.getBoundingClientRect().left-start,behavior:reduce?'instant':'smooth'});
}
rail?.addEventListener('scroll',updateRail,{passive:true});
window.addEventListener('resize',updateRail,{passive:true});
prev?.addEventListener('click',()=>moveRail(-1));
next?.addEventListener('click',()=>moveRail(1));
updateRail();

const search=document.getElementById('tool-search');
const rows=[...document.querySelectorAll('[data-tool-row]')];
function filter() {
  const q=search.value.trim().toLocaleLowerCase('ko');
  let n=0;
  for(const row of rows){row.hidden=!row.textContent.toLocaleLowerCase('ko').includes(q);if(!row.hidden)n++;}
  document.getElementById('tool-count').textContent=n+'개 도구';
  document.getElementById('tool-empty').hidden=n!==0;
}
search?.addEventListener('input',filter);

const baseUrl=new URL('./',location.href);
registerPortfolioPwa(baseUrl);
const loadedBuild=document.querySelector('meta[name="app-build-id"]')?.content;
document.body.dataset.buildId=loadedBuild;
const version=new VersionService({baseUrl,loadedBuild});
async function checkVersion() {
  await version.refresh();
  document.getElementById('m-update').hidden=!(version.status==='available'&&version.pendingBuild);
}
document.getElementById('m-reload')?.addEventListener('click',()=>location.reload());
checkVersion();
window.addEventListener('online',checkVersion);
window.addEventListener('focus',checkVersion);
window.addEventListener('pageshow',event=>{if(event.persisted)checkVersion();});
