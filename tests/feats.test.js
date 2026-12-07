import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FEATS, createAggregates, featCount, featProgress, metricValue, unlockedFeats } from '../game/src/feats.js';

test('24 feats with unique ids and reachable thresholds', () => {
  assert.equal(FEATS.length, 24);
  assert.equal(new Set(FEATS.map((f) => f.id)).size, 24);
  for (const feat of FEATS) {
    assert.ok(feat.need >= 1, feat.id);
    assert.ok(feat.name.length > 3 && feat.desc.length > 8, feat.id);
  }
});

test('each feat unlocks exactly at its threshold and not before', () => {
  for (const feat of FEATS) {
    const agg = createAggregates();
    const setMetric = (value) => {
      if (feat.metric.startsWith('move:')) agg.moveCounts[feat.metric.slice(5)] = value;
      else if (feat.metric === 'distinctMoves') {
        agg.moveCounts = {};
        const ids = ['tide-switch', 'one-two', 'lantern-cross', 'gullwatch-counter', 'iron-press', 'brinepool-triangle', 'kettle-turn', 'fenwick-wall', 'pierhead-header', 'saltmarsh-slide', 'last-light-lob', 'full-tide-surge'];
        for (let i = 0; i < value; i += 1) agg.moveCounts[ids[i]] = 1;
      } else agg[feat.metric] = value;
    };
    setMetric(feat.need - 1);
    assert.ok(!unlockedFeats(agg).includes(feat.id), `${feat.id} locked below threshold`);
    setMetric(feat.need);
    assert.ok(unlockedFeats(agg).includes(feat.id), `${feat.id} unlocks at threshold`);
    assert.equal(featProgress(feat, agg), feat.need);
  }
});

test('counters increment only on their own metric', () => {
  const agg = createAggregates();
  agg.goals = 1;
  assert.deepEqual(unlockedFeats(agg), ['first-blood']);
  agg.moveCounts['fenwick-wall'] = 3;
  assert.ok(unlockedFeats(agg).includes('wall-builder'));
  assert.equal(featCount(agg), 2);
  assert.equal(metricValue(agg, 'distinctMoves'), 1);
  assert.equal(metricValue(null, 'goals'), 0);
});
