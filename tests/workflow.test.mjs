import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { APP_ROOT } from '../scripts/build.mjs';

const workflow = (await readFile(path.join(APP_ROOT, '.github/workflows/verify.yml'), 'utf8')).replace(/\r\n/g, '\n');
const [head, body] = workflow.split('\njobs:\n');
const jobs = new Map(body.split(/^(?=  [\w-]+:$)/m).filter(part => /^  [\w-]+:\n/.test(part))
  .map(part => [/^  ([\w-]+):/.exec(part)[1], part]));

test('the check that main requires succeeds only when every other job succeeded', () => {
  const gate = jobs.get('source-checks');
  const others = [...jobs.keys()].filter(name => name !== 'source-checks');
  assert.deepEqual(others, ['unit-checks', 'browser-checks']);
  assert.ok(gate.includes(`\n    needs: [${others.join(', ')}]\n`));
  assert.match(gate, /\n    if: always\(\)\n/, 'a skipped check would count as passed');
  assert.doesNotMatch(gate, /continue-on-error|\|\|/);
  // Each result has a name, and each name has to be "success".
  const names = others.map(name => new RegExp(`^ {10}(\\w+): \\$\\{\\{ needs\\.${name}\\.result \\}\\}$`, 'm').exec(gate)?.[1]);
  assert.equal(gate.trimEnd().split('\n').at(-1).trim(), names.map(name => `[ "$${name}" = success ]`).join(' && '));
  for (const name of others) assert.doesNotMatch(jobs.get(name), /continue-on-error|\n    (?:if|needs):/, name);
});

test('a pull request is checked once, and only there the retained files are compared', () => {
  // A second run for the same commit would have a check of the same name, without the comparison.
  assert.match(head, /\n  push:\n    branches: \[main\]\n  pull_request:\n/);
  assert.match(jobs.get('unit-checks'), /if: github\.event_name == 'pull_request'\n +run: node scripts\/retain-assets\.mjs --check\n/);
  assert.match(jobs.get('unit-checks'), /run: npm test\n/);
  assert.match(jobs.get('browser-checks'), /run: npm run test:browser -- --out test-results\/browser\n/);
});

test('the workflow may only read, and names every action by its commit', () => {
  assert.match(head, /\npermissions:\n  contents: read\n/);
  assert.doesNotMatch(body, /: write\b/);
  const actions = [...body.matchAll(/uses: (.+)/g)].map(([, action]) => action);
  assert.ok(actions.length >= 4);
  for (const action of actions) assert.match(action, /@[a-f0-9]{40} # v\d/);
});
