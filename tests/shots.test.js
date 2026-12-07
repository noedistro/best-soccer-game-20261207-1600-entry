import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ballSpeed } from '../game/src/ball.js';
import { PITCH } from '../game/src/config.js';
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
  assert.ok(state.shape[state.ball.passFrom.team].value >= 3, 'Shape is built');
  assert.equal(state.scorers.length, state.score[0] + state.score[1], 'score comes from goal events only');
  assert.ok(state.score[0] + state.score[1] >= 1, 'the match has a scoreline');
  const minute = minuteOf(state);
  assert.ok(minute >= 45 && minute <= 82, `cover minute ${minute}`);
});

test('goal stages the rising shot crossing the line with the scorer plate', () => {
  const seeds = shotSeeds();
  const scene = stageShot('goal', seeds.goal);
  const state = scene.state;
  assert.equal(state.phase, 'goal');
  assert.ok(state.lastGoal, 'a goal was scored by the simulation');
  assert.equal(state.lastGoal.rising, true, 'the shot rose over the keeper');
  assert.ok(state.ball.x >= PITCH.goalLineR || state.ball.x <= PITCH.goalLineL, 'ball is in the net');
  assert.ok(state.scorerPlate, 'scorer plate is live');
  assert.equal(state.scorerPlate.name, state.scorers[state.scorers.length - 1].name, 'plate names the real scorer');
  assert.ok(state.crowdEruption > 0.4, 'crowd is erupting');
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
