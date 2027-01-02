import assert from 'node:assert/strict';
import test from 'node:test';
import { access } from 'node:fs/promises';
import { APP_ROOT } from '../scripts/build.mjs';
import { CARD_COPY, MOBILE_MAIN_ORDER, MOBILE_QUERY } from '../src/js/screens/mobile-cards.js';
import { MAIN_SLIDE_IDS, SLIDE_IDS } from '../src/js/shared/routes.js';

test('mobile cards cover every existing section exactly, prioritizing the three representative projects', async () => {
  assert.equal(MOBILE_QUERY,'(max-width: 760px)');
  assert.deepEqual(MOBILE_MAIN_ORDER.slice(0,4),['s0','sdhis','spgt','sbqa']);
  assert.equal(MOBILE_MAIN_ORDER.length, MAIN_SLIDE_IDS.length);
  assert.deepEqual(new Set(MOBILE_MAIN_ORDER), new Set(MAIN_SLIDE_IDS));
  assert.deepEqual(Object.keys(CARD_COPY).sort(), [...SLIDE_IDS].sort());
  for (const copy of Object.values(CARD_COPY)) {
    assert.equal(copy[4].length,3);
    assert.ok(copy[2].length > 0);
    if (copy[6]) await access(APP_ROOT+'/'+copy[6]);
  }
});
