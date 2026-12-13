import assert from 'node:assert/strict';
import test from 'node:test';
import { ProjectMotion } from '../src/js/visuals/project-motion.js';

function scene({ isConsole = false, tabCount = 3, inline = false } = {}) {
  const radios = Array.from({ length: tabCount }, (_, i) => ({ type: 'radio', checked: i === 0 }));
  const art = Object.assign(new EventTarget(), {
    classList: { contains: name => isConsole && name === 'bt-console' },
    style: { removeProperty() {} },
  });
  const attributes = new Set();
  const figure = Object.assign(new EventTarget(), {
    hasAttribute: name => attributes.has(name),
    setAttribute: name => attributes.add(name),
    removeAttribute: name => attributes.delete(name),
    contains: node => radios.includes(node),
    querySelector(key) {
      if (key === '.demo-art') return inline ? null : art;
      if (key === '.project-map') return inline ? art : null;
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
    radios,
    playing: () => attributes.has('data-playing'),
    touring: () => attributes.has('data-touring'),
    checkedIndex: () => radios.findIndex(radio => radio.checked),
    choose(index, type) {
      radios.forEach((radio, i) => { radio.checked = i === index; });
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'target', { value: radios[index] });
      figure.dispatchEvent(event);
    },
  };
}

function fixture({ tabCount = 3, reduced = false } = {}) {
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
  const first = scene({ isConsole: true, tabCount });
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

test('entry automatically tours all tabs in sequence without marking the visitor as dirty, and replays on revisit', () => {
  const f = fixture({ tabCount: 3 });
  assert.equal(f.observers[0].target, f.first.figure, 'overview remains visible when detailed artwork is collapsed');
  f.visible(0.1);
  assert.equal(f.first.playing(), false);
  assert.equal(f.first.touring(), false);
  f.visible(0.6);
  assert.equal(f.first.playing(), true);
  assert.equal(f.first.touring(), true);
  assert.equal(f.first.checkedIndex(), 0);
  assert.equal(f.inputs(), 0);

  f.advance(4100);
  assert.equal(f.first.checkedIndex(), 1);
  assert.equal(f.first.playing(), true);
  assert.equal(f.first.touring(), true);

  f.advance(4100);
  assert.equal(f.first.checkedIndex(), 2);
  assert.equal(f.first.playing(), true);
  assert.equal(f.first.touring(), true);

  f.advance(4600);
  assert.equal(f.first.playing(), false);
  assert.equal(f.first.touring(), false);
  assert.equal(f.timers.size, 0);
  assert.equal(f.inputs(), 0);

  // Revisiting the slide restarts the automatic tab tour from tab 0
  f.revisit();
  f.visible(0.6);
  assert.equal(f.first.touring(), true);
  assert.equal(f.first.checkedIndex(), 0);
  f.controller.dispose();
});

test('click, keyboard change, and focusin cancel the automatic tour and replay only the chosen tab', () => {
  const f = fixture({ tabCount: 3 });
  f.visible(0.6);
  assert.equal(f.first.touring(), true);
  f.first.choose(0, 'click');
  assert.equal(f.first.touring(), false);
  assert.equal(f.first.playing(), true);
  assert.equal(f.timers.size, 1);

  const [firstTimer] = f.timers.keys();
  f.first.choose(0, 'click');
  assert.ok(!f.timers.has(firstTimer), 'clicking the current case restarts its animation');

  f.first.choose(1, 'click');
  const [timerAfterClick] = f.timers.keys();
  f.first.choose(1, 'change');
  assert.deepEqual([...f.timers.keys()], [timerAfterClick]);
  assert.equal(f.inputs(), 3);

  f.first.choose(2, 'change');
  assert.equal(f.inputs(), 4);
  f.advance(4600);
  assert.equal(f.first.playing(), false);
  assert.equal(f.timers.size, 0);

  // Focus inside picker cancels an active tour immediately
  f.revisit();
  f.visible(0.6);
  assert.equal(f.first.touring(), true);
  f.first.figure.dispatchEvent(new Event('focusin'));
  assert.equal(f.first.touring(), false);
  f.controller.dispose();
});

test('a partially visible console waits for 60% visibility or an explicit selection; other slides start at 20%', () => {
  const f = fixture({ tabCount: 3 });
  assert.ok(f.observers[0].thresholds.includes(0.6), 'the browser must notify when the console reaches 60%');
  f.visible(0.36);
  assert.equal(f.first.playing(), false);
  assert.equal(f.first.touring(), false);
  f.first.choose(1, 'click');
  assert.equal(f.first.playing(), true);
  assert.equal(f.first.touring(), false);
  const [manualTimer] = f.timers.keys();
  f.visible(0.6);
  assert.deepEqual([...f.timers.keys()], [manualTimer], 'scrolling must not restart an explicit replay');
  f.visible(0.36);
  assert.equal(f.first.playing(), false);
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

test('viewport, motion preference, tab visibility and BFCache cancel active tours and suspend scenes', () => {
  const f = fixture({ tabCount: 3 });
  f.visible(1);
  assert.equal(f.first.touring(), true);
  f.visible(0);
  assert.equal(f.first.playing(), false);
  assert.equal(f.first.touring(), false);
  assert.equal(f.timers.size, 0);

  f.revisit();
  f.visible(1);
  f.media.matches = true;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(f.first.playing(), false);
  assert.equal(f.first.touring(), false);
  f.first.choose(1, 'click');
  assert.equal(f.first.playing(), false);

  f.media.matches = false;
  f.media.dispatchEvent(new Event('change'));
  f.first.choose(1, 'click');
  assert.equal(f.first.playing(), true);

  f.root.hidden = true;
  f.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.first.playing(), false);
  assert.equal(f.timers.size, 0);

  f.win.dispatchEvent(new Event('pagehide'));
  f.root.hidden = false;
  f.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.first.playing(), false);

  f.win.dispatchEvent(new Event('pageshow'));
  f.first.choose(0, 'click');
  assert.equal(f.first.playing(), true);
  f.controller.dispose();
});

test('leaving a slide and disposing cancel work and ignore late callbacks from old scenes', () => {
  const f = fixture(), second = scene();
  f.visible(1);
  const oldObserver = f.observers[0];
  f.controller.activateSlide(second.slide);
  assert.equal(f.first.playing(), false);
  assert.equal(f.first.touring(), false);
  assert.equal(oldObserver.target, null);
  oldObserver.report(1);
  f.first.choose(1, 'click');
  assert.equal(f.inputs(), 0);
  assert.equal(second.playing(), false);
  f.visible(1);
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
  assert.equal(second.touring(), false);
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
  assert.equal(second.touring(), false);
  second.choose(1, 'click');
  assert.equal(second.playing(), true);
  f.win.dispatchEvent(new Event('pagehide'));
  f.win.dispatchEvent(new Event('pageshow'));
  assert.equal(second.playing(), false);
  assert.equal(f.timers.size, 0);
  f.controller.dispose();
});

test('inline examples share one illustration and yield to disclosure focus', () => {
  const f = fixture();
  const single = scene({ inline: true });
  f.controller.activateSlide(single.slide);
  f.visible(1);
  assert.equal(single.touring(), true);
  single.figure.dispatchEvent(new Event('focusin'));
  assert.equal(single.touring(), false);
  single.choose(2, 'change');
  assert.equal(single.playing(), true);
  f.advance(4800);
  assert.equal(single.checkedIndex(), 2);
  assert.equal(single.playing(), false);
  f.controller.dispose();
});
