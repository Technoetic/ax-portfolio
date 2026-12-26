import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { DUAL_TOUR_STEPS, isInjectionProbe, PQC_SCENARIOS, PgBindingDemo } from '../src/js/visuals/pg-binding-demo.js';

function setup({ reduced = false, withPqc = false } = {}) {
  const node = () => Object.assign(new EventTarget(), {
    dataset: {}, textContent: '', hidden: false, setAttribute(name, value) { this[name] = value; },
  });
  const [root, win, figure, form, input, values, result, explain, media, caption, codeEl, step1Label, step2Label, step3Label, sqliPanel, pqcPanel] =
    Array.from({ length: 16 }, node);
  media.matches = reduced;
  pqcPanel.hidden = true;
  input.defaultValue = input.value = 'min@example.org';
  const samples = ['min@example.org', "o'neil@example.org", "' OR '1'='1"].map(email => {
    const sample = node();
    sample.dataset.pgSample = email;
    return sample;
  });
  const modeButtons = withPqc
    ? ['sqli', 'pqc'].map(m => {
        const btn = node();
        btn.dataset.pgMode = m;
        return btn;
      })
    : [];
  const pqcSamples = withPqc
    ? ['tls', 'storage', 'sign', 'kms'].map(k => {
        const btn = node();
        btn.dataset.pgPqcSample = k;
        return btn;
      })
    : [];
  form.contains = element => element === input || samples.includes(element) || pqcSamples.includes(element);
  figure.contains = element => form.contains(element) || modeButtons.includes(element);
  // Emulate native DOM focusin bubbling from <form> up to <figure>.
  form.addEventListener('focusin', () => figure.dispatchEvent(new Event('focusin')));
  const slide = { querySelector: () => figure };
  root.getElementById = () => slide;
  root.defaultView = win;
  figure.querySelectorAll = selector => ({
    '[data-pg-sample]': samples,
    '[data-pg-mode]': modeButtons,
    '[data-pg-pqc-sample]': pqcSamples,
  })[selector] || [];
  figure.querySelector = selector => ({
    '[data-pg-form]': form,
    '[data-pg-input]': input,
    '[data-pg-values]': values,
    '[data-pg-result]': result,
    '[data-pg-explain]': explain,
    '[data-pg-caption]': withPqc ? caption : null,
    '[data-pg-code]': withPqc ? codeEl : null,
    '[data-pg-step1-label]': withPqc ? step1Label : null,
    '[data-pg-step2-label]': withPqc ? step2Label : null,
    '[data-pg-step3-label]': withPqc ? step3Label : null,
    '[data-pg-panel="sqli"]': withPqc ? sqliPanel : null,
    '[data-pg-panel="pqc"]': withPqc ? pqcPanel : null,
  })[selector];
  win.matchMedia = () => media;
  const timers = new Map();
  let nextTimer = 0;
  let now = 0;
  win.setTimeout = (action, ms) => { timers.set(++nextTimer, { action, due: now + ms }); return nextTimer; };
  win.clearTimeout = id => timers.delete(id);
  let observe;
  win.IntersectionObserver = class {
    constructor(callback) { observe = callback; }
    observe() {}
    disconnect() {}
  };
  let interactions = 0;
  const typed = [];
  const controller = new PgBindingDemo({ root, onInteract: () => interactions++, onEdit: dirty => typed.push(dirty) });
  controller.activateSlide(slide);
  const edit = value => { input.value = value; input.dispatchEvent(new Event('input')); };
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
  const revisit = () => { controller.activateSlide(null); controller.activateSlide(slide); };
  return { root, win, media, controller, figure, slide, form, input, values, result, explain, samples, modeButtons, pqcSamples,
    caption, codeEl, step1Label, step2Label, step3Label, sqliPanel, pqcPanel, timers, edit, advance,
    revisit, interactions: () => interactions, typed,
    seen: ratio => observe([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]) };
}

test('edits and example buttons bind literal values, block SQL injection probes, and use exact local lookup', () => {
  assert.equal(isInjectionProbe("' OR '1'='1"), true);
  assert.equal(isInjectionProbe("'; DROP TABLE people; --"), true);
  assert.equal(isInjectionProbe("o'neil@example.org"), false);
  const f = setup();
  assert.equal(f.figure.dataset.pgReady, '');
  assert.equal(f.samples[0]['aria-pressed'], 'true');
  assert.equal(f.figure.dataset.pgAttack, 'no');
  f.samples[1].dispatchEvent(new Event('click'));
  assert.equal(f.input.value, "o'neil@example.org");
  assert.deepEqual(JSON.parse(f.values.textContent), [f.input.value]);
  assert.equal(f.result.textContent, '1행 · id 27');
  assert.equal(f.figure.dataset.pgAttack, 'no');
  assert.equal(f.samples[0]['aria-pressed'], 'false');
  assert.equal(f.samples[1]['aria-pressed'], 'true');
  f.samples[2].dispatchEvent(new Event('click'));
  assert.deepEqual(JSON.parse(f.values.textContent), ["' OR '1'='1"]);
  assert.equal(f.result.textContent, '공격 차단 · 0행');
  assert.equal(f.figure.dataset.pgMatch, 'no');
  assert.equal(f.figure.dataset.pgAttack, 'yes');
  assert.match(f.explain.textContent, /\$1/);
  f.edit(' "이름" & <값> ');
  assert.deepEqual(JSON.parse(f.values.textContent), [' "이름" & <값> ']);
  assert.equal(f.result.textContent, '0행');
  assert.equal(f.figure.dataset.pgMatch, 'no');
  assert.equal(f.figure.dataset.pgAttack, 'no');
  assert.ok(f.samples.every(sample => sample['aria-pressed'] === 'false'));
  f.edit('');
  assert.equal(f.values.textContent, '[""]');
  assert.match(f.result.textContent, /입력/);
  assert.equal(f.timers.size, 0);
});

test('only text of the visitor counts as an input that a new version must not remove', () => {
  const f = setup();
  f.seen(1);
  f.advance(6600);
  f.samples[1].dispatchEvent(new Event('click'));
  assert.ok(f.typed.every(dirty => !dirty), 'neither the examples that play by themselves nor a chosen one');
  f.edit('someone@example.org');
  assert.equal(f.typed.at(-1), true);
  f.revisit();
  assert.equal(f.typed.at(-1), true, 'the text is still there on the next visit');
  f.edit('');
  assert.equal(f.typed.at(-1), false);
  f.edit('someone@example.org');
  f.samples[0].dispatchEvent(new Event('click'));
  assert.equal(f.typed.at(-1), false);
});

test('visible visit cycles continuously through every sample without marking the visitor dirty', () => {
  const f = setup();
  f.seen(0.1);
  assert.equal(f.timers.size, 0);
  f.seen(0.6);
  assert.equal(f.figure.dataset.pgLive, '');
  assert.equal(f.figure.dataset.pgPlaying, '');
  assert.equal(f.figure.dataset.pgTouring, '');
  assert.equal(f.result['aria-live'], 'off');
  assert.equal(f.result.textContent, '1행 · id 12');
  f.advance(2200);
  assert.deepEqual(JSON.parse(f.values.textContent), ["o'neil@example.org"]);
  assert.equal(f.samples[1]['aria-pressed'], 'true');
  assert.equal(f.result.textContent, '1행 · id 27');
  f.advance(2200);
  assert.deepEqual(JSON.parse(f.values.textContent), ["' OR '1'='1"]);
  assert.equal(f.result.textContent, '공격 차단 · 0행');
  assert.equal(f.figure.dataset.pgAttack, 'yes');
  // Wraps seamlessly back to the first sample in an infinite loop
  f.advance(2200);
  assert.deepEqual(JSON.parse(f.values.textContent), ['min@example.org']);
  assert.equal(f.figure.dataset.pgTouring, '');
  assert.equal(f.figure.dataset.pgPlaying, '');
  assert.equal(f.interactions(), 0);
});

test('focus, typing, form submission and navigation cancel auto-cycling without overwriting the last edit', () => {
  const f = setup();
  f.seen(1);
  const queued = [...f.timers.values()].find(timer => timer.due === 2200);
  f.form.dispatchEvent(new Event('focusin'));
  assert.equal(f.timers.size, 0);
  assert.equal(f.figure.dataset.pgTouring, undefined);
  assert.equal(f.figure.dataset.pgLive, '', 'overview map remains smoothly alive while visible');
  f.edit('custom@example.org');
  f.edit("' OR '1'='1");
  queued.action();
  assert.equal(f.input.value, "' OR '1'='1");
  f.advance(180);
  assert.equal(f.figure.dataset.pgPlaying, '');
  assert.equal(f.form.dispatchEvent(new Event('submit', { cancelable: true })), false);
  assert.equal(f.figure.dataset.pgPlaying, '');
  f.controller.activateSlide(null);
  assert.equal(f.timers.size, 0);
  assert.equal(f.figure.dataset.pgPlaying, undefined);
  assert.equal(f.figure.dataset.pgLive, undefined);
  f.controller.activateSlide(f.slide);
  f.seen(1);
  assert.equal(f.input.value, "' OR '1'='1");
  assert.equal(f.figure.dataset.pgTouring, undefined, 'typed input is never overwritten on revisit');
  assert.equal(f.figure.dataset.pgPlaying, '');
});

test('an empty focused field or a browser-restored field is never overwritten by first entry', () => {
  const f = setup();
  f.form.dispatchEvent(new Event('focusin'));
  f.edit('');
  f.seen(1);
  f.controller.activateSlide(null);
  f.controller.activateSlide(f.slide);
  f.seen(1);
  assert.equal(f.input.value, '');
  assert.equal(f.timers.size, 0);

  const restored = setup();
  restored.input.value = 'restored@example.org';
  restored.seen(1);
  assert.equal(restored.input.value, 'restored@example.org');
  assert.deepEqual(JSON.parse(restored.values.textContent), ['restored@example.org']);
  assert.equal(restored.figure.dataset.pgTouring, undefined);
});

test('every new visit restarts the loop cleanly; a late step from an earlier visit cannot override it', () => {
  const f = setup();
  f.seen(1);
  const stale = [...f.timers.values()].find(timer => timer.due === 2200);
  f.advance(2200);
  assert.equal(f.input.value, "o'neil@example.org");
  f.revisit();
  assert.equal(f.timers.size, 0);
  f.seen(1);
  assert.equal(f.figure.dataset.pgTouring, '');
  assert.equal(f.input.value, 'min@example.org');
  stale.action();
  assert.equal(f.input.value, 'min@example.org');
  assert.equal(f.interactions(), 0);
});

test('a typed value survives later visits, while choosing an example lets the next visit resume cycling', () => {
  const f = setup();
  f.seen(1);
  f.edit('custom@example.org');
  assert.equal(f.figure.dataset.pgTouring, undefined);
  f.revisit();
  f.seen(1);
  assert.equal(f.input.value, 'custom@example.org');
  assert.equal(f.figure.dataset.pgTouring, undefined);
  f.samples[2].dispatchEvent(new Event('click'));
  assert.equal(f.input.value, "' OR '1'='1");
  f.revisit();
  f.seen(1);
  assert.equal(f.figure.dataset.pgTouring, '');
  assert.equal(f.input.value, 'min@example.org');
});

test('Enter in the field submits the form and keeps the pulse active without a visible button', () => {
  const f = setup();
  assert.equal(f.figure.dataset.pgPlaying, undefined);
  assert.equal(f.form.dispatchEvent(new Event('submit', { cancelable: true })), false);
  assert.equal(f.figure.dataset.pgPlaying, '');
  assert.equal(f.figure.dataset.pgTouring, undefined);
});

test('reduced motion never starts the examples or ambient pulse, even on a new visit', () => {
  const f = setup({ reduced: true });
  f.seen(1);
  f.revisit();
  f.seen(1);
  assert.equal(f.figure.dataset.pgTouring, undefined);
  assert.equal(f.figure.dataset.pgLive, undefined);
  assert.equal(f.timers.size, 0);
  assert.equal(f.result.textContent, '1행 · id 12');
});

test('the published slide has no run or autoplay buttons, only the field, SQLi choices, and v0.9.0 PQC mode scenarios', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const slide = html.match(/<section\b[^>]*\bid="spg"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(slide, 'missing #spg slide');
  assert.doesNotMatch(slide, /data-pg-run|data-pg-tour/);
  assert.doesNotMatch(slide, /조회 시연|예시 자동 재생/);
  assert.match(slide, /<input\b[^>]*\bdata-pg-input\b/);
  assert.equal(slide.match(/\bdata-pg-sample="/g)?.length, 3);
  assert.ok(slide.includes(`data-pg-sample="' OR '1'='1"`));
  assert.ok(slide.includes('data-pg-mode="sqli"') && slide.includes('data-pg-mode="pqc"'));
  for (const key of ['tls', 'storage', 'sign', 'kms']) {
    assert.ok(slide.includes(`data-pg-pqc-sample="${key}"`), `missing PQC scenario button: ${key}`);
  }
});

test('dual-layer v0.9.0 mode switches cleanly between SQLi ($1) and all four PQC scenarios and preserves typed input', () => {
  const f = setup({ withPqc: true });
  assert.equal(f.figure.dataset.pgView, 'sqli');
  assert.equal(f.sqliPanel.hidden, false);
  assert.equal(f.pqcPanel.hidden, true);
  f.edit('custom@example.org');
  f.modeButtons[1].dispatchEvent(new Event('click'));
  assert.equal(f.figure.dataset.pgView, 'pqc');
  assert.equal(f.modeButtons[1]['aria-pressed'], 'true');
  assert.equal(f.sqliPanel.hidden, true);
  assert.equal(f.pqcPanel.hidden, false);
  assert.equal(f.result.textContent, PQC_SCENARIOS.tls.verdict);
  assert.match(f.codeEl.textContent, /X25519MLKEM768/);
  for (const [idx, key] of ['tls', 'storage', 'sign', 'kms'].entries()) {
    f.pqcSamples[idx].dispatchEvent(new Event('click'));
    assert.equal(f.pqcSamples[idx]['aria-pressed'], 'true');
    assert.equal(f.values.textContent, PQC_SCENARIOS[key].detected);
    assert.equal(f.result.textContent, PQC_SCENARIOS[key].verdict);
  }
  // Returning to SQLi mode preserves the visitor's previously typed email
  f.modeButtons[0].dispatchEvent(new Event('click'));
  assert.equal(f.figure.dataset.pgView, 'sqli');
  assert.equal(f.input.value, 'custom@example.org');
  assert.deepEqual(JSON.parse(f.values.textContent), ['custom@example.org']);
});

test('dual-layer automatic tour loops continuously across SQLi and PQC without marking dirty', () => {
  const f = setup({ withPqc: true });
  assert.ok(DUAL_TOUR_STEPS.every(({ ms }) => ms >= 1400));
  f.seen(1);
  assert.equal(f.figure.dataset.pgTouring, '');
  const shown = [
    ['sqli', '1행 · id 12'],
    ['sqli', '공격 차단 · 0행'],
    ['pqc', PQC_SCENARIOS.tls.verdict],
    ['sqli', '1행 · id 12'],
  ];
  for (const [view, result] of shown) {
    assert.equal(f.figure.dataset.pgView, view);
    assert.equal(f.figure.dataset.pgPlaying, '');
    assert.equal(f.result.textContent, result);
    f.advance(2200);
  }
  assert.equal(f.figure.dataset.pgTouring, '');
  assert.equal(f.figure.dataset.pgPlaying, '');
  assert.equal(f.interactions(), 0);
});

test('keyboard focus on .pg-mode-tabs blocks and cancels auto-cycling, and hidden tabs pause and resume cleanly', () => {
  // Focusing a mode tab outside <form> before visibility blocks autoplay launch
  const blocked = setup({ withPqc: true });
  blocked.root.activeElement = blocked.modeButtons[1];
  blocked.seen(1);
  assert.equal(blocked.figure.dataset.pgTouring, undefined);
  assert.equal(blocked.figure.dataset.pgLive, '');

  // Focusing a mode tab mid-tour cancels the running dual tour immediately
  const active = setup({ withPqc: true });
  active.seen(1);
  assert.equal(active.figure.dataset.pgTouring, '');
  active.root.activeElement = active.modeButtons[1];
  active.figure.dispatchEvent(new Event('focusin'));
  assert.equal(active.figure.dataset.pgTouring, undefined);
  assert.equal(active.timers.size, 0);
  assert.equal(active.interactions(), 1);

  // Opening #spg in a background tab defers autoplay until the tab becomes visible, and resumes on tab return
  const bg = setup({ withPqc: true });
  bg.root.hidden = true;
  bg.seen(1);
  assert.equal(bg.figure.dataset.pgTouring, undefined);
  assert.equal(bg.timers.size, 0);
  bg.root.hidden = false;
  bg.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(bg.figure.dataset.pgTouring, '');
  assert.equal(bg.figure.dataset.pgPlaying, '');
  bg.root.hidden = true;
  bg.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(bg.figure.dataset.pgTouring, undefined);
  assert.equal(bg.timers.size, 0);
  bg.root.hidden = false;
  bg.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(bg.figure.dataset.pgTouring, '', 'resumes continuous cycle on tab return when visitor has not taken over');
});

test('reduced motion and backgrounded pages settle promptly and retain the latest result', () => {
  const f = setup();
  f.seen(1);
  f.root.hidden = true;
  f.root.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.timers.size, 0);
  f.root.hidden = false;
  f.samples[0].dispatchEvent(new Event('click'));
  assert.equal(f.figure.dataset.pgPlaying, '');
  f.media.matches = true;
  f.media.dispatchEvent(new Event('change'));
  assert.equal(f.figure.dataset.pgPlaying, undefined);
  assert.equal(f.figure.dataset.pgTouring, undefined);
  assert.equal(f.figure.dataset.pgLive, undefined);
  f.samples[1].dispatchEvent(new Event('click'));
  assert.equal(f.result.textContent, '1행 · id 27');
  assert.equal(f.timers.size, 0);
  f.controller.dispose();
  f.samples[2].dispatchEvent(new Event('click'));
  assert.equal(f.input.value, "o'neil@example.org");
  assert.equal(f.figure.dataset.pgReady, undefined);
});

test('BFCache hides the tour and restores the current field without overwriting restored input', () => {
  const f = setup();
  f.seen(1);
  f.advance(2200);
  f.win.dispatchEvent(new Event('pagehide'));
  assert.equal(f.timers.size, 0);
  f.input.value = 'browser-restored@example.org';
  f.win.dispatchEvent(new Event('pageshow'));
  f.seen(1);
  assert.deepEqual(JSON.parse(f.values.textContent), ['browser-restored@example.org']);
  assert.equal(f.figure.dataset.pgTouring, undefined);
});
