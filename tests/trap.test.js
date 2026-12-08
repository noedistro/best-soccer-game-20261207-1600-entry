import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEEPER, PASS, PITCH, TRAP } from '../game/src/config.js';
import { keeperDiveState, keeperStep, pressTrapFor } from '../game/src/ai.js';
import { chainMatchesTriangle, createMoveTracker, detectMoves, triangleFor } from '../game/src/moves.js';
import { createMatch, executePass, stepMatch } from '../game/src/match.js';
import { coverScore } from '../game/src/shots.js';

function trapScene() {
  const state = createMatch({ seed: 6, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const carrier = state.teams[0].players[8];
  carrier.x = 900;
  carrier.y = PITCH.centreY + 160;
  carrier.stamina = 90;
  carrier.decideTick = 100000;
  state.ball.owner = carrier;
  state.ball.x = carrier.x;
  state.ball.y = carrier.y;
  state.ball.passFrom = null;
  state.ball.passTarget = null;
  const pressers = [state.teams[1].players[4], state.teams[1].players[5], state.teams[1].players[6]];
  pressers[0].x = carrier.x + 40;
  pressers[0].y = carrier.y - 30;
  pressers[1].x = carrier.x - 70;
  pressers[1].y = carrier.y + 20;
  pressers[2].x = carrier.x + 10;
  pressers[2].y = carrier.y - 120;
  for (const presser of pressers) presser.stamina = 80;
  for (const player of state.teams[1].players) {
    if (!pressers.includes(player) && player.role !== 'GK') {
      player.x = 200;
      player.y = 150;
      player.stamina = 80;
    }
  }
  for (const player of state.teams[0].players) {
    if (player !== carrier && player.role !== 'GK') {
      player.x = 500;
      player.y = 200;
    }
  }
  return { state, carrier, pressers };
}

test('trap constants are pinned', () => {
  assert.deepEqual(TRAP.roles, ['closer', 'locker', 'cover']);
  assert.equal(TRAP.minStamina, 40);
  assert.equal(TRAP.poolRadius, 340);
  assert.equal(TRAP.isolationDist, 170);
  assert.equal(TRAP.closerGap, 30);
  assert.equal(TRAP.lockerT, 0.45);
  assert.equal(TRAP.coverLane, 240);
});

test('a wide carrier draws a three-role trap with distinct players and lane targets', () => {
  const { state, carrier } = trapScene();
  const trap = pressTrapFor(state, 1);
  assert.ok(trap, 'trap active on a wide carrier');
  const roles = [trap.closer, trap.locker, trap.cover];
  assert.equal(new Set(roles).size, 3, 'no player holds two roles');
  assert.equal(trap.targets.closer.x, carrier.x + 30, 'closer stands 30px goal-side of the carrier');
  assert.equal(trap.targets.closer.y, carrier.y - 16, 'closer shades toward the middle');
  assert.ok(trap.targets.cover.y < carrier.y, 'cover guards the far switch lane');
  assert.ok(Math.abs(trap.targets.cover.y - (carrier.y - 240)) < 1e-9, 'cover lane is 240px toward the far touchline');
});

test('trap needs a wide or isolated carrier: 149 stays off, 150 switches on', () => {
  const { state, carrier } = trapScene();
  const mate = state.teams[0].players[5];
  mate.x = carrier.x - 100;
  mate.y = carrier.y;
  carrier.y = PITCH.centreY + 149;
  mate.y = carrier.y;
  assert.equal(pressTrapFor(state, 1), null, 'carrier at 149 with support nearby');
  carrier.y = PITCH.centreY + TRAP.wideBand;
  assert.ok(pressTrapFor(state, 1), 'carrier at the wide band edge');
});

test('an isolated central carrier also triggers the trap at 171, not at 170', () => {
  const { state, carrier } = trapScene();
  carrier.y = PITCH.centreY;
  const mate = state.teams[0].players[5];
  mate.x = carrier.x - 170;
  mate.y = carrier.y;
  assert.equal(pressTrapFor(state, 1), null, 'nearest mate exactly 170 away');
  mate.x = carrier.x - 171;
  assert.ok(pressTrapFor(state, 1), 'nearest mate 171 away');
});

test('trap dissolves below 40 average role stamina and holds at 40', () => {
  const { state } = trapScene();
  for (const player of state.teams[1].players) if (player.role !== 'GK') player.stamina = 39;
  assert.equal(pressTrapFor(state, 1), null);
  for (const player of state.teams[1].players) if (player.role !== 'GK') player.stamina = 40;
  assert.ok(pressTrapFor(state, 1));
});

test('trap needs three pressers inside the pool radius', () => {
  const { state, pressers } = trapScene();
  pressers[2].x = 100;
  pressers[2].y = 120;
  assert.equal(pressTrapFor(state, 1), null, 'only two pressers in the pool');
});

test('trap survives a pass flight into the zone and dissolves when the receiver leaves it', () => {
  const { state, carrier } = trapScene();
  const receiver = state.teams[0].players[9];
  receiver.x = 980;
  receiver.y = PITCH.centreY + 180;
  state.ball.owner = null;
  state.ball.passFrom = carrier;
  state.ball.passTarget = receiver;
  assert.ok(pressTrapFor(state, 1), 'trap holds while the ball travels wide');
  receiver.x = 640;
  receiver.y = PITCH.centreY;
  const mate = state.teams[0].players[5];
  mate.x = 620;
  mate.y = PITCH.centreY;
  assert.equal(pressTrapFor(state, 1), null, 'receiver central with support: no trap');
});

test('a press regain inside an active trap records a trap win; tired legs record none', () => {
  let trapWinSeen = false;
  let ironPressSeen = false;
  for (let seed = 1; seed <= 30 && !trapWinSeen; seed += 1) {
    const { state, carrier, pressers } = trapScene();
    state.rng = createMatch({ seed }).rng;
    carrier.x = 300;
    carrier.y = PITCH.centreY + 160;
    state.ball.x = carrier.x;
    state.ball.y = carrier.y;
    pressers[0].x = carrier.x + 26;
    pressers[0].y = carrier.y;
    pressers[1].x = carrier.x - 60;
    pressers[1].y = carrier.y + 20;
    pressers[2].x = carrier.x + 10;
    pressers[2].y = carrier.y - 110;
    assert.ok(pressTrapFor(state, 1), `seed ${seed} trap armed`);
    for (let tick = 0; tick < 400 && state.stats[1].trapWins === 0; tick += 1) stepMatch(state, null);
    if (state.stats[1].trapWins > 0) {
      trapWinSeen = true;
      assert.ok(state.eventLog.some((line) => line.includes('trap-win')), 'trap win logged');
      ironPressSeen = (state.stats[1].moves['iron-press'] ?? 0) > 0;
    }
  }
  assert.ok(trapWinSeen, 'a trap win happened within 30 seeds');
  assert.ok(ironPressSeen, 'a trap win in the opponent third also fires Iron Press');

  const { state, pressers } = trapScene();
  for (const player of state.teams[1].players) if (player.role !== 'GK') player.stamina = 30;
  pressers[0].x = state.ball.x + 26;
  pressers[0].y = state.ball.y;
  for (let tick = 0; tick < 400; tick += 1) stepMatch(state, null);
  assert.equal(state.stats[1].trapWins, 0, 'no trap, no trap win');
});

test('a trap win in the pressing team own half does not fire Iron Press', () => {
  let seen = false;
  for (let seed = 1; seed <= 30 && !seen; seed += 1) {
    const { state, pressers } = trapScene();
    state.rng = createMatch({ seed }).rng;
    pressers[0].x = state.ball.x + 26;
    pressers[0].y = state.ball.y;
    for (let tick = 0; tick < 400 && state.stats[1].trapWins === 0; tick += 1) stepMatch(state, null);
    if (state.stats[1].trapWins > 0) {
      seen = true;
      assert.equal(state.stats[1].moves['iron-press'] ?? 0, 0, 'own-half trap win is a stat, not Iron Press');
    }
  }
  assert.ok(seen, 'own-half trap win happened within 30 seeds');
});

function triangleScene() {
  const state = createMatch({ seed: 8, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const a = state.teams[0].players[4];
  const b = state.teams[0].players[5];
  const c = state.teams[0].players[6];
  a.x = 480; a.y = 300;
  b.x = 680; b.y = 300;
  c.x = 580; c.y = 430;
  for (const player of state.teams[0].players) {
    if (![a, b, c].includes(player) && player.role !== 'GK') {
      player.x = 150;
      player.y = 140;
    }
  }
  state.ball.owner = a;
  state.ball.x = a.x;
  state.ball.y = a.y;
  state.ball.passFrom = null;
  state.ball.passTarget = null;
  return { state, a, b, c };
}

test('triangleFor finds a valid wide passing triangle around the carrier', () => {
  const { state, a, b, c } = triangleScene();
  const triangle = triangleFor(state, 0);
  assert.ok(triangle, 'triangle active');
  assert.deepEqual(new Set(triangle.players), new Set([a, b, c]));
  assert.ok(triangle.area >= 9000);
  assert.ok(triangle.spanX >= 190 || triangle.spanY >= 130, 'the triangle stretches');
});

test('triangleFor rejects collinear, too-short, too-long and too-narrow triples', () => {
  const { state, a, b, c } = triangleScene();
  c.x = 580; c.y = 300;
  assert.equal(triangleFor(state, 0), null, 'collinear triple has no area');
  c.x = 580; c.y = 430;
  b.x = a.x + 89; b.y = a.y;
  assert.equal(triangleFor(state, 0), null, 'side of 89');
  b.x = a.x + 431; b.y = a.y;
  c.x = a.x + 215; c.y = a.y + 150;
  assert.equal(triangleFor(state, 0), null, 'side of 431');
  b.x = 660; b.y = 300;
  c.x = 570; c.y = 400;
  assert.equal(triangleFor(state, 0), null, 'spanX 180 with spanY 100 is too narrow');
});

test('triangleFor needs the ball context inside the triple', () => {
  const { state } = triangleScene();
  state.ball.owner = state.teams[0].players[9];
  state.teams[0].players[9].x = 150;
  state.teams[0].players[9].y = 140;
  assert.equal(triangleFor(state, 0), null, 'carrier far from the triple');
});

test('a chain-matched triangle pass travels at 1.18x capped at 760, other passes keep base speed', () => {
  const { state, a, b, c } = triangleScene();
  const tracker = createMoveTracker();
  const pass = (from, to, tick) => detectMoves(tracker, { type: 'pass', team: 0, from, to, tick, fromX: 0, fromY: 300, toX: 0, toY: 300, wide: false, intoBox: false, pressured: false, forward: false, holdSeconds: 0.4 });
  pass(b.index, c.index, 10);
  pass(c.index, a.index, 40);
  state.tracker = tracker;
  state.holderSinceTick = state.tick;
  assert.ok(executePass(state, a, b));
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  const base = Math.min(PASS.maxSpeed, Math.max(PASS.minSpeed, 360 + distance * 0.62));
  assert.equal(state.ball.passMeta.speed, Math.min(PASS.triangleSpeedCap, Math.max(PASS.minSpeed, base * PASS.triangleSpeedScale)));

  const plain = triangleScene();
  plain.state.teams[0].players[6].x = 150;
  plain.state.teams[0].players[6].y = 140;
  assert.ok(executePass(plain.state, plain.a, plain.b));
  assert.equal(plain.state.ball.passMeta.speed, base, 'no triangle, no bonus');
});

test('chain match needs the last three passes to involve exactly the triangle players', () => {
  const { state, a, b, c } = triangleScene();
  const triangle = triangleFor(state, 0);
  const tracker = createMoveTracker();
  const pass = (from, to, tick) => detectMoves(tracker, { type: 'pass', team: 0, from, to, tick, fromX: 0, fromY: 300, toX: 0, toY: 300, wide: false, intoBox: false, pressured: false, forward: false, holdSeconds: 0.4 });
  pass(a.index, b.index, 10);
  pass(b.index, c.index, 40);
  assert.ok(chainMatchesTriangle(tracker, triangle), 'two passes already name the three players');
  pass(c.index, state.teams[0].players[9].index, 70);
  assert.equal(chainMatchesTriangle(tracker, triangle), false, 'a fourth player breaks the chain match');
});

test('keeper dive state walks idle, reacting, diving, beaten', () => {
  const state = createMatch({ seed: 9, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  assert.equal(keeperDiveState(state, 1), 'idle');
  state.ball.shot = { team: 0 };
  state.keeperReactTick[1] = state.tick + 10;
  assert.equal(keeperDiveState(state, 1), 'reacting');
  state.tick += 10;
  assert.equal(keeperDiveState(state, 1), 'diving');
  state.phase = 'goal';
  state.ball.shot = null;
  state.lastGoal = { team: 0, beaten: true, beatenBy: 'height' };
  assert.equal(keeperDiveState(state, 1), 'beaten');
  assert.equal(keeperDiveState(state, 0), 'idle', 'the scoring keeper is not beaten');
});

test('a diving keeper never steps beyond maxSpeed times dt', () => {
  const state = createMatch({ seed: 9, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const keeper = state.teams[1].players[0];
  state.ball.shot = { team: 0 };
  state.ball.x = 900;
  state.ball.y = 330;
  state.ball.vx = 800;
  state.ball.vy = 0;
  state.keeperReactTick[1] = 0;
  for (let i = 0; i < 10000; i += 1) {
    state.tick += 1;
    const beforeX = keeper.x;
    const beforeY = keeper.y;
    keeperStep(state, keeper, 1 / 60);
    const step = Math.hypot(keeper.x - beforeX, keeper.y - beforeY);
    assert.ok(step <= KEEPER.maxSpeed / 60 + 1e-9, `step ${step} at tick ${i}`);
  }
});

test('probe funnel: wide ticks, trap ticks, conjunction and cover ticks occur across seeds 1..50', () => {
  let wideTicks = 0;
  let trapTicks = 0;
  let bothTicks = 0;
  let coverTicks = 0;
  for (let seed = 1; seed <= 50; seed += 1) {
    const state = createMatch({ seed, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
    while (state.phase !== 'fulltime') {
      stepMatch(state, null);
      const wide = Boolean(triangleFor(state, 0) || triangleFor(state, 1));
      const trap = Boolean(pressTrapFor(state, 0) || pressTrapFor(state, 1));
      if (wide) wideTicks += 1;
      if (trap) trapTicks += 1;
      if (wide && trap) bothTicks += 1;
      if (coverScore(state) >= 0) coverTicks += 1;
    }
  }
  assert.ok(wideTicks > 0, `wide-triangle ticks across 50 seeds: ${wideTicks}`);
  assert.ok(trapTicks > 0, `trap-active ticks across 50 seeds: ${trapTicks}`);
  assert.ok(bothTicks > 0, `wide+trap conjunction ticks across 50 seeds: ${bothTicks}`);
  assert.ok(coverTicks > 0, `cover conjunction ticks across 50 seeds: ${coverTicks}`);
});
