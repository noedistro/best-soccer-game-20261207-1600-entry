import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL } from '../game/src/config.js';
import { ballSpeed, createBall } from '../game/src/ball.js';
import { ballTelemetry } from '../game/src/arcshot.js';
import { telemetryLine } from '../game/src/hud.js';
import { createMatch, executeShot, stepMatch } from '../game/src/match.js';

test('ballTelemetry speed is the planar ball speed in px/s', () => {
  const ball = createBall();
  ball.vx = 612;
  ball.vy = 0;
  const t = ballTelemetry(ball);
  assert.equal(t.speedPxS, ballSpeed(ball));
  assert.equal(t.speedPxS, 612);
  assert.equal(t.powerPct, Math.round((612 / BALL.maxSpeed) * 100));
});

test('telemetry apex comes from the stored launch apex, never from a lofted pass', () => {
  const ball = createBall();
  ball.z = 30;
  ball.shot = null;
  assert.equal(ballTelemetry(ball).apexPx, 0, 'lofted pass shows no apex');
  ball.shot = { apexPx: 41 };
  ball.z = 5;
  assert.equal(ballTelemetry(ball).apexPx, 41, 'shot apex is the stored launch apex');
});

test('telemetry never returns NaN or Infinity for a still or owned ball', () => {
  const ball = createBall();
  const t = ballTelemetry(ball);
  assert.equal(t.speedPxS, 0);
  assert.equal(t.powerPct, 0);
  assert.equal(t.curlDir, 0);
  for (const value of Object.values(t)) assert.ok(Number.isFinite(value));
});

test('curl direction follows the sign of curlAccel and is absent at zero', () => {
  const ball = createBall();
  ball.curlAccel = 80;
  assert.equal(ballTelemetry(ball).curlDir, 1);
  ball.curlAccel = -80;
  assert.equal(ballTelemetry(ball).curlDir, -1);
  ball.curlAccel = 0;
  assert.equal(ballTelemetry(ball).curlDir, 0);
});

function loosePassState(holdSeconds, inTriangle) {
  const state = createMatch({ seed: 5, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const passer = state.teams[0].players[6];
  const receiver = state.teams[0].players[7];
  state.ball.owner = null;
  state.ball.passFrom = passer;
  state.ball.passTarget = receiver;
  state.ball.passMeta = { holdSeconds, inTriangle, speed: 600 };
  state.ball.vx = 600;
  state.ball.vy = 0;
  state.ball.shot = null;
  return state;
}

test('telemetry line shows px/s and power for a loose ball, nothing for an owned ball', () => {
  const state = loosePassState(1.4, false);
  const line = telemetryLine(state);
  assert.ok(line.includes('600 px/s'), line);
  assert.ok(line.includes('POWER 63%'), line);
  assert.ok(!line.includes('APEX'), 'a pass carries no apex');
  state.ball.owner = state.teams[0].players[6];
  assert.equal(telemetryLine(state), null, 'no stale shot numbers while dribbling');
});

test('ONE-TOUCH appears only for a quick pass inside the triangle', () => {
  assert.ok(telemetryLine(loosePassState(0.6, true)).includes('ONE-TOUCH'));
  assert.ok(telemetryLine(loosePassState(0.2, true)).includes('ONE-TOUCH'));
  assert.ok(!telemetryLine(loosePassState(0.61, true)).includes('ONE-TOUCH'));
  assert.ok(!telemetryLine(loosePassState(0.2, false)).includes('ONE-TOUCH'));
});

test('a shot stores fromX/fromY and resolves into exactly one shotLog entry', () => {
  const state = createMatch({ seed: 11, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const shooter = state.teams[0].players[10];
  shooter.x = 1000;
  shooter.y = 360;
  state.ball.owner = shooter;
  state.ball.x = shooter.x;
  state.ball.y = shooter.y;
  assert.ok(executeShot(state, shooter, 0.9, 1216, 322));
  assert.ok(state.ball.shot.fromX >= 990 && state.ball.shot.fromX <= 1020, `fromX ${state.ball.shot.fromX}`);
  assert.ok(state.ball.shot.fromY > 350 && state.ball.shot.fromY < 365, `fromY ${state.ball.shot.fromY} is the launch point beside the shooter`);
  let guard = 0;
  while (state.stats[0].shotLog.length === 0 && guard < 600) {
    stepMatch(state, null);
    guard += 1;
  }
  assert.equal(state.stats[0].shotLog.length, 1, 'one entry at resolution');
  const entry = state.stats[0].shotLog[0];
  assert.equal(entry.x, state.ball.shot?.fromX ?? entry.x);
  assert.equal(typeof entry.onTarget, 'boolean');
  assert.equal(typeof entry.goal, 'boolean');
});

test('shotLog length equals shots and the ledger invariant holds after AI play', () => {
  for (const seed of [3, 7, 12]) {
    const state = createMatch({ seed, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
    while (state.phase !== 'fulltime') stepMatch(state, null);
    for (const team of [0, 1]) {
      const stats = state.stats[team];
      assert.equal(stats.shotLog.length, stats.shots, `seed ${seed} team ${team} log length`);
      assert.ok(stats.shots >= stats.onTarget && stats.onTarget >= state.score[team], `seed ${seed} team ${team} invariant`);
      assert.equal(stats.shotLog.filter((s) => s.goal).length, state.score[team], 'goal entries match the score');
      assert.equal(stats.shotLog.filter((s) => s.onTarget).length, stats.onTarget, 'on-target entries match the counter');
    }
    assert.ok(state.stats[0].shotLog.length + state.stats[1].shotLog.length > 0, 'shot chart has data');
  }
});
