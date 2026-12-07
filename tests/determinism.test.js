import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { clampFrameSeconds, MATCH } from '../game/src/config.js';
import { createInputState, applyKey, intentFromInput } from '../game/src/input.js';
import { createMatch, stepMatch } from '../game/src/match.js';

function stateHash(state) {
  const payload = JSON.stringify({
    score: state.score,
    scorers: state.scorers,
    stats: state.stats.map((s) => ({ shots: s.shots, onTarget: s.onTarget, passesDone: s.passesDone, tackles: s.tackles, fouls: s.fouls, trapWins: s.trapWins, shotLog: s.shotLog, movesCount: s.movesCount, possessionTicks: s.possessionTicks })),
    crowdZones: state.crowdZones,
    events: state.eventLog,
    ball: [Math.round(state.ball.x * 1000), Math.round(state.ball.y * 1000)],
  });
  return createHash('sha256').update(payload).digest('hex');
}

function scriptedTape(tick) {
  const phase = tick % 240;
  if (phase < 60) return { moveX: 1, moveY: 0.2, sprint: false };
  if (phase === 60) return { moveX: 0, moveY: 0, pass: true, aimX: 900, aimY: 300 };
  if (phase < 150) return { moveX: 0.6, moveY: -0.4, sprint: true };
  if (phase === 150) return { moveX: 0, moveY: 0, shootCharge: 0.7, aimX: 1216, aimY: 330 };
  if (phase < 210) return { moveX: -0.5, moveY: 0.5, press: phase === 180 };
  return { moveX: 0, moveY: 0, switchTo: 8 };
}

test('same seed and input tape give identical event log and state hash', () => {
  const a = createMatch({ seed: 77, homeIndex: 0, awayIndex: 3, pitchIndex: 0, difficultyIndex: 1 });
  const b = createMatch({ seed: 77, homeIndex: 0, awayIndex: 3, pitchIndex: 0, difficultyIndex: 1 });
  for (let tick = 0; tick < 3600; tick += 1) {
    stepMatch(a, scriptedTape(tick));
    stepMatch(b, scriptedTape(tick));
  }
  assert.equal(stateHash(a), stateHash(b));
  assert.deepEqual(a.eventLog, b.eventLog);
});

test('different seed gives a different match', () => {
  const a = createMatch({ seed: 77, homeIndex: 0, awayIndex: 3, pitchIndex: 0, difficultyIndex: 1 });
  const b = createMatch({ seed: 78, homeIndex: 0, awayIndex: 3, pitchIndex: 0, difficultyIndex: 1 });
  for (let tick = 0; tick < 3600; tick += 1) {
    stepMatch(a, scriptedTape(tick));
    stepMatch(b, scriptedTape(tick));
  }
  assert.notEqual(stateHash(a), stateHash(b));
});

test('input tape replayed through the input module matches direct intents', () => {
  const direct = createMatch({ seed: 9, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const viaInput = createMatch({ seed: 9, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const input = createInputState();
  for (let tick = 0; tick < 1200; tick += 1) {
    stepMatch(direct, { moveX: 1, moveY: 0, sprint: tick > 600 });
    if (tick === 0) applyKey(input, 'KeyD', true);
    if (tick === 601) applyKey(input, 'ShiftLeft', true);
    stepMatch(viaInput, intentFromInput(input, viaInput));
  }
  assert.equal(stateHash(direct), stateHash(viaInput));
});

test('frame clamp drops a hidden-tab spike instead of spiralling', () => {
  assert.equal(clampFrameSeconds(5), MATCH.maxFrameSeconds);
  assert.equal(clampFrameSeconds(0.016), 0.016);
  assert.equal(clampFrameSeconds(-1), 0);
  assert.equal(clampFrameSeconds(Number.NaN), 0);
});

test('empty input for a full match still ends cleanly', () => {
  const state = createMatch({ seed: 21, homeIndex: 0, awayIndex: 4, pitchIndex: 0, difficultyIndex: 1 });
  let ticks = 0;
  while (state.phase !== 'fulltime' && ticks < 30000) {
    stepMatch(state, { moveX: 0, moveY: 0 });
    ticks += 1;
  }
  assert.equal(state.phase, 'fulltime');
  assert.ok(state.stats[0].passesDone + state.stats[1].passesDone > 0, 'AI teammates kept playing');
});
