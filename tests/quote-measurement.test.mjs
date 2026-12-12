import assert from 'node:assert/strict';
import test from 'node:test';
import { renderQuoteMeasurement as render } from '../scripts/quote-measurement.mjs';

// Synthetic fixtures only. The published JSON may legitimately become populated later.
const sample = {
  startDate: '2000-02-28', endDate: '2000-02-29', quoteCount: 3,
  beforeMinutes: 1.25, afterMinutes: 2, includesReview: true,
};
const empty = Object.fromEntries(Object.keys(sample).map(key => [key, null]));

test('the complete null form hides the line and partial submissions fail', () => {
  assert.equal(render(empty), '');
  for (const key of Object.keys(sample)) {
    assert.throws(() => render({ ...sample, [key]: null }));
    assert.throws(() => render({ ...empty, [key]: sample[key] }));
    const incomplete = { ...sample };
    delete incomplete[key];
    assert.throws(() => render(incomplete));
  }
});

test('reports the supplied averages, matched sample, period and review scope without inferring savings', () => {
  assert.equal(render(sample),
    '현장 실측 · 견적 1건 평균 1.25분 → 2분 · 3건 비교 · 2000-02-28 ~ 2000-02-29 · 담당자 검토 포함');
  assert.equal(render({ ...sample, startDate: sample.endDate, includesReview: false, afterMinutes: 1.25 }),
    '현장 실측 · 견적 1건 평균 1.25분 → 1.25분 · 3건 비교 · 2000-02-29 · 담당자 검토 제외');
});

test('rejects invalid calendar dates, reversed ranges and markup', () => {
  for (const date of ['2001-02-29', '2000-02-30', '2000-13-01', '2000-2-1', '2000-02-28<img>', 1]) {
    assert.throws(() => render({ ...sample, endDate: date }));
  }
  assert.throws(() => render({ ...sample, startDate: '2000-03-01' }));
  for (const input of [null, {}, [], { ...sample, note: '<script>' }, { ...empty, extra: null }]) {
    assert.throws(() => render(input));
  }
});

test('requires positive numeric minutes, integral counts and an explicit boolean', () => {
  for (const n of [0, -1, 0.001, '1', Infinity, NaN, true, Number.MAX_SAFE_INTEGER + 1]) {
    for (const key of ['beforeMinutes', 'afterMinutes', 'quoteCount']) {
      assert.throws(() => render({ ...sample, [key]: n }));
    }
  }
  assert.throws(() => render({ ...sample, quoteCount: 1.5 }));
  for (const includesReview of [0, 'false', '<img>']) {
    assert.throws(() => render({ ...sample, includesReview }));
  }
});
