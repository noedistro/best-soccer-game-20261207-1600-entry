import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHAPE, STAMINA } from '../game/src/config.js';
import { MOVES, addShape, createMoveTracker, createShape, curlFor, detectMoves, shotSigmaDeg, turnoverShape } from '../game/src/moves.js';
import { stepStamina } from '../game/src/stamina.js';

function pass(team, from, to, tick, extra = {}) {
  return { type: 'pass', team, from, to, tick, fromX: 500, fromY: 360, toX: 560, toY: 360, wide: false, intoBox: false, pressured: false, forward: false, holdSeconds: 0.5, ...extra };
}

test('there are exactly 12 named moves with unique ids', () => {
  assert.equal(MOVES.length, 12);
  assert.equal(new Set(MOVES.map((m) => m.id)).size, 12);
  for (const move of MOVES) assert.ok(move.name.length > 3 && move.desc.length > 10);
});

test('Harbour One-Two fires at 1.19s and not at 1.21s', () => {
  const fast = createMoveTracker();
  detectMoves(fast, pass(0, 4, 7, 100));
  const fired = detectMoves(fast, pass(0, 7, 4, 100 + 71));
  assert.ok(fired.includes('one-two'), `got ${fired}`);

  const slow = createMoveTracker();
  detectMoves(slow, pass(0, 4, 7, 100));
  const missed = detectMoves(slow, pass(0, 7, 4, 100 + 73));
  assert.ok(!missed.includes('one-two'));
});

test('Tide Switch flips flank within three passes', () => {
  const tracker = createMoveTracker();
  detectMoves(tracker, pass(0, 3, 5, 10, { fromY: 180, toY: 200 }));
  const fired = detectMoves(tracker, pass(0, 5, 8, 40, { fromY: 200, toY: 540 }));
  assert.ok(fired.includes('tide-switch'), `got ${fired}`);

  const slow = createMoveTracker();
  detectMoves(slow, pass(0, 3, 5, 10, { fromY: 180, toY: 200 }));
  detectMoves(slow, pass(0, 5, 6, 30, { fromY: 200, toY: 240 }));
  detectMoves(slow, pass(0, 6, 7, 50, { fromY: 240, toY: 280 }));
  const missed = detectMoves(slow, pass(0, 7, 8, 70, { fromY: 280, toY: 540 }));
  assert.ok(!missed.includes('tide-switch'), 'four passes is too slow for a switch');
});

test('Lantern Cross needs a wide final-third pass into the box', () => {
  const tracker = createMoveTracker();
  const fired = detectMoves(tracker, pass(0, 9, 10, 50, { wide: true, intoBox: true, fromX: 980, fromY: 140, toX: 1120, toY: 330 }));
  assert.ok(fired.includes('lantern-cross'));
  const plain = createMoveTracker();
  const missed = detectMoves(plain, pass(0, 9, 10, 50, { wide: false, intoBox: true }));
  assert.ok(!missed.includes('lantern-cross'));
});

test('Gullwatch Counter: regain then shot within six seconds', () => {
  const tracker = createMoveTracker();
  detectMoves(tracker, { type: 'regain', team: 0, tick: 200, x: 500, byPress: false, sprinting: false });
  const fired = detectMoves(tracker, { type: 'shot', team: 0, tick: 200 + 300, rising: false, z: 0, afterCrossTicks: null });
  assert.ok(fired.includes('gullwatch-counter'));
  const late = createMoveTracker();
  detectMoves(late, { type: 'regain', team: 0, tick: 200, x: 500, byPress: false, sprinting: false });
  const missed = detectMoves(late, { type: 'shot', team: 0, tick: 200 + 361, rising: false, z: 0, afterCrossTicks: null });
  assert.ok(!missed.includes('gullwatch-counter'));
});

test('Iron Press wins the ball in the opponent third by pressing', () => {
  const tracker = createMoveTracker();
  const fired = detectMoves(tracker, { type: 'regain', team: 0, tick: 10, x: 950, byPress: true, sprinting: false });
  assert.ok(fired.includes('iron-press'));
  const deep = createMoveTracker();
  const missed = detectMoves(deep, { type: 'regain', team: 0, tick: 10, x: 300, byPress: true, sprinting: false });
  assert.ok(!missed.includes('iron-press'));
  const away = createMoveTracker();
  const awayFired = detectMoves(away, { type: 'regain', team: 1, tick: 10, x: 330, byPress: true, sprinting: false });
  assert.ok(awayFired.includes('iron-press'), 'team 1 attacks the left goal');
});

test('Brinepool Triangle: three players, three quick passes', () => {
  const tracker = createMoveTracker();
  detectMoves(tracker, pass(0, 4, 6, 10, { holdSeconds: 0.4 }));
  detectMoves(tracker, pass(0, 6, 8, 30, { holdSeconds: 0.4 }));
  const fired = detectMoves(tracker, pass(0, 8, 4, 50, { holdSeconds: 0.4 }));
  assert.ok(fired.includes('brinepool-triangle'), `got ${fired}`);

  const dribbled = createMoveTracker();
  detectMoves(dribbled, pass(0, 4, 6, 10, { holdSeconds: 2.5 }));
  detectMoves(dribbled, pass(0, 6, 8, 30, { holdSeconds: 0.4 }));
  const missed = detectMoves(dribbled, pass(0, 8, 4, 50, { holdSeconds: 0.4 }));
  assert.ok(!missed.includes('brinepool-triangle'), 'a long dribble breaks the triangle');
});

test('Kettle Turn: pressured receive, turn, forward pass', () => {
  const tracker = createMoveTracker();
  const fired = detectMoves(tracker, pass(0, 7, 9, 80, { pressured: true, forward: true, holdSeconds: 0.9 }));
  assert.ok(fired.includes('kettle-turn'));
  const calm = createMoveTracker();
  const missed = detectMoves(calm, pass(0, 7, 9, 80, { pressured: false, forward: true, holdSeconds: 0.9 }));
  assert.ok(!missed.includes('kettle-turn'));
});

test('Fenwick Wall completes at five passes and grants Shape once', () => {
  const tracker = createMoveTracker();
  const shape = createShape();
  let last = [];
  for (let i = 0; i < 5; i += 1) {
    last = detectMoves(tracker, pass(0, i, i + 1, 10 + i * 20));
    for (const id of last) addShape(shape, 1);
  }
  assert.ok(last.includes('fenwick-wall'), `got ${last}`);
  assert.equal(shape.value, 1, 'five passes grant exactly one Shape');
});

test('Pierhead Header and Last-Light Lob read the goal context', () => {
  const header = createMoveTracker();
  const firedHeader = detectMoves(header, { type: 'goal', team: 0, tick: 500, rising: false, z: 16, afterCrossTicks: 18, kickoffTick: 0 });
  assert.ok(firedHeader.includes('pierhead-header'));
  const grounded = createMoveTracker();
  const missed = detectMoves(grounded, { type: 'goal', team: 0, tick: 500, rising: false, z: 2, afterCrossTicks: 18, kickoffTick: 0 });
  assert.ok(!missed.includes('pierhead-header'));

  const lob = createMoveTracker();
  const firedLob = detectMoves(lob, { type: 'goal', team: 0, tick: 900, rising: true, z: 34, beatenBy: 'height', afterCrossTicks: null, kickoffTick: 0 });
  assert.ok(firedLob.includes('last-light-lob'), 'rising over the dive fires');
  const reach = createMoveTracker();
  const firedReach = detectMoves(reach, { type: 'goal', team: 0, tick: 900, rising: true, z: 12, beatenBy: 'reach', afterCrossTicks: null, kickoffTick: 0 });
  assert.ok(firedReach.includes('last-light-lob'), 'rising beyond the glove fires');
  const reaction = createMoveTracker();
  const missedReaction = detectMoves(reaction, { type: 'goal', team: 0, tick: 900, rising: true, z: 12, beatenBy: 'reaction', afterCrossTicks: null, kickoffTick: 0 });
  assert.ok(!missedReaction.includes('last-light-lob'), 'keeper never moved: no lob credit');
  const unbeaten = createMoveTracker();
  const missedUnbeaten = detectMoves(unbeaten, { type: 'goal', team: 0, tick: 900, rising: true, z: 30, beatenBy: null, afterCrossTicks: null, kickoffTick: 0 });
  assert.ok(!missedUnbeaten.includes('last-light-lob'), 'rising without a beaten keeper does not fire');
  const flat = createMoveTracker();
  const missedLob = detectMoves(flat, { type: 'goal', team: 0, tick: 900, rising: false, z: 0, beatenBy: 'height', afterCrossTicks: null, kickoffTick: 0 });
  assert.ok(!missedLob.includes('last-light-lob'), 'a flat shot is never a lob');
});

test('Saltmarsh Slide needs a sprinting tackle won', () => {
  const tracker = createMoveTracker();
  const fired = detectMoves(tracker, { type: 'tackle', team: 0, tick: 5, sprinting: true, won: true });
  assert.ok(fired.includes('saltmarsh-slide'));
  const standing = createMoveTracker();
  const missed = detectMoves(standing, { type: 'tackle', team: 0, tick: 5, sprinting: false, won: true });
  assert.ok(!missed.includes('saltmarsh-slide'));
});

test('Full-Tide Surge scores within ten seconds of kickoff', () => {
  const tracker = createMoveTracker();
  detectMoves(tracker, { type: 'kickoff', tick: 1000 });
  const fired = detectMoves(tracker, { type: 'goal', team: 0, tick: 1500, rising: false, z: 0, afterCrossTicks: null, kickoffTick: 1000 });
  assert.ok(fired.includes('full-tide-surge'));
  const late = createMoveTracker();
  detectMoves(late, { type: 'kickoff', tick: 1000 });
  const missed = detectMoves(late, { type: 'goal', team: 0, tick: 1700, rising: false, z: 0, afterCrossTicks: null, kickoffTick: 1000 });
  assert.ok(!missed.includes('full-tide-surge'));
});

test('turnover breaks the chain, duplicates in one tick count once', () => {
  const tracker = createMoveTracker();
  detectMoves(tracker, pass(0, 4, 7, 100));
  detectMoves(tracker, { type: 'turnover', team: 0, tick: 110 });
  const afterBreak = detectMoves(tracker, pass(0, 7, 4, 130));
  assert.ok(!afterBreak.includes('one-two'), 'interception resets the one-two');

  const dup = createMoveTracker();
  const event = { type: 'tackle', team: 0, tick: 42, sprinting: true, won: true };
  assert.deepEqual(detectMoves(dup, event), ['saltmarsh-slide']);
  assert.deepEqual(detectMoves(dup, event), [], 'same move twice in one tick counts once');
});

test('Shape caps at five, halves on turnover, sigma strictly falls', () => {
  const shape = createShape();
  addShape(shape, 99);
  assert.equal(shape.value, SHAPE.cap);
  turnoverShape(shape);
  assert.equal(shape.value, 2);
  assert.equal(shotSigmaDeg(0), 7.0);
  assert.equal(shotSigmaDeg(2), 7.0);
  assert.equal(shotSigmaDeg(3), 4.5);
  assert.equal(shotSigmaDeg(4), 3.2);
  assert.equal(shotSigmaDeg(5), 2.2);
  assert.ok(shotSigmaDeg(3) > shotSigmaDeg(4) && shotSigmaDeg(4) > shotSigmaDeg(5));
});

test('curl is locked below Shape 3 and capped above it', () => {
  assert.equal(curlFor(2, 1), 0);
  assert.equal(curlFor(0, -1), 0);
  assert.ok(curlFor(3, 1) > 0);
  assert.equal(curlFor(5, 10), curlFor(5, 1), 'curl caps at full aim offset');
  assert.ok(curlFor(4, -1) < 0);
});

test('pass-shaped play keeps more stamina than solo chasing over 30s', () => {
  const shaping = { stamina: 100 };
  const chasing = { stamina: 100 };
  for (let s = 0; s < 30; s += 1) {
    stepStamina(shaping, { mode: 'jog', teamHasBall: true, team: 0 }, 1);
    stepStamina(chasing, { mode: 'sprint', teamHasBall: false, soloDribble: true, team: 0 }, 1);
  }
  assert.ok(shaping.stamina > chasing.stamina + 40, `shaping ${shaping.stamina} vs chasing ${chasing.stamina}`);
  assert.ok(STAMINA.sprintDrain === 9);
});
