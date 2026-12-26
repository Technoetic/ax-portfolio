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
  const strokes = [];
  let path = [];
  const ctx = {
    strokeStyle: '',
    clearRect() { paints++; },
    beginPath() { path = []; },
    stroke() { strokes.push({ style: this.strokeStyle, points: path }); },
    fill() {}, save() {}, restore() {},
    arc(x, y, r) { assert.ok(Number.isFinite(x + y + r) && r > 0); },
    lineTo(x, y) { assert.ok(Number.isFinite(x + y)); path.push([x, y]); },
    moveTo() {}, setTransform() {}, rotate() {},
    createLinearGradient: gradient,
    createRadialGradient(x0, y0, r0, x, y, r) { lights.push([x, y, r]); return gradient(); },
  };
  const canvas = { getContext: () => noCanvas ? null : ctx };
  const attrs = new Set();
  const nodes = ['vault', 'trace', 'barcode', 'vb6', 'tools', 'field'].map((orbit, i) => Object.assign(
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
    win, host, lights, strokes, orbit: new ProjectOrbit(doc).mount(), canvas, nodes, media, doc,
    visible: isIntersecting => report([{ isIntersecting }]),
    pending: () => frames.size, paints: () => paints,
    hasCanvas: () => attrs.has('data-drawn'),
    isLive: () => attrs.has('data-orbit-live'),
    disconnected: () => disconnected,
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
  assert.equal(f.isLive(), true);
  f.tick(0);
  assert.equal(f.hasCanvas(), true);
  f.tick(40);
  assert.equal(f.paints(), 2);
  f.visible(false);
  assert.equal(f.pending(), 0);
  assert.equal(f.isLive(), false, 'CSS node pings pause off-screen');
  f.visible(true);
  assert.equal(f.isLive(), true);
  f.doc.hidden = true;
  f.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.pending(), 0);
  assert.equal(f.isLive(), false, 'CSS node pings pause in hidden tabs');
  f.doc.hidden = false;
  f.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.pending(), 1);
  assert.equal(f.isLive(), true);
  f.orbit.destroy();
  f.orbit.destroy();
  assert.ok(f.disconnected());
  assert.equal(f.pending(), 0);
  assert.equal(f.hasCanvas(), false);
  assert.equal(f.isLive(), false);
  f.nodes[1].dispatchEvent(new Event('focus'));
  assert.equal(f.paints(), 2);
});

test('reduced motion still responds to focus and leaves no idle animation', () => {
  const f = fixture({ reduced: true });
  f.visible(true);
  assert.equal(f.paints(), 1);
  assert.equal(f.isLive(), false, 'reduced motion keeps CSS pings off');
  f.nodes.find(node => node.dataset.orbit === 'barcode').dispatchEvent(new Event('focus'));
  assert.equal(f.paints(), 2);
  assert.equal(f.pending(), 0);
  f.media.matches = false;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(f.isLive(), true);
  f.tick(100);
  f.media.matches = true;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(f.pending(), 0);
  assert.equal(f.isLive(), false);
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
const pointer = (type, pointerType = 'mouse', extra = {}) =>
  Object.assign(new Event(type), { pointerType, clientX: 150, clientY: 130, ...extra });

test('the orbit runs continuously while visible without stalling after five seconds', () => {
  const f = fixture();
  f.visible(true);
  const reached = run(f, 0, 60_000);
  assert.equal(reached, 60_000);
  assert.equal(f.pending(), 1, 'keeps scheduling frames continuously');
  const before = f.paints();
  f.host.clientWidth = 400;
  f.win.dispatchEvent(new Event('resize'));
  assert.equal(f.paints(), before + 1);
  assert.equal(f.hasCanvas(), true);
  assert.equal(f.pending(), 1);
  f.visible(false);
  assert.equal(f.pending(), 0);
  f.visible(true);
  assert.equal(f.pending(), 1, 'resumes continuously on revisit');
  f.orbit.destroy();
});

test('pointer hover and node focus smoothly boost motion while touch does not, returning to ambient orbit on leave', () => {
  const f = fixture();
  f.host.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 260 });
  f.visible(true);
  const measureStep = startMs => {
    const sin = Math.sin;
    const angles = [];
    let firstSin;
    Math.sin = value => { firstSin ??= value; return sin(value); };
    try {
      for (let now = startMs; now <= startMs + 400; now += 40) {
        firstSin = undefined;
        f.tick(now);
        angles.push(firstSin);
      }
    } finally {
      Math.sin = sin;
    }
    return Math.abs(angles.at(-1) - angles[0]);
  };
  let now = run(f, 0, 1200);
  const ambientDelta = measureStep(now + 40);
  now += 440;

  // Touch entry must not boost pace.
  f.host.dispatchEvent(pointer('pointerenter', 'touch'));
  const touchDelta = measureStep(now + 40);
  now += 440;
  assert.ok(Math.abs(touchDelta - ambientDelta) < ambientDelta * 0.2, 'touch does not accelerate orbit');

  // Mouse hover boosts pace noticeably above ambient cruise.
  f.host.dispatchEvent(pointer('pointerenter', 'mouse'));
  f.host.dispatchEvent(pointer('pointermove', 'mouse', { clientX: 260, clientY: 220 }));
  now = run(f, now + 40, 1200);
  const hoverDelta = measureStep(now + 40);
  now += 440;
  assert.ok(hoverDelta > ambientDelta * 1.25, `expected hover boost (${hoverDelta} > ${ambientDelta})`);

  // Pointer leave settles smoothly back to steady ambient cruise without stopping.
  f.host.dispatchEvent(pointer('pointerleave', 'mouse'));
  now = run(f, now + 40, 2000);
  assert.equal(f.pending(), 1, 'continues smoothly after pointer leaves');
  const settledDelta = measureStep(now + 40);
  now += 440;
  assert.ok(settledDelta < hoverDelta * 0.85 && settledDelta > ambientDelta * 0.75, 'returns to steady ambient speed');

  // Keyboard focus also boosts pace and eases back on blur.
  f.nodes[2].dispatchEvent(new Event('focus'));
  now = run(f, now + 40, 1200);
  const focusDelta = measureStep(now + 40);
  now += 440;
  assert.ok(focusDelta > ambientDelta * 1.25, `expected focus boost (${focusDelta} > ${ambientDelta})`);
  f.nodes[2].dispatchEvent(new Event('blur'));
  now = run(f, now + 40, 2000);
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
  // Verify boundary safety stays intact across long elapsed times.
  f.lights.length = 0;
  run(f, 40, 8000);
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

test('the 12 o’clock vault node curves cleanly into the centre instead of collapsing to a vertical line', () => {
  const f = fixture({ reduced: true });
  // Place the 12 o'clock vault node at exact horizontal centre and trigger a real resize recompute.
  Object.assign(f.nodes[0], { offsetLeft: 160, offsetTop: 47 });
  f.host.clientWidth = 320;
  f.host.clientHeight = 260;
  f.win.dispatchEvent(new Event('resize'));
  f.strokes.length = 0;
  f.visible(true);
  // Vault route uses TONES.vault (#ff9dc2); centered vault curves left via cx = -0.12 * 320 = -38.4 -> mid x = -19.2.
  const vaultRoutes = f.strokes.filter(s => s.style === '#ff9dc2' && s.points.length === 39);
  assert.ok(vaultRoutes.length >= 1, 'must paint the #ff9dc2 vault route');
  const mid = vaultRoutes[0].points[19];
  assert.ok(mid[0] < -15 && mid[0] > -24, `centered vault midpoint x must curve left (~-19.2), got ${mid[0]}`);
  f.orbit.destroy();
});
