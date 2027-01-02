import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { computeBuildArtifacts, APP_ROOT } from '../scripts/build.mjs';
import { SLIDE_IDS } from '../src/js/shared/routes.js';
const { mobileHtml, workerJs }=await computeBuildArtifacts();
test('mobile HTML is a separate information architecture without desktop deck or desktop stylesheet',async()=>{
  assert.doesNotMatch(mobileHtml,/id="deck"|class="slide"|portfolio\.axp-.*\.css|src="\.\/assets\/dist\/main\.axp-.*\.js/);
  const ids=[...mobileHtml.matchAll(/<section class="m-view[^"]*" id="([^"]+)" data-view/g)].map(x=>x[1]);
  assert.deepEqual(new Set(ids),new Set([...SLIDE_IDS,'work']));
  assert.equal(ids.length,25);
  for(const tab of ['home','work','tools','profile'])assert.match(mobileHtml,new RegExp('data-tab="'+tab+'"'));
  assert.match(mobileHtml,/<link rel="stylesheet" href="\.\/assets\/dist\/mobile-original\./);
  assert.match(workerJs,/"mobile.html"/);
  const actual=await readFile(APP_ROOT+'/mobile.html','utf8');
  assert.equal(actual.replace(/\r\n/g,'\n'),mobileHtml);
});
