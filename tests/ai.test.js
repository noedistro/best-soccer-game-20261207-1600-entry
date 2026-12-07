import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIFFICULTY, KEEPER, PITCH } from '../game/src/config.js';
import { PRESS_TRIGGER, anchorFor, formationAnchors, keeperReactionDelay, keeperStep, keeperTarget, playerSpeed, pressersFor } from '../game/src/ai.js';
import { createMatch, stepMatch } from '../game/src/match.js';

test('formations field a keeper plus ten outfield anchors in bounds', () => {
  for (const formation of ['4-4-2', '4-3-3', '3-5-2', '5-3-2', '4-2-3-1']) {
    for (const team of [0, 1]) {
      const anchors = formationAnchors(formation, team);
      assert.equal(anchors.length, 11, formation);
      assert.equal(anchors[0].role, 'GK');
      for (const anchor of anchors) {
        assert.ok(anchor.x >= PITCH.x && anchor.x <= PITCH.x + PITCH.w);
        assert.ok(anchor.y >= PITCH.y && anchor.y <= PITCH.y + PITCH.h);
      }
    }
  }
});

test('anchors slide toward the ball side', () => {
  const state = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const midfielder = state.teams[0].players[6];
  state.ball.x = 1100; state.ball.y = 200;
  const attacking = anchorFor(state, midfielder);
  state.ball.x = 180; state.ball.y = 520;
  const defending = anchorFor(state, midfielder);
  assert.ok(attacking.x > defending.x, 'block slides with the ball');
  assert.ok(attacking.y < defending.y, 'block squeezes toward the ball flank');
});

test('nearest presser triggers inside the press radius, second only from League up', () => {
  const state = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const carrier = state.teams[0].players[9];
  carrier.x = 640; carrier.y = 360;
  state.ball.owner = carrier;
  const defenders = state.teams[1].players.filter((p) => p.role !== 'GK');
  defenders.forEach((player, i) => {
    player.x = 640 + 300 + i * 10;
    player.y = 140 + i * 30;
  });
  defenders[0].x = 640 + PRESS_TRIGGER - 5;
  defenders[0].y = 360;
  defenders[1].x = 640 + PRESS_TRIGGER + 40;
  defenders[1].y = 360;
  const league = pressersFor(state, 1);
  assert.equal(league[0], defenders[0]);
  assert.equal(league.length, 2, 'second presser joins on League');

  state.difficultyIndex = 0;
  state.difficulty = DIFFICULTY[0];
  const harbour = pressersFor(state, 1);
  assert.equal(harbour.length, 1, 'Harbour presses with one player');

  defenders[0].x = 640 + PRESS_TRIGGER * 3;
  assert.equal(pressersFor(state, 1).length, 0, 'nobody presses from far away');
});

test('keeper stays on the ball-goal line and reacts by the config formula', () => {
  const state = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  state.ball.x = 900; state.ball.y = 200; state.ball.shot = null;
  const target = keeperTarget(state, 1);
  assert.equal(target.x, PITCH.goalLineR - KEEPER.homeOffset);
  assert.ok(target.y > 200 && target.y < PITCH.centreY, 'keeper shades toward the ball side');

  assert.ok(keeperReactionDelay(800, DIFFICULTY[1]) < keeperReactionDelay(200, DIFFICULTY[1]), 'faster ball, less delay');
  assert.equal(keeperReactionDelay(9000, DIFFICULTY[1]), KEEPER.minDelay);
  assert.ok(keeperReactionDelay(400, DIFFICULTY[2]) < keeperReactionDelay(400, DIFFICULTY[0]), 'Floodlight keeper reacts quicker');
});

test('AI never teleports: play-phase steps stay inside speed caps', () => {
  const state = createMatch({ seed: 14, homeIndex: 0, awayIndex: 5, pitchIndex: 0, difficultyIndex: 1 });
  const previous = new Map();
  const snapshot = () => {
    for (const side of state.teams) {
      for (const player of side.players) previous.set(player, { x: player.x, y: player.y });
    }
  };
  snapshot();
  let checked = 0;
  for (let tick = 0; tick < 10000; tick += 1) {
    const phaseBefore = state.phase;
    stepMatch(state, null);
    const transition = phaseBefore !== 'play' || state.phase !== 'play' || state.tickEvents.some((e) => e.includes('kickoff') || e.includes('restart'));
    if (!transition) {
      for (const side of state.teams) {
        for (const player of side.players) {
          const before = previous.get(player);
          const moved = Math.hypot(player.x - before.x, player.y - before.y);
          const cap = (player.role === 'GK' ? KEEPER.maxSpeed : playerSpeed(player, true)) / 60 + 0.6;
          assert.ok(moved <= cap, `${player.name} moved ${moved.toFixed(2)} over cap ${cap.toFixed(2)} at tick ${tick}`);
          checked += 1;
        }
      }
    }
    snapshot();
    if (state.phase === 'fulltime') break;
  }
  assert.ok(checked > 50000, `checked ${checked} player-steps`);
});

test('keeper step is capped and never overshoots the target', () => {
  const state = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const keeper = state.teams[1].players[0];
  keeper.x = PITCH.goalLineR - KEEPER.homeOffset;
  keeper.y = PITCH.mouthY0;
  state.ball.x = 1000; state.ball.y = 500; state.ball.shot = null;
  const step = keeperStep(state, keeper, 1 / 60);
  assert.ok(step <= KEEPER.maxSpeed / 60 + 1e-9);
  assert.ok(keeper.y > PITCH.mouthY0, 'keeper moved toward the ball side');
});
