// Keep links in the document. The canvas draws only light, orbits and the rotating atlas.
const TAU = Math.PI * 2;
const TONES = { vault: '#68aaff', router: '#bf9dff', check: '#54e2c2', pg: '#ffad67', trace: '#ff9dc2', barcode: '#f4d77a' };

function disc(ctx, x, y, radius, color, alpha) {
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function halo(ctx, x, y, radius, color, alpha) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, color);
  light.addColorStop(.24, color + '70');
  light.addColorStop(1, color + '00');
  disc(ctx, x, y, radius, light, alpha);
}

function stroke(ctx, path, from, to, samples, color, width, alpha) {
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
function comet(ctx, path, t, length, color, strength) {
  const [x, y] = path(t);
  const [tx, ty] = path(t - length);
  const light = ctx.createLinearGradient(tx, ty, x, y);
  light.addColorStop(0, color + '00');
  light.addColorStop(.8, color);
  light.addColorStop(1, '#f0ffff');
  stroke(ctx, path, t - length, t, 13, light, 6, .12 * strength);
  stroke(ctx, path, t - length, t, 13, light, 1.6, strength);
  halo(ctx, x, y, 16, color, .86 * strength);
  disc(ctx, x, y, 2.1, '#f2ffff', strength);
}

function globe(ctx, r, time, tilt, active) {
  halo(ctx, 0, 0, r * 1.89, '#296aff', active ? .9 : .56);
  const glass = ctx.createRadialGradient(-.25 * r, -.19 * r, 0, 0, 0, r);
  glass.addColorStop(0, '#112546');
  glass.addColorStop(.64, '#0d2450');
  glass.addColorStop(.91, '#154e9b');
  glass.addColorStop(1, '#57caff');
  disc(ctx, 0, 0, r, glass, 1);
  ctx.save();
  ctx.rotate(tilt);
  // Orthographic projection of the visible hemisphere, tilted toward the viewer.
  const longitude = time * .19;
  const pitch = .31 + .09 * Math.sin(time * .41);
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
      const size = .46 + depth * .46;
      ctx.moveTo(px + size, py);
      ctx.arc(px, py, size, 0, TAU);
    }
    ctx.globalAlpha = .35 + .24 * Math.cos(lat * 6 - time);
    ctx.fillStyle = i % 5 ? '#8bc3ff' : '#c8ffff';
    ctx.fill();
  }
  // Keep the link legible against the rotating mesh.
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  shade.addColorStop(0, '#071731fa');
  shade.addColorStop(.46, '#071731bd');
  shade.addColorStop(.86, '#07173100');
  disc(ctx, 0, 0, r, shade, 1);
  ctx.restore();
  const rim = t => [r * Math.cos(t), r * Math.sin(t)];
  stroke(ctx, rim, 0, TAU, 96, '#a9e8ff', 1, .75);
  comet(ctx, rim, time * .43 + 4, .94, '#96edff', active ? 1 : .68);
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
    let routes = [], tilt = -.31, target = -.31;

    function paint() {
      if (!width || !height || !visible || doc.hidden) return;
      const active = hover || focus;
      ctx.clearRect(-width / 2, -height / 2, width, height);
      const angle = time * .12;
      tilt += (target - tilt) * .09;
      const slant = motion?.matches ? -.31 : tilt + .08 * Math.sin(time * .32);
      const cos = Math.cos(slant), sin = Math.sin(slant);
      const belt = t => {
        const x = Math.cos(t) * width * .451, y = Math.sin(t) * r * .86;
        return [x * cos - y * sin, x * sin + y * cos];
      };
      const outer = t => [
        width * (-.29 * Math.cos(t) + .255 * Math.sin(t)),
        height * (-.21 * Math.cos(t) - .295 * Math.sin(t)),
      ];
      stroke(ctx, outer, 0, TAU, 128, '#8bb7ff', .95, .29);
      stroke(ctx, belt, 0, TAU, 128, '#77bcff', 1, .38);
      for (let i = 0; i < 132; i++) {
        const [x, y] = outer(TAU * i / 132 + angle * .29);
        const spread = 1 + .15 * Math.sin(39 * i);
        disc(ctx, x * spread, y * spread, i % 7 ? .75 : 1.35, '#9ccaff', .4 + .23 * Math.cos(i + time));
      }
      for (const [i, { key, x, y, trace }] of routes.entries()) {
        const selected = key === active || active === 'atlas';
        const power = selected ? 1 : active ? .28 : .77;
        const tone = TONES[key];
        halo(ctx, x, y, r * .97, tone, .58 * power);
        stroke(ctx, trace, 0, 1, 38, tone, selected ? 11 : 6, .09 * power);
        stroke(ctx, trace, 0, 1, 38, tone, selected ? 2 : 1.3, power);
        for (let k = 1; k < 14; k++) {
          const [px, py] = trace(k / 16);
          disc(ctx, px + 7 * Math.cos(k), py + 8 * Math.sin(2 * k), 1, tone, .79 * power);
        }
        const t = (time * (.188 + i * .011) + .19 * i + .09) % 1;
        comet(ctx, trace, t, Math.min(t, .24), tone, power);
        comet(ctx, outer, angle * 1.7 + i * TAU / routes.length + .47, .41, tone, power);
      }
      globe(ctx, r, time, slant, active === 'atlas');
      // The foreground half of this ring grazes the globe. Its far half passes behind it.
      stroke(ctx, belt, 0, Math.PI, 74, '#91cbff', 1.1, .77);
      const t = (time * .49 + .82) % TAU;
      if (t < Math.PI) comet(ctx, belt, t, Math.min(t, .44), '#8acaff', .94);
      if (!host.hasAttribute('data-drawn')) host.setAttribute('data-drawn', '');
    }

    function tick(now) {
      if (now - last >= 31 || last === null) {
        if (last !== null) time += Math.min(now - last, 80) / 1000;
        last = now;
        paint();
      }
      frame = win.requestAnimationFrame(tick);
    }

    function sync() {
      if (frame !== null) win.cancelAnimationFrame(frame);
      frame = last = null;
      if (!width || !height || !visible || doc.hidden || signal.aborted) return;
      if (motion?.matches || !win.requestAnimationFrame) paint();
      else frame = win.requestAnimationFrame(tick);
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
        const side = key === 'vault' || key === 'pg';
        const cx = width * (key === 'trace' ? -.12 : key === 'barcode' ? .09 : Math.sign(x) * (side ? .28 : -.032));
        const cy = height * (key === 'trace' ? -.20 : key === 'barcode' ? .26 : Math.sign(y) * (side ? -.114 : .324));
        const trace = t => {
          const v = 1 - t;
          return [v * (v * x + 2 * t * cx), v * (v * y + 2 * t * cy)];
        };
        return { key, x, y, trace };
      });
      if (!motion?.matches && win.requestAnimationFrame) paint();
      sync();
    }

    for (const node of nodes) {
      node.addEventListener('pointerenter', () => { hover = node.dataset.orbit; paint(); }, { signal });
      node.addEventListener('pointerleave', () => { hover = ''; paint(); }, { signal });
      node.addEventListener('focus', () => { focus = node.dataset.orbit; paint(); }, { signal });
      node.addEventListener('blur', () => { focus = ''; paint(); }, { signal });
    }
    host.addEventListener('pointermove', event => {
      if (motion?.matches || event.pointerType === 'touch') return;
      const rect = host.getBoundingClientRect();
      target = -.31 + .31 * ((event.clientY - rect.top) / rect.height - .5);
    }, { signal });
    host.addEventListener('pointerleave', () => { target = -.31; }, { signal });
    doc.addEventListener('visibilitychange', sync, { signal });
    motion?.addEventListener?.('change', sync, { signal });
    const observer = win.IntersectionObserver && new win.IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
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
    };
    return this;
  }

  destroy() {
    this.cleanup?.();
    this.cleanup = null;
  }
}
