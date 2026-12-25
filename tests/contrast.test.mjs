import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { APP_ROOT } from '../scripts/build.mjs';

const CSS = path.join(APP_ROOT, 'src/css');
const read = async name => (await readFile(path.join(CSS, name), 'utf8')).replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
const variables = css => new Map([...css.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{3}(?:[0-9a-f]{3})?)\s*;/gi)].map(([, name, value]) => [name, value]));

// WCAG 2: relative luminance and contrast ratio.
function luminance(hex) {
  const digits = hex.length === 4 ? [...hex.slice(1)].map(digit => digit + digit).join('') : hex.slice(1);
  const [r, g, b] = digits.match(/../g).map(pair => parseInt(pair, 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (one, other) => {
  const [light, dark] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

function assertContrast(colours, names, grounds, least, where) {
  for (const name of names) {
    for (const ground of grounds) {
      const ratio = contrast(colours.get(name), colours.get(ground));
      assert.ok(ratio >= least, `${where}: ${name} ${colours.get(name)} on ${ground} ${colours.get(ground)} is ${ratio.toFixed(2)}:1, not ${least}:1`);
    }
  }
}

// Every colour variable of the page that is used for text, except the page colour itself: it stands on light buttons.
async function textColours(colours, files) {
  const used = new Set();
  for (const file of files) {
    for (const [, name] of (await read(file)).matchAll(/(?<![\w-])color:\s*var\((--[\w-]+)\)/g)) if (colours.has(name) && name !== '--bg') used.add(name);
  }
  return [...used];
}

test('the contrast is computed as in WCAG', () => {
  assert.equal(contrast('#000', '#ffffff'), 21);
  assert.equal(contrast('#767676', '#fff').toFixed(2), '4.54');
  assert.equal(contrast('#252c36', '#0a0c10').toFixed(2), '1.39');
});

test('text colours of the deck reach 4.5:1 on the page and on panels', async () => {
  const tokens = variables(await read('tokens.css'));
  const files = (await readdir(CSS)).filter(name => name.endsWith('.css') && !name.startsWith('cv-'));
  const names = await textColours(tokens, files);
  for (const name of ['--fg', '--fg-dim', '--fg-mute', '--accent-2']) assert.ok(names.includes(name), name);
  assertContrast(tokens, names, ['--bg', '--bg-2'], 4.5, 'deck');
});

test('text colours of the CV reach 4.5:1 on the screen and on paper', async () => {
  const screen = variables(await read('cv-tokens.css'));
  const files = (await readdir(CSS)).filter(name => name.startsWith('cv-'));
  const names = await textColours(screen, files);
  for (const name of ['--fg', '--muted', '--accent']) assert.ok(names.includes(name), name);
  assertContrast(screen, names, ['--bg', '--panel'], 4.5, 'CV');
  const print = variables(/@media print \{[\s\S]*?:root \{([^}]+)\}/.exec(await read('cv-components.css'))[1]);
  assertContrast(print, names, ['--bg', '--panel'], 4.5, 'printed CV');
});

test('the dots at the left edge can be seen and name their slide beside the pointer and the keyboard', async () => {
  const [css, tokens] = [await read('components.css'), variables(await read('tokens.css'))];
  const rule = selector => css.split(`\n${selector} {\n`)[1]?.split('}')[0] ?? assert.fail(`no rule for ${selector}`);
  const states = ['.dots button::before', '.dots button.on::before', '.dots button:is(:hover, :focus-visible)::before'];
  const names = states.map(selector => /background: var\((--[\w-]+)\)/.exec(rule(selector))[1]);
  assertContrast(tokens, names, ['--bg', '--bg-2'], 3, 'dots');
  assert.equal(new Set(names).size, 3, 'the current and the chosen dot look different');

  // The name stands in the footer, over no slide. A transform around it would move it into the column of the dots.
  const label = rule('.dots button:is(:hover, :focus-visible)::after');
  for (const line of ['content: attr(aria-label);', 'position: fixed;', 'bottom: 0;', 'height: var(--footer-height);', 'color: var(--fg);']) assert.ok(label.includes(line), line);
  assert.doesNotMatch(rule('.dots') + rule('.dots button,\n.dots button.on'), /transform|filter|contain|perspective/);
  assert.match(rule('.dots:has(button:hover) button:focus-visible:not(:hover)::after'), /content: none/, 'two names would lie on each other');
  // The footer has its own ground. Whatever lies later on the page needs a lower layer than the name.
  const layer = selector => Number(/z-index: (\d+)/.exec(rule(selector))[1]);
  assert.ok(layer('.dots') > layer('.nav') && layer('.dots') > layer('.hint'));
  assert.match(rule('.dots:has(button:is(:hover, :focus-visible)) ~ .hint'), /visibility: hidden/);
  const page = await readFile(path.join(APP_ROOT, 'src/templates/index.template.html'), 'utf8');
  assert.ok(page.indexOf('id="dots"') < page.indexOf('class="hint"'), 'the selector reaches only what comes later');
});
