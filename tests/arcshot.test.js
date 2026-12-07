import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARC, BALL, KEEPER, SHOT } from '../game/src/config.js';
import { createBall, stepBall } from '../game/src/ball.js';
import { apexOf, beatenPhrase, keeperBeaten, launchArcShot } from '../game/src/arcshot.js';
import { createMatch, stepMatch } from '../game/src/match.js';

test('apexOf is vz squared over 2g and never negative or NaN', () => {
  assert.equal(apexOf(0), 0);
  assert.equal(apexOf(-120), 0);
  assert.equal(apexOf(300), 50);
  assert.equal(apexOf(150), 12.5);
  assert.ok(Number.isFinite(apexOf(1e6)));
});

test('ARC apexCap is derived from maxLift and gravity, not invented', () => {
  assert.equal(ARC.apexCap, (SHOT.maxLift * SHOT.maxLift) / (2 * BALL.gravity));
  assert.equal(ARC.apexCap, 50);
  assert.equal(ARC.arcTrailMax, 24);
});

test('launchArcShot vz rises with charge and caps at maxLift', () => {
  const ball = createBall();
  ball.vx = 600;
  const soft = launchArcShot(ball, 0.2, 4, 0);
  assert.equal(soft.vz, 60);
  assert.equal(ball.vz, 60);
  const hard = launchArcShot(ball, 0.9, 4, 0);
  assert.equal(hard.vz, 270);
  assert.ok(hard.vz > soft.vz, 'vz monotone in charge');
  const capped = launchArcShot(ball, 10, 4, 0);
  assert.equal(capped.vz, SHOT.maxLift);
  assert.equal(capped.apexPx, 50);
  const tap = launchArcShot(ball, 0, 4, 0);
  assert.equal(tap.vz, 0);
  assert.equal(tap.apexPx, 0);
});

test('stored apex equals apexOf at launch and does not shrink as vz falls', () => {
  const ball = createBall();
  ball.vx = 700;
  const arc = launchArcShot(ball, 0.8, 4, 0);
  assert.equal(arc.apexPx, apexOf(arc.vz));
  ball.shot = { apexPx: arc.apexPx };
  for (let i = 0; i < 20; i += 1) stepBall(ball, 1 / 60, null);
  assert.ok(ball.vz < arc.vz, 'vz fell in flight');
  assert.equal(ball.shot.apexPx, arc.apexPx, 'stored apex is the launch apex');
});

test('curl is zero below Shape 3 and capped above it', () => {
  const ball = createBall();
  assert.equal(launchArcShot(ball, 0.5, 2, 1).curlAccel, 0);
  assert.equal(launchArcShot(ball, 0.5, 5, 5).curlAccel, 160);
  assert.equal(launchArcShot(ball, 0.5, 5, -5).curlAccel, -160);
  assert.equal(ball.curlAccel, -160);
});

test('powerPct stays inside 0..100 at extreme speeds', () => {
  const ball = createBall();
  ball.vx = 0;
  assert.equal(launchArcShot(ball, 0.5, 4, 0).powerPct, 0);
  ball.vx = BALL.maxSpeed;
  assert.equal(launchArcShot(ball, 0.5, 4, 0).powerPct, 100);
  ball.vx = 5000;
  assert.equal(launchArcShot(ball, 0.5, 4, 0).powerPct, 100);
});

test('keeperBeaten negates the real save condition on both sides of each boundary', () => {
  const keeper = { x: 1190, y: 360 };
  const at = (dx, dy, z) => ({ x: keeper.x + dx, y: keeper.y + dy, z });
  assert.deepEqual(keeperBeaten(at(10, 0, 22), keeper, 100, 100), { beaten: false, beatenBy: null }, 'z 22 at reactTick can still save');
  assert.deepEqual(keeperBeaten(at(10, 0, 23), keeper, 100, 100), { beaten: true, beatenBy: 'height' }, 'z 23 beats by height');
  assert.deepEqual(keeperBeaten(at(0, 46, 10), keeper, 100, 100), { beaten: false, beatenBy: null }, 'dist 46 can still save');
  assert.deepEqual(keeperBeaten(at(0, 47, 10), keeper, 100, 100), { beaten: true, beatenBy: 'reach' }, 'dist 47 beats by reach');
  assert.deepEqual(keeperBeaten(at(35, 0, 10), keeper, 100, 100), { beaten: true, beatenBy: 'reach' }, '|dx| 35 beats by reach');
  assert.deepEqual(keeperBeaten(at(10, 0, 10), keeper, 99, 100), { beaten: true, beatenBy: 'reaction' }, 'one tick early beats by reaction');
  assert.deepEqual(keeperBeaten(at(10, 0, 30), keeper, 99, 100), { beaten: true, beatenBy: 'height' }, 'height outranks reaction');
});

test('beaten phrases match the beatenBy cause', () => {
  assert.equal(beatenPhrase('height'), 'over the dive');
  assert.equal(beatenPhrase('reach'), 'beyond the glove');
  assert.equal(beatenPhrase('reaction'), null);
  assert.equal(beatenPhrase(null), null);
});

test('AI versus AI produces at least one height or reach beaten goal in seeds 1..20', () => {
  let found = 0;
  for (let seed = 1; seed <= 20; seed += 1) {
    const state = createMatch({ seed, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
    while (state.phase !== 'fulltime') {
      const wasGoal = state.phase === 'goal';
      stepMatch(state, null);
      if (!wasGoal && state.phase === 'goal' && (state.lastGoal.beatenBy === 'height' || state.lastGoal.beatenBy === 'reach')) found += 1;
    }
  }
  assert.ok(found >= 1, `height/reach beaten goals across 20 seeds: ${found}`);
});

test('keeper constants used by keeperBeaten are the save constants', () => {
  assert.equal(KEEPER.diveReach, 46);
  assert.equal(KEEPER.highReachZ, 22);
});
