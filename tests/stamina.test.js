import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STAMINA } from '../game/src/config.js';
import { applyPressCost, canPress, paceFactor, shotSigmaFactor, stepStamina, teamStamina } from '../game/src/stamina.js';

function player(stamina = 100) {
  return { stamina };
}

test('sprint drains at the config rate, jog and walk restore', () => {
  const sprinter = player();
  stepStamina(sprinter, { mode: 'sprint', teamHasBall: false, team: 0 }, 1);
  assert.equal(sprinter.stamina, 100 - STAMINA.sprintDrain);

  const jogger = player(50);
  stepStamina(jogger, { mode: 'jog', teamHasBall: false, team: 0 }, 1);
  assert.equal(jogger.stamina, 50 + STAMINA.jogRegen);

  const walker = player(50);
  stepStamina(walker, { mode: 'walk', teamHasBall: false, team: 0 }, 1);
  assert.equal(walker.stamina, 50 + STAMINA.walkRegen);
});

test('possession restores faster and solo dribbling drains extra', () => {
  const withBall = player(50);
  stepStamina(withBall, { mode: 'jog', teamHasBall: true, team: 0 }, 1);
  assert.equal(withBall.stamina, 50 + STAMINA.jogRegen + STAMINA.possessionBonus);

  const solo = player(50);
  stepStamina(solo, { mode: 'jog', teamHasBall: true, soloDribble: true, team: 0 }, 1);
  assert.equal(solo.stamina, 50 + STAMINA.jogRegen + STAMINA.possessionBonus - STAMINA.soloDribbleDrain);
});

test('both teams use identical stamina rates', () => {
  const home = player(70);
  const away = player(70);
  stepStamina(home, { mode: 'sprint', teamHasBall: true, team: 0 }, 2);
  stepStamina(away, { mode: 'sprint', teamHasBall: true, team: 1 }, 2);
  assert.equal(home.stamina, away.stamina);
});

test('stamina clamps at 0 and 100 under extreme inputs', () => {
  const drained = player(3);
  stepStamina(drained, { mode: 'sprint', teamHasBall: false, team: 0 }, 60);
  assert.equal(drained.stamina, 0);
  const full = player(99);
  stepStamina(full, { mode: 'walk', teamHasBall: true, team: 0 }, 60);
  assert.equal(full.stamina, 100);
  const pressed = player(2);
  applyPressCost(pressed);
  assert.equal(pressed.stamina, 0);
});

test('press costs the config burst and needs the stamina floor', () => {
  const p = player(50);
  applyPressCost(p);
  assert.equal(p.stamina, 50 - STAMINA.pressCost);
  assert.equal(canPress(player(STAMINA.pressMinStamina)), true);
  assert.equal(canPress(player(STAMINA.pressMinStamina - 0.1)), false);
});

test('low stamina slows pace and skews shots, boundary at 25', () => {
  assert.equal(paceFactor(25), 1);
  assert.equal(paceFactor(24.9), STAMINA.lowPaceFactor);
  assert.equal(paceFactor(0), STAMINA.lowPaceFactor);
  assert.equal(shotSigmaFactor(25), 1);
  assert.equal(shotSigmaFactor(10), STAMINA.lowShotSigmaFactor);
});

test('mud surface scales drain, team average is the mean', () => {
  const muddy = player(100);
  stepStamina(muddy, { mode: 'sprint', teamHasBall: false, surfaceScale: 1.15, team: 0 }, 1);
  assert.ok(Math.abs(muddy.stamina - (100 - STAMINA.sprintDrain * 1.15)) < 1e-9);
  assert.equal(teamStamina([player(40), player(60), player(80)]), 60);
  assert.equal(teamStamina([]), 0);
});
