import assert from 'node:assert/strict';
import test from 'node:test';
import { ProjectMotion } from '../src/js/visuals/project-motion.js';

function scene({ isConsole = false, tabCount = 3, inline = false } = {}) {
  const radios = Array.from({ length: tabCount }, (_, i) => ({
    type: 'radio',
    checked: i === 0,
    focusVisible: false,
    matches(sel) { return sel === ':focus-visible' && this.focusVisible; },
  }));
  const art = Object.assign(new EventTarget(), {
    classList: { contains: name => isConsole && name === 'bt-console' },
    style: { removeProperty() {} },
  });
  const picker = Object.assign(new EventTarget(), {
    contains: node => radios.includes(node),
  });
  const detail = Object.assign(new EventTarget(), { open: false });
  const attributes = new Set();
  let resets = 0;
  const figure = Object.assign(new EventTarget(), {
    hasAttribute: name => attributes.has(name),
    setAttribute: name => attributes.add(name),
    removeAttribute(name) {
      if (attributes.delete(name) && name === 'data-playing') resets++;
    },
    contains: node => radios.includes(node) || node === picker || node === detail,
    querySelector(key) {
      if (key === '.demo-art') return inline ? null : art;
      if (key === '.project-map') return inline ? art : null;
      if (key === '.demo-picker') return picker;
      if (key === '.map-detail') return detail;
      if (key === 'input:checked') return radios.find(radio => radio.checked) ?? null;
      return null;
    },
    querySelectorAll(key) {
      if (key === 'input[type="radio"]') return radios;
      return [];
    },
  });
  return {
    slide: { querySelector: () => figure },
    figure,
    art,
    picker,
    detail,
    radios,
    playing: () => attributes.has('data-playing'),
    touring: () => attributes.has('data-touring'),
    resets: () => resets,
    checkedIndex: () => radios.findIndex(radio => radio.checked),
    choose(index, type) {
      radios.forEach((radio, i) => { radio.checked = i === index; });
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'target', { value: radios[index] });
      figure.dispatchEvent(event);
    },
  };
}

function fixture({ tabCount = 3, reduced = false, isConsole = true, inline = false } = {}) {
  const root = Object.assign(new EventTarget(), { hidden: false, activeElement: null });
  const win = root.defaultView = new EventTarget();
  const media = Object.assign(new EventTarget(), { matches: reduced });
  win.matchMedia = () => media;
  const timers = new Map(), frames = new Map(), observers = [];
  let nextId = 0, inputs = 0, now = 0;
  win.setTimeout = (action, delay) => { timers.set(++nextId, { action, delay, due: now + delay }); return nextId; };
  win.clearTimeout = id => timers.delete(id);
  win.requestAnimationFrame = action => { frames.set(++nextId, action); return nextId; };
  win.cancelAnimationFrame = id => frames.delete(id);
  win.IntersectionObserver = class {
    constructor(callback, { threshold }) {
      this.callback = callback;
      this.thresholds = threshold;
      observers.push(this);
    }
    observe(target) { this.target = target; }
    disconnect() { this.target = null; }
    report(ratio) { this.callback([{ intersectionRatio: ratio, isIntersecting: ratio > 0 }], this); }
  };
  const controller = new ProjectMotion({ root, onInteract: () => inputs++ });
  const first = scene({ isConsole, tabCount, inline });
  controller.activateSlide(first.slide);
  const advance = ms => {
    const end = now + ms;
    while (timers.size) {
      const [id, timer] = [...timers].sort((a, b) => a[1].due - b[1].due)[0];
      if (timer.due > end) break;
      now = timer.due;
      timers.delete(id);
      timer.action();
    }
    now = end;
  };
  return {
    first, root, win, media, timers, frames, observers, controller, advance,
    inputs: () => inputs,
    visible: ratio => observers.at(-1).report(ratio),
    revisit: (target = first) => {
      controller.activateSlide(null);
      controller.activateSlide(target.slide);
    },
  };
}

test('the five-step quote flow only plays in view and never creates a tab timer', () => {
  const f = fixture();
  const attrs = new Set();
  const flow = Object.assign(new EventTarget(), {
    matches: selector => selector === '.work-flow',
    querySelector: () => null,
    querySelectorAll: () => [],
    setAttribute: name => attrs.add(name),
    hasAttribute: name => attrs.has(name),
    removeAttribute: name => attrs.delete(name),
  });
  f.controller.activateSlide({ querySelector: s => s.includes('.work-flow') ? flow : null });
  assert.equal(f.observers.at(-1).target, flow);
  const playing = () => attrs.has('data-playing');
  assert.equal(playing(), false);
  f.visible(1);
  assert.equal(playing(), true);
  assert.equal(f.timers.size, 0);
  f.visible(0);
  assert.equal(playing(), false);
  f.visible(1);
  f.root.hidden = true;
  f.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(playing(), false);
  f.root.hidden = false;
  f.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(playing(), true);
  f.media.matches = true;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(playing(), false);
  f.media.matches = false;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(playing(), true);
  f.controller.activateSlide(f.first.slide);
  assert.equal(playing(), false);
  f.controller.dispose();
});

test('inline project-map steps sequentially through tabs 1 -> 2 -> 3 -> 1 infinitely while replaying each tab from frame 0', () => {
  const f = fixture({ isConsole: false, inline: true, tabCount: 3 });
  f.visible(0.5);
  assert.equal(f.first.playing(), true);
  assert.equal(f.first.touring(), true);
  assert.equal(f.first.checkedIndex(), 0);
  assert.equal(f.inputs(), 0);

  f.advance(3200);
  assert.equal(f.first.checkedIndex(), 1, 'advances from tab 1 to tab 2');
  assert.equal(f.first.playing(), true);
  assert.equal(f.first.resets(), 1, 'restarts animation from frame 0 on tab 2');

  f.advance(3200);
  assert.equal(f.first.checkedIndex(), 2, 'advances from tab 2 to tab 3');
  assert.equal(f.first.resets(), 2);

  f.advance(3200);
  assert.equal(f.first.checkedIndex(), 0, 'loops cleanly back to tab 1');
  assert.equal(f.first.touring(), true);
  assert.equal(f.inputs(), 0, 'automatic stepping never counts as user interaction');
  f.controller.dispose();
});

test('hovering tabs, opening details, or keyboard focus pauses tab switching while keeping the current tab alive, then resumes cleanly', () => {
  const f = fixture({ isConsole: false, inline: true, tabCount: 3 });
  f.visible(1);
  assert.equal(f.first.touring(), true);

  // Opening <details class="map-detail"> holds the active tab so the reader can read details undisturbed.
  f.first.detail.open = true;
  f.first.detail.dispatchEvent(new Event('toggle'));
  assert.equal(f.first.touring(), false);
  assert.equal(f.first.playing(), true, 'current tab stays animated while details are open');
  assert.equal(f.timers.size, 0);
  f.advance(10_000);
  assert.equal(f.first.checkedIndex(), 0);

  // Closing <details> resumes sequential tab cycling.
  f.first.detail.open = false;
  f.first.detail.dispatchEvent(new Event('toggle'));
  assert.equal(f.first.touring(), true);
  f.advance(3200);
  assert.equal(f.first.checkedIndex(), 1);

  // Mouse hover over .demo-picker pauses cycling; touch does not; pointerleave resumes.
  f.first.picker.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'touch' }));
  assert.equal(f.first.touring(), true, 'touch tap does not freeze cycling');
  f.first.picker.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'mouse' }));
  assert.equal(f.first.touring(), false);
  f.advance(10_000);
  assert.equal(f.first.checkedIndex(), 1);
  f.first.picker.dispatchEvent(Object.assign(new Event('pointerleave'), { pointerType: 'mouse' }));
  assert.equal(f.first.touring(), true);
  f.advance(3200);
  assert.equal(f.first.checkedIndex(), 2);

  // Keyboard :focus-visible inside .demo-picker pauses cycling until focus leaves.
  f.first.radios[2].focusVisible = true;
  const focusIn = new Event('focusin', { bubbles: true });
  Object.defineProperty(focusIn, 'target', { value: f.first.radios[2] });
  f.first.picker.dispatchEvent(focusIn);
  assert.equal(f.first.touring(), false);
  f.advance(10_000);
  assert.equal(f.first.checkedIndex(), 2);
  const focusOut = Object.assign(new Event('focusout', { bubbles: true }), { relatedTarget: null });
  f.first.picker.dispatchEvent(focusOut);
  assert.equal(f.first.touring(), true);
  f.advance(3200);
  assert.equal(f.first.checkedIndex(), 0);
  f.controller.dispose();
});

test('click and keyboard change retrigger from frame 0 and continue sequential playback from the chosen tab', () => {
  const f = fixture({ isConsole: false, inline: true, tabCount: 3 });
  f.visible(1);
  assert.equal(f.first.playing(), true);

  const beforeClick = f.first.resets();
  f.first.choose(0, 'click');
  assert.equal(f.first.playing(), true);
  assert.equal(f.first.resets(), beforeClick + 1, 'clicking the current case restarts from frame 0');

  f.first.choose(1, 'click');
  const resetsAfterClick = f.first.resets();
  const [timerAfterClick] = f.timers.keys();
  f.first.choose(1, 'change');
  assert.equal(f.first.resets(), resetsAfterClick, 'duplicate change after click does not double-reset');
  assert.deepEqual([...f.timers.keys()], [timerAfterClick]);
  assert.equal(f.inputs(), 2);

  // Sequential cycling continues from the clicked tab (1 -> 2).
  f.advance(3200);
  assert.equal(f.first.checkedIndex(), 2);

  f.first.choose(0, 'change');
  assert.equal(f.inputs(), 3);
  assert.equal(f.first.playing(), true);
  f.controller.dispose();
});

test('a partially visible console waits for 60% visibility or an explicit selection; other slides start at 20%', () => {
  const f = fixture({ tabCount: 3 });
  assert.ok(f.observers[0].thresholds.includes(0.6), 'the browser must notify when the console reaches 60%');
  f.visible(0.36);
  assert.equal(f.first.playing(), false);
  f.first.choose(1, 'click');
  assert.equal(f.first.playing(), true);
  const resetsAfterManual = f.first.resets();
  f.visible(0.6);
  assert.equal(f.first.resets(), resetsAfterManual, 'scrolling must not restart an active scene');
  assert.equal(f.first.touring(), true, 'reaches 60% and begins stepping tabs');
  f.visible(0.36);
  assert.equal(f.first.playing(), false);
  assert.equal(f.timers.size, 0);
  f.visible(0.19);
  f.first.choose(0, 'click');
  assert.equal(f.first.playing(), false);

  const other = scene({ tabCount: 4 });
  f.controller.activateSlide(other.slide);
  f.visible(0.2);
  assert.equal(other.playing(), true, 'other diagrams start at 20% visibility');
  assert.equal(other.touring(), true);
  f.controller.dispose();
});

test('viewport, motion preference, tab visibility and BFCache suspend and resume sequential cycling cleanly', () => {
  const f = fixture({ tabCount: 3 });
  f.visible(1);
  assert.equal(f.first.playing(), true);
  assert.equal(f.first.touring(), true);
  f.visible(0);
  assert.equal(f.first.playing(), false);
  assert.equal(f.timers.size, 0);

  f.revisit();
  f.visible(1);
  f.media.matches = true;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(f.first.playing(), false);
  assert.equal(f.timers.size, 0);
  f.first.choose(1, 'click');
  assert.equal(f.first.playing(), false);

  f.media.matches = false;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(f.first.playing(), true, 'resumes continuously when reduced motion turns off');
  assert.equal(f.first.touring(), true);

  f.root.hidden = true;
  f.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.first.playing(), false);
  assert.equal(f.timers.size, 0);

  f.win.dispatchEvent(new Event('pagehide'));
  f.root.hidden = false;
  f.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.first.playing(), false);

  f.win.dispatchEvent(new Event('pageshow'));
  assert.equal(f.first.playing(), true, 'resumes continuously after BFCache restore');
  assert.equal(f.first.touring(), true);
  f.controller.dispose();
});

test('leaving a slide and disposing cancel timers and ignore late callbacks from old scenes', () => {
  const f = fixture(), second = scene();
  f.visible(1);
  const oldObserver = f.observers[0];
  f.controller.activateSlide(second.slide);
  assert.equal(f.first.playing(), false);
  assert.equal(f.timers.size, 0);
  assert.equal(oldObserver.target, null);
  oldObserver.report(1);
  f.first.choose(1, 'click');
  assert.equal(f.inputs(), 0);
  assert.equal(second.playing(), false);
  f.visible(1);
  assert.equal(second.playing(), true);
  assert.equal(second.touring(), true);
  const move = () => second.art.dispatchEvent(Object.assign(new Event('pointermove'), {
    pointerType: 'mouse', clientX: 40, clientY: 35,
  }));
  move();
  assert.equal(f.frames.size, 1);
  f.controller.dispose();
  f.visible(1);
  second.choose(1, 'change');
  move();
  f.media.dispatchEvent(new Event('change'));
  f.root.dispatchEvent(new Event('visibilitychange'));
  f.win.dispatchEvent(new Event('pageshow'));
  assert.equal(f.observers.at(-1).target, null);
  assert.equal(second.playing(), false);
  assert.equal(f.timers.size, 0);
  assert.equal(f.frames.size, 0);
  assert.equal(f.inputs(), 0);
});

test('without a viewport observer, only an explicit selection starts the scene', () => {
  const f = fixture();
  delete f.win.IntersectionObserver;
  const second = scene();
  f.controller.activateSlide(second.slide);
  assert.equal(second.playing(), false);
  second.choose(1, 'click');
  assert.equal(second.playing(), true);
  assert.equal(second.touring(), false);
  f.win.dispatchEvent(new Event('pagehide'));
  f.win.dispatchEvent(new Event('pageshow'));
  assert.equal(second.playing(), false);
  assert.equal(f.timers.size, 0);
  f.controller.dispose();
});
