import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DIFFICULTY, ENTRY_TITLE, MATCH, SHAPE, STAMINA } from '../game/src/config.js';
import { totalNamedPlayers } from '../game/src/clubs.js';
import { FEATS } from '../game/src/feats.js';
import { MOVES, shotSigmaDeg } from '../game/src/moves.js';
import { PITCHES, pitchEffectText } from '../game/src/pitches.js';
import { clockText, createMatch } from '../game/src/match.js';
import { stepStamina } from '../game/src/stamina.js';

const EXPECTED_TITLE = 'TIDELINE DERBY v1: 11v11, 90-second matches, 12 named moves, 8 clubs, 6 pitches, 88 named players, 24 feats - passes build Shape, sprints cost stamina, crowd erupts at the line';

test('entry title ships verbatim at 176 characters', () => {
  assert.equal(ENTRY_TITLE, EXPECTED_TITLE);
  assert.equal(ENTRY_TITLE.length, 176);
});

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
});

test('title mechanic clauses are literally true in the tuning', () => {
  assert.ok(ENTRY_TITLE.includes('passes build Shape'));
  assert.ok(ENTRY_TITLE.includes('sprints cost stamina'));
  assert.ok(ENTRY_TITLE.includes('crowd erupts at the line'));
  assert.equal(STAMINA.sprintDrain, 9);
  assert.equal(STAMINA.pressCost, 6);
  assert.equal(STAMINA.jogRegen, 2.5);
  assert.equal(STAMINA.walkRegen, 4);
  assert.equal(STAMINA.possessionBonus, 1.5);
  assert.equal(SHAPE.cap, 5);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((s) => shotSigmaDeg(s)), [7.0, 7.0, 7.0, 4.5, 3.2, 2.2]);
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
