import assert from 'node:assert/strict';
import test from 'node:test';
import { ProjectOrbit } from '../src/js/visuals/project-orbit.js';

function fixture({ reduced = false, noCanvas = false } = {}) {
  const media = Object.assign(new EventTarget(), { matches: reduced });
  const frames = new Map();
  let next = 0, report, paints = 0, disconnected = false;
  const win = Object.assign(new EventTarget(), {
    matchMedia: () => media, devicePixelRatio: 3,
    requestAnimationFrame(fn) { frames.set(++next, fn); return next; },
    cancelAnimationFrame(id) { frames.delete(id); },
    IntersectionObserver: class {
      constructor(fn) { report = fn; }
      observe() {}
      disconnect() { disconnected = true; }
    },
  });
  const gradient = () => ({ addColorStop() {} });
  const lights = [];
  const ctx = {
    clearRect() { paints++; }, beginPath() {}, stroke() {}, fill() {}, save() {}, restore() {},
    arc(x, y, r) { assert.ok(Number.isFinite(x + y + r) && r > 0); },
    lineTo(x, y) { assert.ok(Number.isFinite(x + y)); },
    moveTo() {}, setTransform() {}, rotate() {},
    createLinearGradient: gradient,
    createRadialGradient(x0, y0, r0, x, y, r) { lights.push([x, y, r]); return gradient(); },
  };
  const canvas = { getContext: () => noCanvas ? null : ctx };
  const attrs = new Set();
  const nodes = ['quote', 'trace', 'barcode', 'vb6', 'tools', 'field'].map((orbit, i) => Object.assign(
    new EventTarget(), { dataset: { orbit }, offsetLeft: 60 + 40 * i, offsetTop: 50 + i * 20 },
  ));
  const doc = Object.assign(new EventTarget(), { defaultView: win, hidden: false });
  const host = Object.assign(new EventTarget(), {
    ownerDocument: doc, clientWidth: 300, clientHeight: 260,
    hasAttribute: key => attrs.has(key),
    setAttribute: key => attrs.add(key),
    removeAttribute: key => attrs.delete(key),
    querySelectorAll: () => nodes,
    querySelector: () => canvas,
  });
  doc.querySelector = () => host;
  return {
    win, host, lights, orbit: new ProjectOrbit(doc).mount(), canvas, nodes, media, doc,
    visible: isIntersecting => report([{ isIntersecting }]),
    pending: () => frames.size, paints: () => paints,
    hasCanvas: () => attrs.has('data-drawn'), disconnected: () => disconnected,
    tick(time) {
      assert.equal(frames.size, 1);
      const [id, fn] = [...frames][0];
      frames.delete(id);
      fn(time);
    },
  };
}

test('the orbit limits density, pauses outside the viewport and follows visibility changes', () => {
  const f = fixture();
  assert.equal(f.canvas.width, 600);
  assert.equal(f.pending(), 0);
  f.visible(true);
  f.tick(0);
  assert.equal(f.hasCanvas(), true);
  f.tick(40);
  assert.equal(f.paints(), 2);
  f.visible(false);
  assert.equal(f.pending(), 0);
  f.visible(true);
  f.doc.hidden = true;
  f.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.pending(), 0);
  f.doc.hidden = false;
  f.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.pending(), 1);
  f.orbit.destroy();
  f.orbit.destroy();
  assert.ok(f.disconnected());
  assert.equal(f.pending(), 0);
  assert.equal(f.hasCanvas(), false);
  f.nodes[1].dispatchEvent(new Event('focus'));
  assert.equal(f.paints(), 2);
});

test('reduced motion still responds to focus and leaves no idle animation', () => {
  const f = fixture({ reduced: true });
  f.visible(true);
  assert.equal(f.paints(), 1);
  f.nodes.find(node => node.dataset.orbit === 'barcode').dispatchEvent(new Event('focus'));
  assert.equal(f.paints(), 2);
  assert.equal(f.pending(), 0);
  f.media.matches = false;
  f.media.dispatchEvent(new Event('change'));
  f.tick(100);
  f.media.matches = true;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(f.pending(), 0);
  f.orbit.destroy();
});

test('resize preserves an existing frame and paints new dimensions before a throttled tick', () => {
  const f = fixture();
  f.visible(true);
  f.tick(0);
  f.win.dispatchEvent(new Event('resize'));
  assert.equal(f.paints(), 1);
  f.host.clientWidth = 400;
  f.win.dispatchEvent(new Event('resize'));
  assert.equal(f.canvas.width, 800);
  assert.equal(f.paints(), 2);
  assert.equal(f.hasCanvas(), true);
  f.visible(false);
  f.host.clientWidth = 0;
  f.win.dispatchEvent(new Event('resize'));
  assert.equal(f.hasCanvas(), false);
  f.orbit.destroy();
});

// Runs the frames of `ms` milliseconds at 25 frames a second and returns the time of the last one.
function run(f, from, ms) {
  let last = from;
  for (let now = from; now <= from + ms && f.pending(); now += 40) {
    f.tick(now);
    last = now;
  }
  return last;
}
const pointer = (type, pointerType = 'mouse') => Object.assign(new Event(type), { pointerType, clientY: 0 });

test('the picture comes to rest within five seconds and schedules no more frames', () => {
  const f = fixture();
  f.visible(true);
  assert.ok(run(f, 0, 60_000) <= 5000);
  assert.equal(f.pending(), 0);
  // A new size is drawn once, still at rest. So is a return to the slide.
  const before = f.paints();
  f.host.clientWidth = 400;
  f.win.dispatchEvent(new Event('resize'));
  assert.equal(f.paints(), before + 1);
  assert.equal(f.hasCanvas(), true);
  f.visible(false);
  f.visible(true);
  assert.equal(f.pending(), 0);
  f.orbit.destroy();
});

test('the picture slows down before it stops', () => {
  const f = fixture();
  f.visible(true);
  // The first cosine of a frame is that of the tilt, which follows the time of the picture.
  const speeds = [];
  const cos = Math.cos;
  let angle, turned = null;
  Math.cos = value => { angle ??= value; return cos(value); };
  try {
    for (let now = 0; f.pending() && now <= 10_000; now += 40) {
      angle = undefined;
      f.tick(now);
      if (turned !== null) speeds.push(Math.abs(angle - turned));
      turned = angle;
    }
  } finally {
    Math.cos = cos;
  }
  assert.ok(speeds.length > 60);
  assert.ok(speeds.at(-1) < Math.max(...speeds) / 20, 'no sudden stop');
  f.orbit.destroy();
});

test('at rest only a pointer over the picture or a focused name moves it, and it stops within two seconds after that', () => {
  const f = fixture();
  f.host.getBoundingClientRect = () => ({ top: 0, height: 260 });
  f.visible(true);
  let now = run(f, 0, 60_000) + 1000;
  f.host.dispatchEvent(pointer('pointerenter', 'touch'));
  assert.equal(f.pending(), 0, 'a finger that scrolls over the picture starts nothing');
  const ways = [
    [() => f.host.dispatchEvent(pointer('pointerenter')), () => f.host.dispatchEvent(pointer('pointerleave'))],
    [() => f.nodes[2].dispatchEvent(new Event('focus')), () => f.nodes[2].dispatchEvent(new Event('blur'))],
  ];
  for (const [start, end] of ways) {
    start();
    assert.equal(f.pending(), 1);
    now = run(f, now, 8000);
    assert.equal(f.pending(), 1, 'it moves as long as the visitor stays');
    end();
    const stopped = run(f, now + 40, 60_000);
    assert.ok(stopped - now <= 2000, String(stopped - now));
    assert.equal(f.pending(), 0);
    now = stopped + 1000;
  }
  // A pointer that was over the picture when the slide went away does not keep it moving on the next visit.
  f.host.dispatchEvent(pointer('pointerenter'));
  run(f, now, 3000);
  f.visible(false);
  f.visible(true);
  assert.ok(run(f, now + 4000, 60_000) - (now + 4000) <= 2000);
  assert.equal(f.pending(), 0);
  f.host.dispatchEvent(pointer('pointermove'));
  assert.equal(f.pending(), 1);
  f.orbit.destroy();
});

test('no light reaches beyond the canvas, also at a point near its border', () => {
  const f = fixture();
  const last = f.nodes.at(-1);
  Object.assign(last, { offsetLeft: 150, offsetTop: 226 }); // the place of the lowest name: 87 % of the height
  f.host.clientWidth = 320;
  f.win.dispatchEvent(new Event('resize'));
  f.visible(true);
  f.tick(0);
  assert.ok(f.lights.some(([x, y, r]) => x === -10 && y === 96 && r === 34), 'the light ends at the border');
  for (const [x, y, r] of f.lights) {
    assert.ok(Math.abs(x) + r <= 160 + 1e-9 && Math.abs(y) + r <= 130 + 1e-9, [x, y, r].join(' '));
  }
  f.orbit.destroy();
});

test('absent canvas support preserves the SVG and native navigation', () => {
  const f = fixture({ noCanvas: true });
  assert.equal(f.hasCanvas(), false);
  assert.equal(f.pending(), 0);
  f.orbit.destroy();
});
