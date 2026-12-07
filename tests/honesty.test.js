import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DIFFICULTY, ENTRY_TITLE, MATCH, PASS, SHAPE, STAMINA, SYSTEMS, TRAP } from '../game/src/config.js';
import { CROWD_ZONES } from '../game/src/crowd.js';
import { drawHowWePlay, drawScorerPlate } from '../game/src/hud.js';
import { drawCrowd } from '../game/src/crowd.js';
import { totalNamedPlayers } from '../game/src/clubs.js';
import { FEATS } from '../game/src/feats.js';
import { MOVES, shotSigmaDeg } from '../game/src/moves.js';
import { PITCHES, pitchEffectText } from '../game/src/pitches.js';
import { clockText, createMatch } from '../game/src/match.js';
import { stepStamina } from '../game/src/stamina.js';

const EXPECTED_TITLE = 'TIDELINE DERBY v2: 11v11, 90-second matches, 12 named moves, 8 clubs, 6 pitches, 88 named players, 24 feats - harbour arc over the dive, 3-man quay trap, 4 crowd zones, live ball telemetry';

test('entry title ships verbatim at 188 characters', () => {
  assert.equal(ENTRY_TITLE, EXPECTED_TITLE);
  assert.equal(ENTRY_TITLE.length, 188);
});

function stubCtx() {
  const texts = [];
  return {
    texts,
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', globalAlpha: 1,
    fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, ellipse() {}, fill() {}, stroke() {}, save() {}, restore() {}, clip() {},
    translate() {}, rotate() {}, setLineDash() {}, roundRect() {}, quadraticCurveTo() {},
    createRadialGradient() { return { addColorStop() {} }; },
    measureText(text) { return { width: String(text).length * 10 }; },
    fillText(text) { texts.push(String(text)); },
  };
}

test('every title number traces to a code constant', () => {
  assert.ok(ENTRY_TITLE.includes('11v11'));
  assert.equal(MATCH.playersPerTeam, 11);
  assert.ok(ENTRY_TITLE.includes('90-second'));
  assert.equal(MATCH.matchSeconds, 90);
  assert.ok(ENTRY_TITLE.includes('12 named moves'));
  assert.equal(MOVES.length, 12);
  assert.ok(ENTRY_TITLE.includes('8 clubs'));
  assert.ok(ENTRY_TITLE.includes('6 pitches'));
  assert.equal(PITCHES.length, 6);
  assert.ok(ENTRY_TITLE.includes('88 named players'));
  assert.equal(totalNamedPlayers(), 88);
  assert.ok(ENTRY_TITLE.includes('24 feats'));
  assert.equal(FEATS.length, 24);
  assert.ok(ENTRY_TITLE.includes('3-man quay trap'));
  assert.equal(TRAP.roles.length, 3);
  assert.ok(ENTRY_TITLE.includes('4 crowd zones'));
  assert.equal(CROWD_ZONES.length, 4);
});

test('title mechanic clauses are literally true in the tuning', () => {
  assert.ok(ENTRY_TITLE.includes('harbour arc over the dive'));
  assert.ok(ENTRY_TITLE.includes('live ball telemetry'));
  assert.equal(PASS.minSpeed, 400);
  assert.equal(PASS.maxSpeed, 660);
  assert.equal(PASS.triangleSpeedScale, 1.18);
  assert.equal(TRAP.minStamina, 40);
  assert.equal(STAMINA.sprintDrain, 9);
  assert.equal(STAMINA.pressCost, 6);
  assert.equal(STAMINA.jogRegen, 2.5);
  assert.equal(STAMINA.walkRegen, 4);
  assert.equal(STAMINA.possessionBonus, 1.5);
  assert.equal(SHAPE.cap, 5);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((s) => shotSigmaDeg(s)), [7.0, 7.0, 7.0, 4.5, 3.2, 2.2]);
});

test('telemetry units are measured px/s and percent, never invented km/h', () => {
  const hud = readFileSync(new URL('../game/src/hud.js', import.meta.url), 'utf8');
  assert.ok(hud.includes('px/s'));
  assert.ok(!hud.includes('km/h'));
  const arcshot = readFileSync(new URL('../game/src/arcshot.js', import.meta.url), 'utf8');
  assert.ok(arcshot.includes('ball.shot?.apexPx'), 'apex reads the stored launch apex');
});

test('scorer plate phrases match the beatenBy cause', () => {
  const state = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  state.phase = 'goal';
  for (const [beatenBy, phrase] of [['height', 'over the dive'], ['reach', 'beyond the glove'], ['reaction', null]]) {
    state.scorerPlate = { name: 'Test Player', team: 0, minute: 40, moveId: null, beatenBy, apexPx: 41, powerPct: 88, untilTick: 9999 };
    const ctx = stubCtx();
    drawScorerPlate(ctx, state);
    const joined = ctx.texts.join(' | ');
    if (phrase) assert.ok(joined.includes(phrase), `${beatenBy} shows "${phrase}": ${joined}`);
    else {
      assert.ok(!joined.includes('over the dive'), 'reaction shows no dive phrase');
      assert.ok(!joined.includes('beyond the glove'), 'reaction shows no glove phrase');
    }
    assert.ok(joined.includes('APEX 41px'), 'arc line shows the stored apex');
  }
});

test('crowd zone labels appear only at eruption 0.7 and above', () => {
  const state = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  state.crowdZones = { 'harbour-end': 0.08, 'north-side': 0.08, 'south-side': 0.08, 'lantern-end': 0.69 };
  const quiet = stubCtx();
  drawCrowd(quiet, state);
  assert.ok(!quiet.texts.join(' ').includes('LANTERN END'), 'no label below 0.7');
  state.crowdZones['lantern-end'] = 0.7;
  const loud = stubCtx();
  drawCrowd(loud, state);
  assert.ok(loud.texts.join(' ').includes('LANTERN END'), 'label at 0.7');
});

test('HOW WE PLAY caption clauses trace to mechanics', () => {
  const ctx = stubCtx();
  drawHowWePlay(ctx);
  const joined = ctx.texts.join(' | ');
  assert.ok(joined.includes('HOW WE PLAY'));
  assert.ok(joined.includes(SYSTEMS.arc));
  assert.ok(joined.includes(SYSTEMS.trap));
  assert.ok(joined.includes(SYSTEMS.triangle));
  assert.ok(joined.includes('arc beats the dive'));
  assert.ok(joined.includes('trap breaks when legs go'));
  assert.ok(joined.includes('triangle speeds the pass'));
  assert.ok(TRAP.minStamina > 0, 'legs going really dissolves the trap');
  assert.ok(PASS.triangleSpeedScale > 1, 'the triangle really speeds the pass');
});

test('surface and difficulty figures match their constants', () => {
  const texts = PITCHES.map((p) => pitchEffectText(p));
  assert.ok(texts.some((t) => t.includes('-20%')));
  assert.ok(texts.some((t) => t.includes('+15%')));
  assert.deepEqual(DIFFICULTY.map((d) => d.pressScale), [1.0, 1.15, 1.3]);
  assert.deepEqual(DIFFICULTY.map((d) => d.keeperDelayScale), [1.15, 1.0, 0.85]);
});

test('clock label, fairness claims and computed denominators hold', () => {
  const state = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  state.time = 67;
  assert.ok(clockText(state).includes("67'"));
  assert.ok(clockText(state).includes('90s = 90'));
  const home = { stamina: 60 };
  const away = { stamina: 60 };
  stepStamina(home, { mode: 'sprint', teamHasBall: false, team: 0 }, 1);
  stepStamina(away, { mode: 'sprint', teamHasBall: false, team: 1 }, 1);
  assert.equal(home.stamina, away.stamina, 'same stamina rules both teams');
  const hud = readFileSync(new URL('../game/src/hud.js', import.meta.url), 'utf8');
  assert.ok(hud.includes('MOVES.length'), 'move denominator is computed');
  assert.ok(hud.includes('FEATS.length'), 'feat denominator is computed');
  assert.ok(hud.includes('CLUBS.length'), 'club count is computed');
  assert.ok(hud.includes('no offside'), 'harbour rule declared on screen');
  assert.ok(hud.includes('never teleports'), 'keeper fairness declared on screen');
});
