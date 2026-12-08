import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTION, applyKey, applyPointer, bindInput, createInputState, hitButton, intentFromInput, mapPointer, takeActions, worldPointer } from '../game/src/input.js';
import { createMatch } from '../game/src/match.js';
import { project, unproject } from '../game/src/render.js';
import { fulltimeButtons, programmeButtons } from '../game/src/hud.js';
import { createSeason } from '../game/src/league.js';

function fakeCanvas() {
  const handlers = {};
  return {
    handlers,
    addEventListener(name, fn) { handlers[name] = fn; },
    getBoundingClientRect() { return { left: 100, top: 50, width: 640, height: 360 }; },
    focus() {},
  };
}

test('WASD and arrows move, shift sprints', () => {
  const state = createInputState();
  applyKey(state, 'KeyD', true);
  let intent = intentFromInput(state, null);
  assert.equal(intent.moveX, 1);
  applyKey(state, 'KeyW', true);
  applyKey(state, 'ShiftLeft', true);
  intent = intentFromInput(state, null);
  assert.equal(intent.moveY, -1);
  assert.equal(intent.sprint, true);
  applyKey(state, 'KeyD', false);
  applyKey(state, 'ArrowLeft', true);
  intent = intentFromInput(state, null);
  assert.equal(intent.moveX, -1);
});

test('J passes, shift-J goes through, L charges and releases a shot', () => {
  const state = createInputState();
  applyKey(state, 'KeyJ', true);
  assert.equal(intentFromInput(state, null).pass, true);
  applyKey(state, 'KeyJ', false);
  applyKey(state, 'ShiftLeft', true);
  applyKey(state, 'KeyJ', true);
  assert.equal(intentFromInput(state, null).pass, 'through');

  const shooter = createInputState();
  applyKey(shooter, 'KeyL', true);
  for (let i = 0; i < 30; i += 1) intentFromInput(shooter, null);
  applyKey(shooter, 'KeyL', false);
  const shot = intentFromInput(shooter, null);
  assert.ok(shot.shootCharge > 0.6 && shot.shootCharge < 0.8, `charge ${shot.shootCharge}`);
});

test('space presses, Q and Tab switch to the nearest teammate', () => {
  const match = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  match.ball.x = 640; match.ball.y = 360;
  match.teams[0].players[4].x = 650; match.teams[0].players[4].y = 365;
  const state = createInputState();
  applyKey(state, 'Space', true);
  assert.equal(intentFromInput(state, match).press, true);
  applyKey(state, 'Space', false);
  applyKey(state, 'Tab', true);
  const switched = intentFromInput(state, match);
  assert.equal(switched.switchTo, 4);
});

test('pause, mute, restart, confirm and difficulty keys register actions', () => {
  const state = createInputState();
  applyKey(state, 'KeyP', true);
  applyKey(state, 'KeyM', true);
  applyKey(state, 'KeyR', true);
  applyKey(state, 'Enter', true);
  const actions = takeActions(state);
  assert.ok(actions.includes(ACTION.PAUSE));
  assert.ok(actions.includes(ACTION.MUTE));
  assert.ok(actions.includes(ACTION.RESTART));
  assert.ok(actions.includes(ACTION.CONFIRM));
  applyKey(state, 'Digit3', true);
  assert.equal(state.difficultyPick, 2);
  applyKey(state, 'KeyZ', true);
  assert.equal(takeActions(state).length, 0, 'unknown keys are ignored');
});

test('mouse aim, click pass, right-click shot and click-to-move', () => {
  const match = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const state = createInputState();
  applyPointer(state, 'move', 900, 300);
  let intent = intentFromInput(state, match);
  assert.equal(intent.aimX, 900);
  assert.equal(intent.aimY, 300);

  applyPointer(state, 'down-left', 800, 320);
  intent = intentFromInput(state, match);
  assert.equal(intent.pass, true, 'left click passes');

  const shooter = createInputState();
  applyPointer(shooter, 'down-right', 1216, 330);
  for (let i = 0; i < 12; i += 1) intentFromInput(shooter, match);
  applyPointer(shooter, 'up-right', 1216, 330);
  intent = intentFromInput(shooter, match);
  assert.ok(intent.shootCharge > 0, 'right click shoots');

  const mover = createInputState();
  const controlled = match.teams[0].players[match.controlled];
  applyPointer(mover, 'down-left', controlled.x + 200, controlled.y);
  intent = intentFromInput(mover, match);
  assert.ok(intent.moveX > 0.9, 'click-to-move runs toward the pointer');
});

test('projected pointer aim and click-to-move land on the world point under the cursor', () => {
  const match = createMatch({ seed: 1, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const state = createInputState();
  const screen = project(900, 300);
  applyPointer(state, 'move', screen.x, screen.y);
  const intent = intentFromInput(state, match, unproject);
  assert.ok(Math.abs(intent.aimX - 900) < 1e-6, `aim x ${intent.aimX}`);
  assert.ok(Math.abs(intent.aimY - 300) < 1e-6, `aim y ${intent.aimY}`);
  const world = worldPointer(state, unproject);
  assert.ok(Math.abs(world.x - 900) < 1e-6 && Math.abs(world.y - 300) < 1e-6, 'worldPointer agrees');

  const mover = createInputState();
  const controlled = match.teams[0].players[match.controlled];
  const goalScreen = project(controlled.x + 200, controlled.y);
  applyPointer(mover, 'down-left', goalScreen.x, goalScreen.y);
  const moveIntent = intentFromInput(mover, match, unproject);
  assert.ok(moveIntent.moveX > 0.9, 'click-to-move runs toward the world point, not the screen point');
});

test('pointer coordinates map correctly at two canvas sizes', () => {
  const small = mapPointer(420, 230, { left: 100, top: 50, width: 640, height: 360 });
  assert.equal(small.x, 640);
  assert.equal(small.y, 360);
  const large = mapPointer(640, 360, { left: 0, top: 0, width: 1280, height: 720 });
  assert.equal(large.x, 640);
  assert.equal(large.y, 360);
  const corner = mapPointer(0, 0, { left: 0, top: 0, width: 1280, height: 720 });
  assert.equal(corner.x, 0);
  assert.equal(corner.y, 0);
});

test('Tab and right-click are prevented, blur clears held keys', () => {
  const canvas = fakeCanvas();
  const state = createInputState();
  bindInput(canvas, state, () => {});
  let prevented = 0;
  const event = (code) => ({ code, preventDefault() { prevented += 1; } });
  canvas.handlers.keydown(event('Tab'));
  assert.equal(prevented, 1, 'Tab cannot leave the game');
  canvas.handlers.contextmenu({ preventDefault() { prevented += 1; } });
  assert.equal(prevented, 2, 'context menu cannot eat the shot');
  canvas.handlers.keydown(event('KeyD'));
  assert.ok(state.keys.has('KeyD'));
  canvas.handlers.blur();
  assert.equal(state.keys.size, 0, 'blur clears held keys');
});

test('every canvas button hit-tests and has a keyboard equivalent', () => {
  const programme = programmeButtons();
  const ids = programme.map((b) => b.id);
  assert.ok(ids.includes('play'));
  assert.ok(ids.includes('difficulty-0') && ids.includes('difficulty-1') && ids.includes('difficulty-2'));
  for (const button of programme) {
    assert.equal(hitButton(button.x + button.w / 2, button.y + button.h / 2, programme), button.id);
  }
  const season = createSeason({ seed: 1 });
  const fulltime = fulltimeButtons(season);
  assert.ok(fulltime.map((b) => b.id).includes('next'));
  assert.ok(fulltime.map((b) => b.id).includes('rematch'));
  for (const button of fulltime) {
    assert.equal(hitButton(button.x + 2, button.y + 2, fulltime), button.id);
  }
  assert.equal(hitButton(5, 5, programme), null);
  const state = createInputState();
  applyKey(state, 'Enter', true);
  assert.ok(takeActions(state).includes(ACTION.CONFIRM), 'Enter is the keyboard PLAY and NEXT');
  applyKey(state, 'KeyR', true);
  assert.ok(takeActions(state).includes(ACTION.RESTART), 'R is the keyboard rematch');
});
