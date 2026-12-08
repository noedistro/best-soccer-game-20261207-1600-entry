import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PITCH } from '../game/src/config.js';
import { CROWD_ZONES, createCrowdZones, stepCrowdZones, zoneEruption } from '../game/src/crowd.js';
import { createMatch } from '../game/src/match.js';

function freshState() {
  return createMatch({ seed: 4, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
}

test('four crowd zones partition each strip without overlap', () => {
  assert.equal(CROWD_ZONES.length, 4);
  assert.deepEqual(CROWD_ZONES.map((z) => z.id), ['harbour-end', 'north-side', 'south-side', 'lantern-end']);
  for (const strip of ['top', 'bottom']) {
    const zones = CROWD_ZONES.filter((z) => z.strip === strip || z.strip === 'both').sort((a, b) => a.x0 - b.x0);
    assert.equal(zones[0].x0, PITCH.x);
    assert.equal(zones[zones.length - 1].x1, PITCH.x + PITCH.w);
    for (let i = 1; i < zones.length; i += 1) assert.equal(zones[i].x0, zones[i - 1].x1, `${strip} segment ${i} meets the previous`);
  }
});

test('a right-hand goal erupts the Lantern End and leaves the Harbour End flat', () => {
  const state = freshState();
  state.lastGoal = { team: 0, tick: 100 };
  state.tick = 100;
  stepCrowdZones(state);
  assert.ok(Math.abs(zoneEruption(state, 'lantern-end') - 1) < 1e-9);
  assert.ok(Math.abs(zoneEruption(state, 'harbour-end') - 0.05) < 1e-9);
  assert.ok(Math.abs(zoneEruption(state, 'north-side') - 0.55) < 1e-9);
  state.tick = 106;
  stepCrowdZones(state);
  assert.ok(zoneEruption(state, 'lantern-end') >= 0.8, `lantern at +6 ticks: ${zoneEruption(state, 'lantern-end')}`);
  assert.ok(zoneEruption(state, 'harbour-end') <= 0.2, `harbour at +6 ticks: ${zoneEruption(state, 'harbour-end')}`);
  state.tick = 102;
  stepCrowdZones(state);
  assert.ok(zoneEruption(state, 'lantern-end') >= 0.8, `lantern already erupted at the +2 capture tick: ${zoneEruption(state, 'lantern-end')}`);
  assert.ok(zoneEruption(state, 'harbour-end') <= 0.2, `harbour flat at +2 ticks: ${zoneEruption(state, 'harbour-end')}`);
});

test('a left-hand goal mirrors the eruption to the Harbour End', () => {
  const state = freshState();
  state.lastGoal = { team: 1, tick: 50 };
  state.tick = 56;
  stepCrowdZones(state);
  assert.ok(zoneEruption(state, 'harbour-end') >= 0.8);
  assert.ok(zoneEruption(state, 'lantern-end') <= 0.2);
});

test('a rising shot only anticipates: monotone in z and never half-erupted before the line', () => {
  const state = freshState();
  state.ball.shot = { team: 0 };
  state.ball.vz = 120;
  let previous = -1;
  for (const z of [0, 10, 25, 40, 50]) {
    state.ball.z = z;
    stepCrowdZones(state);
    const level = zoneEruption(state, 'lantern-end');
    assert.ok(level >= previous, `anticipation monotone at z ${z}`);
    assert.ok(level < 0.5, `anticipation below 0.5 at z ${z}: ${level}`);
    previous = level;
  }
  state.ball.shot = null;
  state.ball.z = 50;
  stepCrowdZones(state);
  assert.ok(zoneEruption(state, 'lantern-end') <= 0.08, 'no live shot, no anticipation');
});

test('a post stirs the nearest end to 0.3 and then decays', () => {
  const state = freshState();
  state.lastPostTick = 200;
  state.lastPostSide = 'right';
  state.tick = 200;
  stepCrowdZones(state);
  assert.equal(zoneEruption(state, 'lantern-end'), 0.3);
  state.tick = 210;
  stepCrowdZones(state);
  const later = zoneEruption(state, 'lantern-end');
  assert.ok(later < 0.3 && later > 0.08, `post pulse decays: ${later}`);
  assert.ok(zoneEruption(state, 'harbour-end') <= 0.08, 'far end stays seated');
});

test('a trap win pulses the side stands', () => {
  const state = freshState();
  state.lastTrapWin = { team: 1, tick: 300 };
  state.tick = 300;
  stepCrowdZones(state);
  assert.ok(zoneEruption(state, 'north-side') >= 0.3);
  assert.ok(zoneEruption(state, 'south-side') >= 0.3);
  assert.ok(zoneEruption(state, 'lantern-end') <= 0.08);
});

test('stepCrowdZones is deterministic and safe on extreme state', () => {
  const a = freshState();
  const b = freshState();
  for (const state of [a, b]) {
    state.tick = 0;
    state.lastGoal = null;
    state.lastPostTick = null;
    state.lastTrapWin = null;
    stepCrowdZones(state);
  }
  assert.deepEqual(a.crowdZones, b.crowdZones);
  for (const zone of CROWD_ZONES) {
    const level = zoneEruption(a, zone.id);
    assert.ok(level >= 0 && level <= 1, `${zone.id} inside [0,1]`);
  }
  const late = freshState();
  late.tick = 100000;
  late.lastGoal = { team: 0, tick: 99999 };
  stepCrowdZones(late);
  for (const zone of CROWD_ZONES) assert.ok(zoneEruption(late, zone.id) <= 1);
});

test('createCrowdZones starts every zone at the seated base', () => {
  const zones = createCrowdZones();
  for (const zone of CROWD_ZONES) assert.equal(zones[zone.id], 0.08);
});
