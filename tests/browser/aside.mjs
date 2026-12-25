// The same scenarios on the owner's PC, in the Aside browser:  node tests/browser/aside.mjs [--only NAME]
// Aside has to be installed and signed in. ASIDE_BOOTSTRAP can name the helper that starts it, as for scripts/export-pdf.mjs.
import { execFile } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { pick, plan, print } from './plan.mjs';
import { startServer } from './server.mjs';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));

// The whole command line of Windows.
const LONGEST = 32767;

export const readScenarios = () => readFile(new URL('scenarios.mjs', import.meta.url), 'utf8');

// Windows gets one line of text, in which each quotation mark has a backslash and each backslash before one is doubled.
export const lengthOnWindows = script => script.length + (script.match(/["\\]/g) ?? []).length;

// The text for `aside repl`: the scenarios without comments and indents, the page interface, and one scenario.
export function buildScript(source, { scenario, args }) {
  const code = source.replaceAll('\r', '').split('\n')
    .map(line => line.trim().replace(/^export /, ''))
    .filter(line => line && !line.startsWith('//'));
  const script = `await (async () => {
${code.join('\n')}
const tab = await openTab('about:blank');
const page = {
goto: url => tab.goto(url),
setViewport: size => tab.setViewportSize(size),
media: ({ reducedMotion }) => tab.emulateMedia({ media: 'screen', reducedMotion }),
evaluate: (question, argument) => tab.evaluate(question, argument),
press: async name => {
const held = name.startsWith('Shift+');
if (held) await tab.keyboard.down('Shift');
await tab.keyboard.press(name.replace('Shift+', ''));
if (held) await tab.keyboard.up('Shift');
},
click: async selector => {
const point = await tab.evaluate(aim, selector);
if (point.error) throw new Error(selector + ': ' + point.error);
await tab.mouse.click(point.x, point.y);
},
wait: milliseconds => new Promise(done => setTimeout(done, milliseconds)),
};
let result;
try {
result = await ${scenario}(page, ${JSON.stringify(args)});
} catch (error) {
result = { problems: [String(error?.message ?? error)] };
}
try { await closeTab(tab); } catch {}
console.log('@@' + JSON.stringify(result) + '@@');
})();`;
  if (lengthOnWindows(script) > LONGEST - 500) throw new Error(`${scenario}: 명령줄에 넣기에는 스크립트가 깁니다(${lengthOnWindows(script)}자).`);
  return script;
}

// The console prints other lines as well.
export function readResult(output) {
  const found = /@@(\{.*\})@@/.exec(output);
  return found ? JSON.parse(found[1]) : { problems: [`Aside가 결과를 내지 않았습니다: ${output.trim().slice(-400)}`] };
}

async function ask(script) {
  const account = process.env.ASIDE_ACCOUNT ? ['--account', process.env.ASIDE_ACCOUNT] : [];
  try {
    const { stdout } = await exec(process.env.ASIDE_CLI || 'aside', [...account, 'repl', script], {
      windowsHide: true,
      timeout: 120000,
      maxBuffer: 4 * 1024 * 1024,
    });
    return readResult(stdout);
  } catch (error) {
    // The message of the error would repeat the whole script.
    return readResult(`${error.stdout ?? ''}\n${error.stderr ?? ''}\n${error.killed ? '2분을 넘겨 멈췄습니다.' : `오류 ${error.code}`}`);
  }
}

async function main() {
  const { values } = parseArgs({ options: { only: { type: 'string' } } });
  if (process.env.ASIDE_BOOTSTRAP) {
    await exec('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', process.env.ASIDE_BOOTSTRAP], { windowsHide: true });
  }
  const source = await readScenarios();
  const server = await startServer({ root });
  let failed = 0;
  try {
    const entries = pick(plan({ ...server, aside: true }), values.only);
    for (const entry of entries) {
      const start = Date.now();
      server.set({ build: '', delay: 0 });
      const result = await ask(buildScript(source, entry));
      if (result.problems.length) failed++;
      console.log(print(entry, result, Date.now() - start));
    }
    console.log(`\nAside: ${entries.length}개 중 ${entries.length - failed}개 통과`);
  } finally {
    await server.close();
  }
  process.exitCode = failed ? 1 : 0;
}

// Node resolves a link in the name of this module, but not in the arguments.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
