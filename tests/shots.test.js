import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ballSpeed } from '../game/src/ball.js';
import { ONE_TOUCH_MAX_HOLD, PITCH } from '../game/src/config.js';
import { pressTrapFor } from '../game/src/ai.js';
import { chainMatchesTriangle, triangleFor } from '../game/src/moves.js';
import { zoneEruption } from '../game/src/crowd.js';
import { minuteOf } from '../game/src/match.js';
import { SCREEN } from '../game/src/render.js';
import { stageShot } from '../game/src/shots.js';

function shotSeeds() {
  const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
  const seeds = {};
  for (const shot of shots) {
    const name = shot.query.match(/shot=([a-z]+)/)[1];
    seeds[name] = Number.parseInt(shot.query.match(/seed=(\d+)/)[1], 10);
  }
  return seeds;
}

function statsHash(state) {
  return JSON.stringify({
    score: state.score,
    scorers: state.scorers,
    stats: state.stats.map((s) => [s.shots, s.onTarget, s.passesDone, s.movesCount, s.possessionTicks]),
  });
}

test('cover stages an honest mid-pass attack with banner and Shape', () => {
  const seeds = shotSeeds();
  const scene = stageShot('cover', seeds.cover);
  const state = scene.state;
  assert.equal(scene.screen, SCREEN.PLAY);
  assert.equal(state.phase, 'play');
  assert.equal(state.ball.owner, null, 'ball is travelling, not at feet');
  assert.ok(state.ball.passTarget, 'a receiver is ringed by the pass');
  assert.ok(ballSpeed(state.ball) > 200, `pass travels at ${ballSpeed(state.ball).toFixed(0)}`);
  assert.ok(state.banner && state.banner.untilTick > state.tick, 'move banner is live');
  assert.ok(state.shape[state.ball.passFrom.team].value >= 4, 'Shape is built to at least 4');
  const triangle = triangleFor(state, 0);
  assert.ok(triangle, 'Tideline Triangle geometry is active');
  assert.ok(triangle.area >= 9000, `wide triangle area ${triangle.area}`);
  assert.ok(triangle.spanX >= 190 || triangle.spanY >= 130, `wide span ${triangle.spanX}x${triangle.spanY}`);
  assert.ok(triangle.players.includes(state.ball.passFrom) && triangle.players.includes(state.ball.passTarget), 'the pass runs along a triangle side');
  const passDistance = Math.hypot(state.ball.passTarget.x - state.ball.passFrom.x, state.ball.passTarget.y - state.ball.passFrom.y);
  assert.ok(passDistance >= 160, `long-side pass of ${passDistance.toFixed(0)}px`);
  assert.ok(chainMatchesTriangle(state.tracker, triangle), 'the pass chain names the same three players');
  assert.ok(pressTrapFor(state, 1), 'the Quay Trap is live on the capture tick');
  assert.ok(state.ball.passMeta.holdSeconds <= ONE_TOUCH_MAX_HOLD, 'the pass is one-touch');
  let nearest = Infinity;
  for (const side of state.teams) {
    for (const player of side.players) nearest = Math.min(nearest, Math.hypot(player.x - state.ball.x, player.y - state.ball.y));
  }
  assert.ok(nearest >= 60, `ball in open space, nearest player ${nearest.toFixed(0)}px away`);
  assert.equal(state.scorers.length, state.score[0] + state.score[1], 'score comes from goal events only');
  const total = state.score[0] + state.score[1];
  assert.ok(total >= 2 && total <= 5, `cover scoreline ${state.score[0]}-${state.score[1]}`);
  const minute = minuteOf(state);
  assert.ok(minute >= 55 && minute <= 75, `cover minute ${minute}`);
});

test('goal stages the rising shot crossing the line with the scorer plate', () => {
  const seeds = shotSeeds();
  const scene = stageShot('goal', seeds.goal);
  const state = scene.state;
  assert.equal(state.phase, 'goal');
  assert.ok(state.lastGoal, 'a goal was scored by the simulation');
  assert.equal(state.lastGoal.rising, true, 'the shot rose over the keeper');
  assert.ok(['height', 'reach'].includes(state.lastGoal.beatenBy), `keeper beaten by ${state.lastGoal.beatenBy}`);
  assert.ok(state.ball.z >= 34, `ball crossed high at z ${state.ball.z}`);
  assert.ok(state.lastGoal.fromX >= 760, `arc launched from x ${state.lastGoal.fromX}`);
  assert.ok(state.lastGoal.apexPx >= 28, `arc apex ${state.lastGoal.apexPx}px reads at cell scale`);
  assert.equal(state.tick - state.lastGoal.tick, 2, 'capture lands two ticks after the crossing');
  assert.ok(state.ball.x >= PITCH.goalLineR || state.ball.x <= PITCH.goalLineL, 'ball is in the net');
  assert.ok(state.scorerPlate, 'scorer plate is live');
  assert.equal(state.scorerPlate.name, state.scorers[state.scorers.length - 1].name, 'plate names the real scorer');
  assert.equal(state.scorerPlate.beatenBy, state.lastGoal.beatenBy, 'plate phrase matches the computed cause');
  assert.ok(zoneEruption(state, 'lantern-end') >= 0.8, 'Lantern End erupts');
  assert.ok(zoneEruption(state, 'harbour-end') <= 0.2, 'Harbour End stays flat');
  assert.equal(state.scorers.length, state.score[0] + state.score[1]);
});

test('league stages a mid-season programme with earned table numbers', () => {
  const seeds = shotSeeds();
  const scene = stageShot('league', seeds.league);
  assert.equal(scene.screen, SCREEN.PROGRAMME);
  const played = scene.season.fixtures.filter((f) => f.played).length;
  assert.ok(played >= 12, `${played} fixtures played by the engine`);
  const tablePlayed = scene.report.tablePlayed;
  assert.equal(tablePlayed, played * 2, 'table sums to the played fixtures');
});

test('full-time stages an ended match with a consistent ledger', () => {
  const seeds = shotSeeds();
  const scene = stageShot('fulltime', seeds.fulltime);
  const state = scene.state;
  assert.equal(scene.screen, SCREEN.FULLTIME);
  assert.equal(state.phase, 'fulltime');
  for (const team of [0, 1]) {
    assert.ok(state.stats[team].shots >= state.stats[team].onTarget);
    assert.ok(state.stats[team].onTarget >= state.score[team]);
  }
  assert.equal(state.scorers.length, state.score[0] + state.score[1]);
  assert.ok(Math.abs(state.score[0] - state.score[1]) >= 1, 'a decisive scoreline');
  assert.ok(Object.keys(state.stats[0].moves).length >= 3, 'named moves were completed');
  for (const team of [0, 1]) {
    assert.equal(state.stats[team].shotLog.length, state.stats[team].shots, 'shot chart log matches the shots counter');
    assert.equal(state.stats[team].shotLog.filter((s) => s.goal).length, state.score[team], 'goal rings match the score');
  }
  assert.ok(state.stats[0].shotLog.length + state.stats[1].shotLog.length > 0, 'the shot chart is not empty');
});

test('re-running a chosen seed reproduces scoreline, scorers and stats', () => {
  const seeds = shotSeeds();
  for (const name of ['cover', 'goal', 'fulltime']) {
    const first = stageShot(name, seeds[name]);
    const second = stageShot(name, seeds[name]);
    assert.equal(statsHash(first.state), statsHash(second.state), name);
    assert.equal(first.state.tick, second.state.tick, name);
  }
});

test('unknown shot names fall back to the programme and never throw', () => {
  const scene = stageShot('xyz', 1);
  assert.equal(scene.screen, SCREEN.PROGRAMME);
  const empty = stageShot('', 1);
  assert.equal(empty.screen, SCREEN.PROGRAMME);
});
