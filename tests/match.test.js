import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MATCH, PITCH } from '../game/src/config.js';
import { chargeFromHold, clockText, createMatch, executePass, executeShot, minuteOf, possessionPercents, stepMatch } from '../game/src/match.js';

function fresh(seed = 5) {
  return createMatch({ seed, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
}

function runToEnd(state, cap = 30000) {
  let ticks = 0;
  while (state.phase !== 'fulltime' && ticks < cap) {
    stepMatch(state, null);
    ticks += 1;
  }
  return ticks;
}

test('kickoff places 22 players in formation with the ball centred', () => {
  const state = fresh();
  assert.equal(state.teams[0].players.length, 11);
  assert.equal(state.teams[1].players.length, 11);
  assert.equal(state.ball.x, PITCH.centreX);
  assert.equal(state.ball.y, PITCH.centreY);
  assert.equal(state.score[0] + state.score[1], 0);
  for (const team of state.teams) {
    for (const player of team.players) {
      assert.ok(player.x >= PITCH.x && player.x <= PITCH.x + PITCH.w);
      assert.ok(player.y >= PITCH.y && player.y <= PITCH.y + PITCH.h);
    }
  }
});

test('clock maps sim seconds to match minutes, 90s is 90 minutes', () => {
  const state = fresh();
  state.time = 0;
  assert.equal(minuteOf(state), 0);
  state.time = 44.9;
  assert.equal(minuteOf(state), 44);
  state.time = 45;
  assert.equal(minuteOf(state), 45);
  state.time = 89.9;
  assert.equal(minuteOf(state), 89);
  assert.ok(clockText(state).includes('90s = 90'));
});

test('a goal increments the score exactly once and resets to kickoff', () => {
  const state = fresh();
  const shooter = state.teams[0].players[10];
  shooter.x = 1000; shooter.y = 360;
  state.ball.owner = shooter;
  state.ball.x = shooter.x; state.ball.y = shooter.y;
  state.shape[0].value = 5;
  executeShot(state, shooter, 1.0, PITCH.goalLineR, 330);
  let goalTicks = 0;
  for (let i = 0; i < 400 && state.phase !== 'goal'; i += 1) {
    stepMatch(state, null);
    if (state.phase === 'goal') goalTicks += 1;
  }
  assert.equal(state.phase, 'goal', 'shot reached the net');
  assert.equal(state.score[0], 1);
  assert.equal(state.scorers.length, 1);
  assert.equal(state.scorers[0].team, 0);
  for (let i = 0; i < 400 && state.phase === 'goal'; i += 1) stepMatch(state, null);
  assert.equal(state.score[0], 1, 'ball resting in the net never scores twice');
  assert.equal(state.ball.x, PITCH.centreX, 'kickoff reset centres the ball');
});

test('an arc goal records beatenBy and apex once and logs one shot entry', () => {
  const state = fresh();
  const shooter = state.teams[0].players[10];
  shooter.x = 1000; shooter.y = 360;
  state.ball.owner = shooter;
  state.ball.x = shooter.x; state.ball.y = shooter.y;
  state.shape[0].value = 5;
  executeShot(state, shooter, 1.0, PITCH.goalLineR, 330);
  assert.equal(state.ball.shot.apexPx, 50, 'full charge stores the capped apex');
  for (let i = 0; i < 400 && state.phase !== 'goal'; i += 1) stepMatch(state, null);
  assert.equal(state.phase, 'goal');
  assert.equal(state.lastGoal.apexPx, 50);
  assert.ok(['height', 'reach', 'reaction'].includes(state.lastGoal.beatenBy), `beatenBy ${state.lastGoal.beatenBy}`);
  assert.equal(state.lastGoal.beaten, true);
  assert.equal(state.scorerPlate.beatenBy, state.lastGoal.beatenBy);
  assert.equal(state.stats[0].shotLog.length, 1);
  assert.deepEqual(state.stats[0].shotLog[0], { x: state.lastGoal.fromX, y: state.lastGoal.fromY, onTarget: true, goal: true });
  for (let i = 0; i < 400 && state.phase === 'goal'; i += 1) stepMatch(state, null);
  assert.equal(state.stats[0].shotLog.length, 1, 'the net never logs the goal twice');
});

test('goal on the final tick counts, then full time follows', () => {
  const state = fresh();
  state.halftimeDone = true;
  state.time = MATCH.matchSeconds - 0.05;
  state.keeperReactTick[1] = state.tick + 90;
  state.ball.owner = null;
  state.ball.x = PITCH.goalLineR - 12;
  state.ball.y = 360;
  state.ball.vx = 600; state.ball.vy = 0;
  state.ball.shot = { team: 0, shooter: state.teams[0].players[10], rising: false, tick: state.tick, onTargetCounted: false, afterCrossTicks: null };
  state.ball.lastTouchTeam = 0;
  for (let i = 0; i < 300 && state.phase !== 'fulltime'; i += 1) stepMatch(state, null);
  assert.equal(state.phase, 'fulltime');
  assert.equal(state.score[0], 1, 'the late goal stands');
});

test('match ends at 90 seconds and possession sums to 100', () => {
  const state = fresh(11);
  runToEnd(state);
  assert.equal(state.phase, 'fulltime');
  const [a, b] = possessionPercents(state);
  assert.equal(a + b, 100);
  assert.ok(a >= 0 && b >= 0);
  for (const team of [0, 1]) {
    const stats = state.stats[team];
    assert.ok(stats.shots >= stats.onTarget, 'shots cover on-target');
    assert.ok(stats.onTarget >= state.score[team], 'on-target covers goals');
  }
});

test('AI versus AI completes with a valid result for seeds 1 to 50', () => {
  for (let seed = 1; seed <= 50; seed += 1) {
    const state = fresh(seed);
    runToEnd(state);
    assert.equal(state.phase, 'fulltime', `seed ${seed} finished`);
    assert.ok(state.score[0] >= 0 && state.score[1] >= 0);
    assert.equal(state.scorers.length, state.score[0] + state.score[1]);
    for (const team of state.teams) {
      for (const player of team.players) {
        assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y), `seed ${seed} finite positions`);
        assert.ok(player.stamina >= 0 && player.stamina <= 100);
      }
    }
  }
});

test('throw-in, corner and goal-kick restarts place the ball correctly', () => {
  const thrown = fresh();
  thrown.ball.owner = null;
  thrown.ball.x = 700; thrown.ball.y = PITCH.y + 2;
  thrown.ball.vx = 0; thrown.ball.vy = -500;
  thrown.ball.lastTouchTeam = 0;
  for (let i = 0; i < 200 && thrown.phase !== 'restart'; i += 1) stepMatch(thrown, null);
  assert.equal(thrown.phase, 'restart');
  assert.equal(thrown.restart.kind, 'throw-in');
  assert.equal(thrown.restart.team, 1, 'throw goes to the team that did not touch last');

  const cornered = fresh();
  cornered.ball.owner = null;
  cornered.ball.x = PITCH.goalLineR - 2; cornered.ball.y = PITCH.mouthY0 - 40;
  cornered.ball.vx = 600; cornered.ball.vy = 0;
  cornered.ball.lastTouchTeam = 1;
  for (let i = 0; i < 200 && cornered.phase !== 'restart'; i += 1) stepMatch(cornered, null);
  assert.equal(cornered.restart.kind, 'corner');
  assert.equal(cornered.restart.team, 0);

  const goalKick = fresh();
  goalKick.ball.owner = null;
  goalKick.ball.x = PITCH.goalLineR - 2; goalKick.ball.y = PITCH.mouthY0 - 40;
  goalKick.ball.vx = 600; goalKick.ball.vy = 0;
  goalKick.ball.lastTouchTeam = 0;
  for (let i = 0; i < 200 && goalKick.phase !== 'restart'; i += 1) stepMatch(goalKick, null);
  assert.equal(goalKick.restart.kind, 'goal-kick');
  assert.equal(goalKick.restart.team, 1);
});

test('through pass beyond the last defender is never whistled', () => {
  const state = fresh();
  const passer = state.teams[0].players[8];
  const runner = state.teams[0].players[10];
  passer.x = 700; passer.y = 360;
  runner.x = 1120; runner.y = 340;
  for (const defender of state.teams[1].players) defender.x = Math.min(defender.x, 900);
  state.ball.owner = passer;
  state.ball.x = passer.x; state.ball.y = passer.y;
  executePass(state, passer, runner, { through: true });
  let received = false;
  for (let i = 0; i < 240; i += 1) {
    stepMatch(state, null);
    if (state.ball.owner === runner) received = true;
  }
  assert.ok(received, 'runner collects the through pass');
  assert.ok(!state.eventLog.some((line) => line.includes('offside')), 'no offside whistle exists');
});

test('ball events resolve before fouls: a goal same tick stands', () => {
  const state = fresh();
  state.halftimeDone = true;
  const carrier = state.teams[0].players[10];
  const presser = state.teams[1].players[5];
  carrier.x = 1210; carrier.y = 360; carrier.facing = 0;
  carrier.decideTick = state.tick + 100;
  presser.x = carrier.x - 12; presser.y = 360;
  presser.sprinting = true;
  state.ball.owner = carrier;
  state.ball.x = carrier.x + 13;
  state.ball.y = 360;
  state.ball.lastTouchTeam = 0;
  state.ball.lastTouchPlayer = carrier;
  const foulsBefore = state.stats[1].fouls;
  for (let i = 0; i < 10 && state.phase === 'play'; i += 1) stepMatch(state, null);
  assert.equal(state.score[0], 1, 'dribbled goal stands');
  assert.equal(state.stats[1].fouls, foulsBefore, 'no foul is given against the scoring tick');
});

test('shot charge caps after a long hold and pass builds the streak', () => {
  assert.equal(chargeFromHold(0), 0);
  assert.equal(chargeFromHold(10), 1);
  assert.ok(chargeFromHold(0.35) > 0.4 && chargeFromHold(0.35) < 0.6);

  const state = fresh();
  const passer = state.teams[0].players[6];
  const receiver = state.teams[0].players[7];
  passer.x = 500; passer.y = 300;
  receiver.x = 560; receiver.y = 320;
  state.ball.owner = passer;
  state.ball.x = passer.x; state.ball.y = passer.y;
  executePass(state, passer, receiver, {});
  for (let i = 0; i < 180 && state.ball.owner !== receiver; i += 1) stepMatch(state, null);
  assert.equal(state.ball.owner, receiver, 'pass reaches the receiver');
  assert.equal(state.stats[0].passesDone, 1);
});

test('cup draw at 90 goes to golden goal, cap shares the cup', () => {
  const state = createMatch({ seed: 3, homeIndex: 0, awayIndex: 2, pitchIndex: 0, difficultyIndex: 1, cup: true });
  state.halftimeDone = true;
  state.time = MATCH.matchSeconds - 0.02;
  state.score[0] = 1; state.score[1] = 1;
  state.scorers.push({ name: 'A', team: 0, minute: 10 }, { name: 'B', team: 1, minute: 20 });
  for (let i = 0; i < 120 && !state.golden.active; i += 1) stepMatch(state, null);
  assert.ok(state.golden.active, 'golden goal starts');
  assert.ok(clockText(state).includes('next goal wins'));
  state.keeperReactTick[1] = state.tick + 90;
  state.ball.owner = null;
  state.ball.x = PITCH.goalLineR - 8; state.ball.y = 360; state.ball.vx = 700; state.ball.vy = 0;
  state.ball.shot = { team: 0, shooter: state.teams[0].players[10], rising: false, tick: state.tick, onTargetCounted: false, afterCrossTicks: null };
  state.ball.lastTouchTeam = 0;
  for (let i = 0; i < 400 && state.phase !== 'fulltime'; i += 1) stepMatch(state, null);
  assert.equal(state.winner, 0, 'golden goal decides the cup');

  const capped = createMatch({ seed: 3, homeIndex: 0, awayIndex: 2, pitchIndex: 0, difficultyIndex: 1, cup: true });
  capped.halftimeDone = true;
  capped.time = MATCH.matchSeconds - 0.02;
  capped.score[0] = 0; capped.score[1] = 0;
  for (let i = 0; i < 120 && !capped.golden.active; i += 1) stepMatch(capped, null);
  capped.golden.capTick = capped.tick + 30;
  capped.ball.owner = capped.teams[0].players[0];
  capped.ball.x = 120; capped.ball.y = 360; capped.ball.vx = 0; capped.ball.vy = 0;
  for (let i = 0; i < 200 && capped.phase !== 'fulltime'; i += 1) stepMatch(capped, null);
  assert.equal(capped.winner, 'shared', 'cap expiry shares the cup');
});
