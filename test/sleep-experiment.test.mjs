import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanProfile } from '../src/accounts/accounts.mjs';
import { cleanSleepExperiment, experimentSummary } from '../public/sleep-experiment.js';
import { addDays } from '../public/progress.js';

test('a seven-night experiment round-trips with a profile and rejects future or out-of-window check-ins', () => {
  const startedOn = '2026-12-01', now = Date.parse('2026-12-04T08:00:00+08:00');
  const value = { startedOn, title: '手機放遠', detail: '睡前放到桌上。', checkins: { '2026-12-02': true, '2026-12-03': false } };
  assert.deepEqual(cleanProfile({sleepExperiment: value}, now).sleepExperiment, value);
  assert.equal(cleanProfile({}, now).sleepExperiment, null);
  for (const date of [startedOn, '2026-12-05', '2026-12-09']) {
    assert.throws(() => cleanSleepExperiment({ ...value, checkins: { [date]: true } }, '2026-12-04'));
  }
  const summary = experimentSummary(value, [], {}, '2026-12-04');
  assert.equal(summary.attempted, 1);
  assert.equal(summary.skipped, 1);
  assert.equal(summary.missing, 1);
  assert.equal(summary.comparison, null);
  assert.equal(experimentSummary(value, [], {}, '2026-12-08').comparison.changes.earlierBedtime, null);
  const records = Array.from({length: 14}, (_, i) => ({date: addDays(startedOn, i - 6), bedAt: i < 7 ? '00:30' : '00:10'}));
  assert.equal(experimentSummary(value, records, {}, '2026-12-08').comparison.changes.earlierBedtime, 20);
});
