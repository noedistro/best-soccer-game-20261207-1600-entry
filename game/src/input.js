// Keyboard and pointer input: one pure state machine, bound to the canvas in the browser.
import { VIEW, clamp } from './config.js';
import { chargeFromHold } from './match.js';

export const ACTION = {
  PASS: 'pass', THROUGH: 'through', SHOOT: 'shoot', PRESS: 'press', SWITCH: 'switch',
  PAUSE: 'pause', MUTE: 'mute', RESTART: 'restart', CONFIRM: 'confirm', DIFFICULTY: 'difficulty',
};

const KEY_ACTIONS = {
  KeyJ: ACTION.PASS, KeyL: ACTION.SHOOT, Space: ACTION.PRESS, KeyQ: ACTION.SWITCH, Tab: ACTION.SWITCH,
  KeyP: ACTION.PAUSE, Escape: ACTION.PAUSE, KeyM: ACTION.MUTE, KeyR: ACTION.RESTART, Enter: ACTION.CONFIRM,
};

export function createInputState() {
  return {
    keys: new Set(), actions: [],
    pointer: { x: VIEW.width / 2, y: VIEW.height / 2, down: false, rightDown: false },
    shootHeldSince: null, shootCharge: null, clickPass: false, clickShoot: false,
    moveTarget: null, difficultyPick: null, tick: 0,
  };
}

export function applyKey(state, code, down) {
  if (down) {
    if (!state.keys.has(code)) {
      const action = KEY_ACTIONS[code];
      if (action) state.actions.push(action);
      if (code === 'Digit1') state.difficultyPick = 0;
      if (code === 'Digit2') state.difficultyPick = 1;
      if (code === 'Digit3') state.difficultyPick = 2;
      if (code === 'KeyL') state.shootHeldSince = state.tick;
      if (code === 'Space') state.actions.push(ACTION.CONFIRM);
    }
    state.keys.add(code);
  } else {
    state.keys.delete(code);
    if (code === 'KeyL' && state.shootHeldSince !== null) {
      state.shootCharge = chargeFromHold((state.tick - state.shootHeldSince) / 60);
      state.shootHeldSince = null;
    }
  }
}

export function applyPointer(state, kind, x, y) {
  state.pointer.x = x;
  state.pointer.y = y;
  if (kind === 'down-left') {
    state.pointer.down = true;
    state.clickPass = true;
    state.moveTarget = { x, y };
  }
  if (kind === 'up-left') state.pointer.down = false;
  if (kind === 'down-right') {
    state.pointer.rightDown = true;
    state.shootHeldSince = state.tick;
  }
  if (kind === 'up-right') {
    state.pointer.rightDown = false;
    if (state.shootHeldSince !== null) {
      state.shootCharge = chargeFromHold(Math.max((state.tick - state.shootHeldSince) / 60, 0.12));
      state.shootHeldSince = null;
    }
  }
  if (kind === 'move' && state.pointer.down) state.moveTarget = { x, y };
}

export function mapPointer(clientX, clientY, rect) {
  const width = rect.width || 1;
  const height = rect.height || 1;
  return {
    x: clamp(((clientX - rect.left) / width) * VIEW.width, 0, VIEW.width),
    y: clamp(((clientY - rect.top) / height) * VIEW.height, 0, VIEW.height),
  };
}

export function takeActions(state) {
  const actions = state.actions;
  state.actions = [];
  return actions;
}

// Screen pointer in world coordinates; only PLAY uses it, buttons stay on screen coords.
export function worldPointer(state, unproject) {
  return unproject(state.pointer.x, state.pointer.y);
}

export function pickTeammate(matchState, worldPoint, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const player of matchState.teams[0].players) {
    if (player.role === 'GK') continue;
    const distance = Math.hypot(player.x - worldPoint.x, player.y - worldPoint.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = player;
    }
  }
  return best;
}

export function intentFromInput(state, matchState, unproject = null) {
  state.tick += 1;
  let moveX = 0;
  let moveY = 0;
  if (state.keys.has('KeyA') || state.keys.has('ArrowLeft')) moveX -= 1;
  if (state.keys.has('KeyD') || state.keys.has('ArrowRight')) moveX += 1;
  if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) moveY -= 1;
  if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) moveY += 1;
  const sprint = state.keys.has('ShiftLeft') || state.keys.has('ShiftRight');
  const aim = unproject ? worldPointer(state, unproject) : state.pointer;
  const intent = { moveX, moveY, sprint, aimX: aim.x, aimY: aim.y };

  if (moveX === 0 && moveY === 0 && state.moveTarget && matchState) {
    const target = unproject ? unproject(state.moveTarget.x, state.moveTarget.y) : state.moveTarget;
    const controlled = matchState.teams[0].players[matchState.controlled];
    const dx = target.x - controlled.x;
    const dy = target.y - controlled.y;
    if (Math.hypot(dx, dy) > 12) {
      intent.moveX = dx / Math.hypot(dx, dy);
      intent.moveY = dy / Math.hypot(dx, dy);
    }
  }

  const actions = takeActions(state);
  if (actions.includes(ACTION.PASS)) intent.pass = sprint ? 'through' : true;
  if (state.clickPass) {
    intent.pass = true;
    state.clickPass = false;
  }
  if (state.shootCharge !== null) {
    intent.shootCharge = state.shootCharge;
    state.shootCharge = null;
  }
  if (actions.includes(ACTION.PRESS)) intent.press = true;
  if (actions.includes(ACTION.SWITCH) && matchState) {
    const ball = matchState.ball;
    let best = matchState.controlled;
    let bestDistance = Infinity;
    for (const player of matchState.teams[0].players) {
      if (player.role === 'GK' || player.index === matchState.controlled) continue;
      const distance = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = player.index;
      }
    }
    intent.switchTo = best;
  }
  return intent;
}

export function hitButton(x, y, buttons) {
  for (const button of buttons) {
    if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) return button.id;
  }
  return null;
}

export function bindInput(canvas, state, onAction) {
  const rect = () => canvas.getBoundingClientRect();
  const keyDown = (event) => {
    if (event.code === 'Tab' || event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    applyKey(state, event.code, true);
    const actions = [...state.actions];
    if (onAction) for (const action of actions) onAction(action);
  };
  const keyUp = (event) => applyKey(state, event.code, false);
  const pointerMove = (event) => {
    const point = mapPointer(event.clientX, event.clientY, rect());
    applyPointer(state, 'move', point.x, point.y);
  };
  const pointerDown = (event) => {
    canvas.focus?.();
    const point = mapPointer(event.clientX, event.clientY, rect());
    applyPointer(state, event.button === 2 ? 'down-right' : 'down-left', point.x, point.y);
    if (onAction) onAction('pointer-down', point);
  };
  const pointerUp = (event) => {
    const point = mapPointer(event.clientX, event.clientY, rect());
    applyPointer(state, event.button === 2 ? 'up-right' : 'up-left', point.x, point.y);
  };
  const contextMenu = (event) => event.preventDefault();
  const blur = () => {
    state.keys.clear();
    state.shootHeldSince = null;
    state.pointer.down = false;
    state.pointer.rightDown = false;
  };
  canvas.addEventListener('keydown', keyDown);
  canvas.addEventListener('keyup', keyUp);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('contextmenu', contextMenu);
  canvas.addEventListener('blur', blur);
  return { keyDown, keyUp, pointerMove, pointerDown, pointerUp, contextMenu, blur };
}
