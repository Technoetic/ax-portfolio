import assert from 'node:assert/strict';
import test from 'node:test';
import { VaultInteraction } from '../src/js/visuals/vault-interaction.js';

function fixture({ reduced = false } = {}) {
  const node = (textContent = '') => Object.assign(new EventTarget(), {
    dataset: {},
    textContent,
    setAttribute(name, value) { this[name] = value; },
  });
  const root = node();
  const win = root.defaultView = node();
  const media = Object.assign(node(), { matches: reduced });
  win.matchMedia = () => media;
  const timers = new Map();
  let nextTimer = 0;
  win.setTimeout = (action, delay) => { timers.set(++nextTimer, { action, delay }); return nextTimer; };
  win.clearTimeout = id => timers.delete(id);
  const observers = [];
  win.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target) { this.target = target; }
    disconnect() { this.target = null; }
  };
  const map = node();
  const slide = { id: 'sav' };
  const status = node('다음 도구를 선택하세요.');
  const note = node('결정과 다음 할 일');
  const hosts = Object.fromEntries(['claude', 'codex', 'antigravity'].map(id => {
    const button = node();
    button.dataset.avHost = id;
    return [id, button];
  }));
  slide.querySelector = () => map;
  root.getElementById = () => slide;
  map.querySelector = key => ({
    '[data-av-status]': status, '[data-av-note]': note,
  })[key];
  map.querySelectorAll = () => Object.values(hosts);
  let interactions = 0;
  const controller = new VaultInteraction({ root, onInteract: () => { interactions++; } });
  controller.activateSlide(slide);
  const visible = (ratio = 1) => {
    const observer = observers.at(-1);
    observer.callback([{ target: map, isIntersecting: ratio > 0, intersectionRatio: ratio }], observer);
  };
  const tick = delay => {
    assert.equal(timers.size, 1);
    const [id, timer] = [...timers][0];
    assert.equal(timer.delay, delay);
    timers.delete(id);
    timer.action();
  };
  return { root, win, media, timers, map, slide, status, note, hosts, controller, visible, tick,
    interactions: () => interactions, click: id => hosts[id].dispatchEvent(new Event('click')) };
}

test('visible entry settles briefly, relays Claude -> Codex -> Antigravity continuously, replays on revisit, and selecting the current host repeats handoff', () => {
  const f = fixture();
  assert.equal(f.map.dataset.avReady, 'true');
  assert.equal(f.hosts.codex.disabled, false);
  f.visible(0.1);
  assert.equal(f.map.dataset.phase, 'idle');
  f.visible();
  assert.equal(f.map.dataset.avTouring, '');
  assert.equal(f.status['aria-live'], 'off');
  assert.equal(f.map.dataset.source, 'claude');
  assert.equal(f.map.dataset.target, 'codex');
  assert.equal(f.map.dataset.phase, 'prepare');
  assert.equal(f.hosts.claude['aria-pressed'], 'true');

  // Slide crossfade settles before Leg 1 launches
  f.tick(520);
  assert.equal(f.map.dataset.phase, 'send');
  assert.equal(f.hosts.claude['aria-pressed'], 'true');
  f.tick(640);
  assert.equal(f.map.dataset.phase, 'store');
  f.tick(480);
  assert.equal(f.map.dataset.phase, 'receive');
  f.tick(720);

  // Smooth intermediate relay at Codex (no abrupt "done" stop prompt mid-tour)
  assert.equal(f.map.dataset.phase, 'relay');
  assert.equal(f.hosts.codex['aria-pressed'], 'true');
  assert.match(f.note.textContent, /Codex/);
  assert.match(f.status.textContent, /Claude Code → Codex · 인계 완료/);

  // Automatic second leg: Codex -> Antigravity
  f.tick(320);
  assert.equal(f.map.dataset.source, 'codex');
  assert.equal(f.map.dataset.target, 'antigravity');
  assert.equal(f.map.dataset.phase, 'send');
  assert.equal(f.hosts.codex['aria-pressed'], 'true');
  f.tick(640); f.tick(480); f.tick(720);
  assert.equal(f.map.dataset.phase, 'done');
  assert.equal(f.hosts.antigravity['aria-pressed'], 'true');
  assert.match(f.status.textContent, /Antigravity.*선택/);
  assert.equal(f.map.dataset.avTouring, undefined);
  assert.equal(f.status['aria-live'], 'polite');
  assert.equal(f.timers.size, 0);
  assert.equal(f.interactions(), 0);

  // Revisiting replays the tour cleanly after entry settle from Claude -> Codex
  f.controller.activateSlide({ id: 's0' });
  f.controller.activateSlide(f.slide);
  f.visible();
  assert.equal(f.map.dataset.avTouring, '');
  assert.equal(f.map.dataset.phase, 'prepare');
  assert.equal(f.map.dataset.source, 'claude');
  assert.equal(f.map.dataset.target, 'codex');

  // Manual click cancels prepare/tour immediately and takes over without delay
  f.click('antigravity');
  assert.equal(f.map.dataset.avTouring, undefined);
  assert.equal(f.map.dataset.target, 'antigravity');
  assert.equal(f.map.dataset.phase, 'send');
  f.tick(640); f.tick(480); f.tick(720);
  assert.equal(f.timers.size, 0);
  f.click('antigravity');
  assert.equal(f.map.dataset.target, 'antigravity');
  assert.equal(f.map.dataset.phase, 'send');
  assert.equal(f.interactions(), 2);
});

test('focusin or leaving during prepare or relay settles cleanly without leaving dangling tour state', () => {
  const f = fixture();
  f.visible();
  assert.equal(f.map.dataset.phase, 'prepare');
  f.map.dispatchEvent(new Event('focusin'));
  assert.equal(f.map.dataset.phase, 'idle');
  assert.equal(f.map.dataset.avTouring, undefined);
  assert.equal(f.status['aria-live'], 'polite');
  assert.equal(f.timers.size, 0);

  // Revisit and interrupt during relay between Leg 1 and Leg 2
  f.controller.activateSlide({ id: 's0' });
  f.controller.activateSlide(f.slide);
  f.visible();
  f.tick(520); f.tick(640); f.tick(480); f.tick(720);
  assert.equal(f.map.dataset.phase, 'relay');
  f.map.dispatchEvent(new Event('focusin'));
  assert.equal(f.map.dataset.phase, 'done');
  assert.equal(f.note.textContent, '결정과 다음 할 일');
  assert.match(f.status.textContent, /Codex.*선택/);
  assert.equal(f.hosts.codex['aria-pressed'], 'true');
  assert.equal(f.map.dataset.avTouring, undefined);
  assert.equal(f.timers.size, 0);
});

test('rapid retargets replace pending timers; leaving, BFCache and motion changes settle a handoff once', () => {
  const f = fixture();
  f.visible();
  f.tick(520);
  const oldTimer = [...f.timers.values()][0];
  f.click('antigravity');
  oldTimer.action();
  assert.equal(f.map.dataset.phase, 'send');
  assert.equal(f.map.dataset.target, 'antigravity');
  assert.equal(f.map.dataset.avTouring, undefined);
  f.tick(640);
  f.controller.activateSlide({ id: 's0' });
  assert.equal(f.timers.size, 0);
  assert.equal(f.map.dataset.phase, 'done');
  f.controller.activateSlide(f.slide);
  f.visible();
  f.click('claude');
  assert.equal(f.map.dataset.source, 'antigravity');
  f.win.dispatchEvent(new Event('pagehide'));
  assert.equal(f.timers.size, 0);
  f.win.dispatchEvent(new Event('pageshow'));
  f.visible();
  assert.equal(f.timers.size, 0);
  f.click('codex');
  f.media.matches = true;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(f.timers.size, 0);
  assert.equal(f.map.dataset.phase, 'done');
  assert.equal(f.hosts.codex['aria-pressed'], 'true');
  f.controller.dispose();
  f.click('antigravity');
  assert.equal(f.timers.size, 0);
  assert.equal(f.hosts.antigravity.disabled, true);
});

test('each host selection ends at that host, including the first click on Claude and choosing the sender mid-flight', () => {
  const f = fixture();
  f.click('claude');
  assert.equal(f.map.dataset.source, 'codex');
  assert.equal(f.map.dataset.target, 'claude');
  f.tick(640); f.tick(480); f.tick(720);
  f.click('antigravity');
  f.tick(640);
  f.click('claude');
  assert.equal(f.map.dataset.source, 'antigravity');
  assert.equal(f.map.dataset.target, 'claude');
  f.tick(640); f.tick(480); f.tick(720);
  assert.equal(f.hosts.claude['aria-pressed'], 'true');
  assert.match(f.status.textContent, /Claude Code.*선택/);
});

test('reduced-motion visitors choose any destination instantly, including replay on the current tool', () => {
  const f = fixture({ reduced: true });
  f.visible();
  assert.equal(f.map.dataset.phase, 'idle');
  assert.equal(f.map.dataset.avTouring, undefined);
  f.click('claude');
  assert.equal(f.map.dataset.source, 'codex');
  assert.equal(f.map.dataset.target, 'claude');
  assert.equal(f.map.dataset.phase, 'done');
  f.click('codex');
  f.click('codex');
  assert.equal(f.map.dataset.source, 'claude');
  assert.equal(f.map.dataset.target, 'codex');
  assert.equal(f.timers.size, 0);
  f.click('antigravity');
  assert.equal(f.map.dataset.source, 'codex');
  assert.match(f.status.textContent, /Antigravity.*선택/);
});
