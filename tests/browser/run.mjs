// npm run test:browser -- [--browser PATH] [--only NAME] [--out DIR]
// Runs all scenarios in the browser of the CI runner. DIR gets a picture and the details of each scenario that fails.
import { realpathSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chooseBrowser, startChrome } from './chrome.mjs';
import { pick, plan, print } from './plan.mjs';
import * as scenarios from './scenarios.mjs';
import { startServer } from './server.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));

// The page has to stay without errors. Another host that does not answer is no fault of the page.
export const faults = (errors, origin) => [...new Set(errors
  .filter(({ source, url = '' }) => source !== 'network' || url.startsWith(origin))
  .map(({ text, url = '' }) => `화면이 오류를 남겼습니다: ${text} ${url}`.trim().slice(0, 400)))];

async function play(page, server, { scenario, args, scripts = true, errors: expected = false }) {
  server.set({ build: '', delay: 0 });
  await page.scripts(scripts);
  page.errors();
  let result;
  try {
    result = await scenarios[scenario](page, args);
  } catch (error) {
    result = { problems: [error.message] };
  }
  if (!expected) result.problems.push(...faults(page.errors(), server.origin));
  return result;
}

async function keep(folder, page, { name, title }, result) {
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, `${name}.json`), `${JSON.stringify({ title, ...result }, null, 2)}\n`);
  await writeFile(path.join(folder, `${name}.png`), await page.picture());
}

async function main() {
  const { values } = parseArgs({ options: { browser: { type: 'string' }, only: { type: 'string' }, out: { type: 'string' } } });
  const command = chooseBrowser({ flag: values.browser, env: process.env });
  const server = await startServer({ root });
  let page;
  let failed = 0;
  try {
    const entries = pick(plan(server), values.only);
    page = await startChrome({ command });
    for (const entry of entries) {
      const start = Date.now();
      const result = await play(page, server, entry);
      console.log(print(entry, result, Date.now() - start));
      if (!result.problems.length) continue;
      failed++;
      if (values.out) await keep(path.resolve(values.out), page, entry, result).catch(error => console.log(`      기록하지 못했습니다: ${error.message}`));
    }
    console.log(`\n${page.version}: ${entries.length}개 중 ${entries.length - failed}개 통과`);
  } finally {
    await page?.close();
    await server.close();
  }
  if (failed) process.exitCode = 1;
}

// Node resolves a link in the name of this module, but not in the arguments.
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
