// Keep links in the document. The canvas draws only light, orbits and the rotating globe.
// Runs continuously while visible and honors prefers-reduced-motion, hidden tabs and off-screen pauses.
const TAU = Math.PI * 2;
const BASE_PACE = 1;
const ACTIVE_PACE = 1.68;
const FRAME_MS = 24;
const TONES = { vault: '#ff9dc2', trace: '#68aaff', barcode: '#bf9dff', vb6: '#54e2c2', tools: '#ffad67', field: '#f4d77a' };

function disc(ctx, x, y, radius, color, alpha) {
  if (!(radius > 0) || alpha <= 0) return;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function halo(ctx, x, y, radius, color, alpha, halfW, halfH) {
  const limit = Math.min(halfW - Math.abs(x), halfH - Math.abs(y));
  const clamped = Math.min(radius, limit);
  if (!(clamped > 0.5) || alpha <= 0) return;
  const light = ctx.createRadialGradient(x, y, 0, x, y, clamped);
  light.addColorStop(0, color);
  light.addColorStop(.24, color + '70');
  light.addColorStop(1, color + '00');
  disc(ctx, x, y, clamped, light, alpha);
}

function stroke(ctx, path, from, to, samples, color, width, alpha) {
  if (alpha <= 0 || Math.abs(to - from) < 1e-5) return;
  ctx.beginPath();
  for (let i = 0; i <= samples; i++) {
    const [x, y] = path(from + (to - from) * i / samples);
    ctx.lineTo(x, y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = alpha;
  ctx.stroke();
}

// Sweep a tapered tail along the curve, with a bright head and a wider penumbra.
function comet(ctx, path, t, length, color, strength, halfW, halfH, scale = 1) {
  const [x, y] = path(t);
  const [tx, ty] = path(t - length);
  if (Math.hypot(x - tx, y - ty) < 1e-4) return;
  const light = ctx.createLinearGradient(tx, ty, x, y);
  light.addColorStop(0, color + '00');
  light.addColorStop(.78, color);
  light.addColorStop(1, '#f4ffff');
  stroke(ctx, path, t - length, t, 14, light, 6.2 * scale, .13 * strength);
  stroke(ctx, path, t - length, t, 14, light, 1.7 * scale, strength);
  halo(ctx, x, y, 16 * scale, color, .88 * strength, halfW, halfH);
  disc(ctx, x, y, 2.2 * scale, '#f4ffff', strength);
}

function globe(ctx, r, time, tilt, halfW, halfH) {
  const breathe = 1 + .055 * Math.sin(time * 1.15);
  halo(ctx, 0, 0, r * 1.88 * breathe, '#296aff', .54 + .1 * Math.sin(time * 1.15), halfW, halfH);
  const glass = ctx.createRadialGradient(-.25 * r, -.19 * r, 0, 0, 0, r);
  glass.addColorStop(0, '#12294d');
  glass.addColorStop(.62, '#0d2450');
  glass.addColorStop(.9, '#1754a8');
  glass.addColorStop(1, '#68d4ff');
  disc(ctx, 0, 0, r, glass, 1);

  ctx.save();
  ctx.rotate(tilt);
  // Dual orthographic projection: primary latitude mesh + counter-drifting luminous meridian lattice.
  const longitude = time * .28;
  const pitch = .31 + .12 * Math.sin(time * .52);
  const c = Math.cos(pitch), s = Math.sin(pitch);
  const parallels = r > 76 ? 30 : 21;
  for (let i = 1; i < parallels; i++) {
    const lat = Math.PI * (i / parallels - .5);
    const y = Math.sin(lat), ring = Math.cos(lat);
    const count = Math.round(parallels * 2.4 * ring);
    ctx.beginPath();
    for (let j = 0; j < count; j++) {
      const angle = TAU * j / count + longitude;
      const z = ring * Math.cos(angle);
      const depth = z * c - y * s;
      if (depth < 0) continue;
      const px = r * ring * Math.sin(angle), py = r * (y * c + z * s);
      const size = .48 + depth * .52;
      ctx.moveTo(px + size, py);
      ctx.arc(px, py, size, 0, TAU);
    }
    ctx.globalAlpha = .34 + .28 * Math.cos(lat * 6 - time * 1.35);
    ctx.fillStyle = i % 5 ? '#8bc3ff' : '#d2ffff';
    ctx.fill();
  }

  // Subtle counter-rotating inner orbital meridian beacons inside the hemisphere.
  const innerLon = -time * .19;
  ctx.beginPath();
  for (let m = 0; m < 6; m++) {
    const lon = innerLon + m * Math.PI / 3;
    for (let k = -6; k <= 6; k++) {
      const lat = k * .22;
      const ring = Math.cos(lat), y = Math.sin(lat);
      const z = ring * Math.cos(lon);
      const depth = z * c - y * s;
      if (depth < 0.08) continue;
      const px = r * .92 * ring * Math.sin(lon), py = r * .92 * (y * c + z * s);
      const size = .45 + depth * .45;
      ctx.moveTo(px + size, py);
      ctx.arc(px, py, size, 0, TAU);
    }
  }
  ctx.globalAlpha = .26 + .14 * Math.sin(time * .9);
  ctx.fillStyle = '#c4b5ff';
  ctx.fill();

  // Keep the label legible against the rotating mesh.
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  shade.addColorStop(0, '#071731fa');
  shade.addColorStop(.46, '#071731bd');
  shade.addColorStop(.86, '#07173100');
  disc(ctx, 0, 0, r, shade, 1);
  ctx.restore();

  const rim = t => [r * Math.cos(t), r * Math.sin(t)];
  stroke(ctx, rim, 0, TAU, 96, '#a9e8ff', 1.05, .78);
  comet(ctx, rim, time * .56 + 4, .98, '#96edff', .76, halfW, halfH, .95);
  comet(ctx, rim, -time * .38 + 1.2, -.76, '#bf9dff', .52, halfW, halfH, .78);
}

export class ProjectOrbit {
  constructor(root = document) {
    this.root = root;
  }

  mount() {
    this.destroy();
    const host = this.root.querySelector('.project-orbit');
    const canvas = host?.querySelector('.orbit-field');
    const doc = host?.ownerDocument;
    const win = doc?.defaultView;
    if (!canvas || !win) return this;
    let ctx;
    try { ctx = canvas.getContext('2d'); } catch { return this; }
    if (!ctx) return this;

    const nodes = [...host.querySelectorAll('[data-orbit]')];
    const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)');
    const abort = new AbortController();
    const { signal } = abort;
    let width = 0, height = 0, r = 0, frame = null, last = null, time = 0;
    let visible = !win.IntersectionObserver, hover = '', focus = '';
    let routes = [], tilt = -.31, targetTilt = -.31, yaw = 0, targetYaw = 0;
    let over = false, pace = BASE_PACE;

    const engaged = () => over || focus !== '';
    const moves = () => !motion?.matches && Boolean(win.requestAnimationFrame);

    function paint() {
      if (!width || !height || !visible || doc.hidden) return;
      const halfW = width / 2, halfH = height / 2;
      const active = hover || focus;
      ctx.clearRect(-halfW, -halfH, width, height);

      const angle = time * .18;
      const slant = motion?.matches ? -.31 : tilt + .1 * Math.sin(time * .44);
      const precession = motion?.matches ? 0 : yaw + .085 * Math.sin(time * .29);
      const cos = Math.cos(slant), sin = Math.sin(slant);
      const pCos = Math.cos(precession), pSin = Math.sin(precession);

      const belt = t => {
        const x = Math.cos(t) * width * .451, y = Math.sin(t) * r * .86;
        return [x * cos - y * sin, x * sin + y * cos];
      };
      const outer = t => {
        const ox = width * (-.29 * Math.cos(t) + .255 * Math.sin(t));
        const oy = height * (-.21 * Math.cos(t) - .295 * Math.sin(t));
        return [ox * pCos - oy * pSin, ox * pSin + oy * pCos];
      };
      // Counter-rotating inclined harmonic meridian ring weaving behind and across the field.
      const mTilt = slant + .96 + (motion?.matches ? 0 : .06 * Math.cos(time * .37));
      const mCos = Math.cos(mTilt), mSin = Math.sin(mTilt);
      const meridian = t => {
        const x = Math.cos(t) * Math.min(width * .39, height * .43);
        const y = Math.sin(t) * r * .92;
        return [x * mCos - y * mSin, x * mSin + y * mCos];
      };

      // 1. Expanding concentric resonance waves radiating smoothly from the core.
      const maxWave = Math.min(halfW, halfH) * .92;
      for (let w = 0; w < 3; w++) {
        const phase = (time * .22 + w / 3) % 1;
        const rad = r + phase * Math.max(0, maxWave - r);
        const waveAlpha = Math.sin(phase * Math.PI) * .18;
        if (rad > 0 && waveAlpha > .005) {
          const ring = t => [rad * Math.cos(t), rad * Math.sin(t)];
          stroke(ctx, ring, 0, TAU, 72, w % 2 ? '#8bc8ff' : '#b79cff', .85, waveAlpha);
        }
      }

      // 2. Orbital rings (back halves drawn behind the globe).
      stroke(ctx, outer, 0, TAU, 128, '#8bb7ff', .95, .31);
      stroke(ctx, meridian, Math.PI, TAU, 72, '#a78bfa', .85, .24);
      stroke(ctx, belt, Math.PI, TAU, 72, '#77bcff', 1, .35);

      // 3. Dual counter-drifting starfield dust streams for 3D depth parallax.
      for (let i = 0; i < 126; i++) {
        const [x, y] = outer(TAU * i / 126 + angle * .36);
        const spread = 1 + .15 * Math.sin(39 * i + time * .25);
        const twinkle = .34 + .28 * Math.cos(i * 1.3 + time * 1.45);
        disc(ctx, x * spread, y * spread, i % 7 ? .75 : 1.4, i % 11 ? '#9ccaff' : '#d7c4ff', twinkle);
      }
      for (let i = 0; i < 44; i++) {
        const [x, y] = meridian(TAU * i / 44 - angle * .52);
        const spread = 1 + .11 * Math.cos(17 * i - time * .3);
        const twinkle = .24 + .22 * Math.sin(i * 1.7 - time * 1.6);
        disc(ctx, x * spread, y * spread, i % 5 ? .65 : 1.2, '#b9d9ff', twinkle);
      }

      // 4. Six bidirectional project routes: node <-> core continuous circulation.
      for (const [i, { key, x, y, trace }] of routes.entries()) {
        const selected = key === active;
        const power = selected ? 1 : active ? .32 : .82;
        const tone = TONES[key];
        const pulse = 1 + .05 * Math.sin(time * 1.5 + i * 1.05);
        halo(ctx, x, y, r * .97 * pulse, tone, .58 * power, halfW, halfH);
        stroke(ctx, trace, 0, 1, 38, tone, selected ? 11.5 : 6.2, .1 * power);
        stroke(ctx, trace, 0, 1, 38, tone, selected ? 2.1 : 1.35, power);

        // Drifting starlight beads flowing smoothly along each curved route.
        const beadShift = (time * .09 + i * .13) % (1 / 12);
        for (let k = 1; k < 13; k++) {
          const u = (k / 13 + beadShift) % 1;
          const [px, py] = trace(u);
          const sway = 6.5 * Math.sin(k * 1.7 + time * 1.1);
          const fade = Math.sin(u * Math.PI);
          disc(ctx, px + sway * .7, py + 7 * Math.cos(k * 2 - time * .9), .95 + .3 * fade, tone, .72 * power * fade);
        }

        // Primary comet flowing inward (node -> core) + harmonic return pulse (core -> node).
        const tIn = (time * (.24 + i * .014) + .17 * i + .08) % 1;
        comet(ctx, trace, tIn, Math.min(tIn, .27), tone, power, halfW, halfH);
        const tOut = 1 - ((time * (.16 + i * .01) + .53 + .19 * i) % 1);
        comet(ctx, trace, tOut, -Math.min(1 - tOut, .19), tone, .62 * power, halfW, halfH, .78);

        // Node-toned satellites cruising along the outer celestial ring.
        comet(ctx, outer, angle * 1.9 + i * TAU / routes.length + .47, .44, tone, power, halfW, halfH);
      }

      // 5. Rotating luminous central globe.
      globe(ctx, r, time, slant, halfW, halfH);

      // 6. Foreground halves of meridian & equatorial rings passing in front of the globe.
      stroke(ctx, meridian, 0, Math.PI, 72, '#c5b0ff', .95, .48);
      const mt = (-time * .58 + 2.1) % TAU;
      const mtNorm = (mt + TAU) % TAU;
      if (mtNorm < Math.PI) comet(ctx, meridian, mtNorm, -Math.min(Math.PI - mtNorm, .42), '#c8b2ff', .78, halfW, halfH, .85);

      stroke(ctx, belt, 0, Math.PI, 74, '#91cbff', 1.15, .82);
      const bt1 = (time * .58 + .82) % TAU;
      if (bt1 < Math.PI) comet(ctx, belt, bt1, Math.min(bt1, .46), '#8acaff', .96, halfW, halfH);
      const bt2 = (time * .58 + .82 + Math.PI) % TAU;
      if (bt2 < Math.PI) comet(ctx, belt, bt2, Math.min(bt2, .38), '#7ee7d2', .74, halfW, halfH, .82);

      if (!host.hasAttribute('data-drawn')) host.setAttribute('data-drawn', '');
    }

    function tick(now) {
      if (now - last >= FRAME_MS || last === null) {
        const passed = last === null ? 0 : Math.min(Math.max(0, now - last), 80);
        const dt = passed / 1000;
        const goalPace = engaged() ? ACTIVE_PACE : BASE_PACE;
        pace += (goalPace - pace) * Math.min(1, dt * 4.5);
        time += pace * dt;
        // Keep time bounded cleanly over multi-hour sessions without visible phase jumps.
        if (time > 1e6) time %= 1e5;
        tilt += (targetTilt - tilt) * Math.min(1, Math.max(.08, dt * 5));
        yaw += (targetYaw - yaw) * Math.min(1, Math.max(.08, dt * 5));
        last = now;
        paint();
      }
      if (moves() && visible && !doc.hidden && !signal.aborted) frame = win.requestAnimationFrame(tick);
      else frame = last = null;
    }

    function sync() {
      if (frame !== null) win.cancelAnimationFrame(frame);
      frame = last = null;
      const activeLoop = Boolean(width && height && visible && !doc.hidden && !signal.aborted && moves());
      if (activeLoop) host.setAttribute('data-orbit-live', '');
      else host.removeAttribute('data-orbit-live');
      if (!width || !height || !visible || doc.hidden || signal.aborted) return;
      if (moves()) frame = win.requestAnimationFrame(tick);
      else paint();
    }

    function resize() {
      const w = host.clientWidth, h = host.clientHeight;
      const ratio = Math.min(win.devicePixelRatio || 1, 2);
      const pixelsX = Math.round(w * ratio), pixelsY = Math.round(h * ratio);
      if (width === w && height === h && canvas.width === pixelsX && canvas.height === pixelsY) return;
      width = w;
      height = h;
      r = Math.min(width, height) * .2;
      // Resizing clears the drawing buffer, even if animation frames are throttled.
      host.removeAttribute('data-drawn');
      canvas.width = pixelsX;
      canvas.height = pixelsY;
      ctx.setTransform(ratio, 0, 0, ratio, canvas.width / 2, canvas.height / 2);
      routes = nodes.filter(node => TONES[node.dataset.orbit]).map(node => {
        const key = node.dataset.orbit;
        const x = node.offsetLeft - width / 2, y = node.offsetTop - height / 2;
        const side = key === 'trace' || key === 'tools';
        const cx = width * (key === 'vault' ? -.12 : key === 'field' ? .09 : Math.sign(x) * (side ? .28 : -.032));
        const cy = height * (key === 'vault' ? -.20 : key === 'field' ? .26 : Math.sign(y) * (side ? -.114 : .324));
        const trace = t => {
          const v = 1 - t;
          return [v * (v * x + 2 * t * cx), v * (v * y + 2 * t * cy)];
        };
        return { key, x, y, trace };
      });
      if (moves()) paint();
      sync();
    }

    for (const node of nodes) {
      node.addEventListener('pointerenter', () => { hover = node.dataset.orbit; paint(); }, { signal });
      node.addEventListener('pointerleave', () => { hover = ''; paint(); }, { signal });
      node.addEventListener('focus', () => { focus = node.dataset.orbit; paint(); }, { signal });
      node.addEventListener('blur', () => { focus = ''; paint(); }, { signal });
    }
    const enter = event => {
      if (event.pointerType === 'touch') return;
      over = true;
    };
    host.addEventListener('pointerenter', enter, { signal });
    host.addEventListener('pointermove', event => {
      enter(event);
      if (motion?.matches || event.pointerType === 'touch') return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetTilt = -.31 + .31 * ((event.clientY - rect.top) / rect.height - .5);
      targetYaw = .16 * ((event.clientX - rect.left) / rect.width - .5);
    }, { signal });
    host.addEventListener('pointerleave', () => { over = false; targetTilt = -.31; targetYaw = 0; }, { signal });
    doc.addEventListener('visibilitychange', sync, { signal });
    motion?.addEventListener?.('change', sync, { signal });
    const observer = win.IntersectionObserver && new win.IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) { over = false; targetTilt = -.31; targetYaw = 0; }
      focus = nodes.find(node => node === doc.activeElement)?.dataset.orbit ?? '';
      sync();
    });
    const size = win.ResizeObserver && new win.ResizeObserver(resize);
    observer?.observe(host);
    size?.observe(host);
    win.addEventListener('resize', resize, { signal });
    resize();
    this.cleanup = () => {
      abort.abort();
      observer?.disconnect();
      size?.disconnect();
      if (frame !== null) win.cancelAnimationFrame(frame);
      host.removeAttribute('data-drawn');
      host.removeAttribute('data-orbit-live');
    };
    return this;
  }

  destroy() {
    this.cleanup?.();
    this.cleanup = null;
  }
}
