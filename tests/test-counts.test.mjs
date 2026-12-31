import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const metrics = JSON.parse(await readFile(new URL('../assets/metrics.json', import.meta.url), 'utf8'));
const record = await readFile(new URL('../docs/test-counts.md', import.meta.url), 'utf8');
const chapters = new Map(record.split(/^## /m).slice(1).map(text => [text.slice(0, text.indexOf('\n')), text]));

test('the record of the test counts has one chapter for each tool, named like its repository', () => {
  assert.deepEqual([...chapters.keys()], Object.values(metrics.tools).map(({ repository }) => repository));
});

for (const { repository, measured } of Object.values(metrics.tools)) {
  test('the log lines of ' + repository + ' hold the version and the counts that the pages print', () => {
    const chapter = chapters.get(repository);
    assert.ok(chapter.includes(` v${measured.version} · ${measured.date} · `), 'version and day');
    assert.ok(chapter.includes(`https://github.com/Technoetic/${repository}/commit/${measured.commit})`), 'commit');
    assert.ok(chapter.includes(`](${measured.source})`), 'run');
    const logged = chapter.slice(chapter.indexOf('| --- |')).match(/`[^`]+`/g).join(' ');
    const shown = ['tests', 'testsPerJob', 'pythonTests', 'jsTests', 'deployTests', 'unitTests', 'full', 'lite', 'testsNode22', 'skippedNode22', 'skippedWindows']
      .filter(key => key in measured);
    assert.ok(shown.length > 0);
    for (const key of shown) assert.match(logged, new RegExp(`(?<![\\d.])${measured[key]}(?![\\d.])`), key);
    if (repository === 'cli-kit') {
      assert.ok(logged.includes(`${measured.tests}/${measured.tests} tests passed`));
      assert.ok(logged.includes(`Ran ${measured.pythonTests} tests`));
      assert.ok(logged.includes(`bad=${measured.controls}/${measured.controls} triggered controls`));
    }
    // A test that was left out is told on the page, so the log has to name it as well.
    if (measured.skipped && !measured.jobs) assert.match(logged, new RegExp(`skipped[= ]${measured.skipped}(?!\\d)`));
    if (measured.todo) assert.match(logged, new RegExp('todo ' + measured.todo + '(?!\\d)'));
    if (measured.jobs) {
      const jobs = [...chapter.matchAll(/^\| (.+?) \| (.+?) \|$/gm)].filter(([, names]) => names.includes('windows'));
      const names = jobs.flatMap(([, list]) => list.split('<br>'));
      const skipped = jobs.reduce((sum, [, list, lines]) => sum + list.split('<br>').length * Number(/skipped=(\d+)/.exec(lines)?.[1] ?? 0), 0);
      assert.deepEqual([names.length, names.length * measured.testsPerJob, skipped], [measured.jobs, measured.executions, measured.skipped]);
      assert.equal(measured.passed, measured.executions - measured.skipped);
    }
  });
}
