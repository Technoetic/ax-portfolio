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
  const ctx = {
    clearRect() { paints++; }, beginPath() {}, stroke() {}, fill() {}, save() {}, restore() {},
    arc(x, y, r) { assert.ok(Number.isFinite(x + y + r) && r > 0); },
    lineTo(x, y) { assert.ok(Number.isFinite(x + y)); },
    moveTo() {}, setTransform() {}, rotate() {},
    createLinearGradient: gradient, createRadialGradient: gradient,
  };
  const canvas = { getContext: () => noCanvas ? null : ctx };
  const attrs = new Set();
  const nodes = ['atlas', 'vault', 'router', 'check', 'pg', 'trace', 'barcode'].map((orbit, i) => Object.assign(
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
    win, host, orbit: new ProjectOrbit(doc).mount(), canvas, nodes, media, doc,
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

test('absent canvas support preserves the SVG and native navigation', () => {
  const f = fixture({ noCanvas: true });
  assert.equal(f.hasCanvas(), false);
  assert.equal(f.pending(), 0);
  f.orbit.destroy();
});
