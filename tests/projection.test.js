import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PITCH, PROJECTION, RENDER, VIEW } from '../game/src/config.js';
import { depthScale, project, unproject } from '../game/src/render.js';
import { hitButton, pickTeammate, worldPointer, createInputState } from '../game/src/input.js';
import { programmeButtons } from '../game/src/hud.js';
import { PRESS_TRIGGER } from '../game/src/ai.js';
import { createMatch, stepMatch } from '../game/src/match.js';

function withMode(enabled, fn) {
  const before = PROJECTION.enabled;
  PROJECTION.enabled = enabled;
  try {
    return fn();
  } finally {
    PROJECTION.enabled = before;
  }
}

test('projection constants pin the dual-mode layout', () => {
  assert.equal(PROJECTION.farY, 150);
  assert.equal(PROJECTION.nearY, 632);
  assert.equal(PROJECTION.farLeft, 150);
  assert.equal(PROJECTION.farRight, 1130);
  assert.equal(PROJECTION.nearLeft, 24);
  assert.equal(PROJECTION.nearRight, 1256);
  assert.equal(RENDER.playerW, 32);
  assert.equal(RENDER.playerH, 42);
  assert.equal(RENDER.ballR, 13);
  assert.equal(RENDER.ballZScale, 0.22);
  assert.equal(RENDER.ballRise, 0.9);
  assert.equal(RENDER.apexRingR, 16);
  assert.equal(RENDER.gloveR, 12);
});

test('perspective corners land on the pinned trapezoid', () => {
  withMode(true, () => {
    assert.deepEqual(project(PITCH.x, PITCH.y), { x: 150, y: 150 });
    assert.deepEqual(project(PITCH.x + PITCH.w, PITCH.y), { x: 1130, y: 150 });
    assert.deepEqual(project(PITCH.x, PITCH.y + PITCH.h), { x: 24, y: 632 });
    assert.deepEqual(project(PITCH.x + PITCH.w, PITCH.y + PITCH.h), { x: 1256, y: 632 });
  });
});

test('flat fallback keeps the same bands with a rectangle pitch', () => {
  withMode(false, () => {
    assert.deepEqual(project(PITCH.x, PITCH.y), { x: 40, y: 150 });
    assert.deepEqual(project(PITCH.x + PITCH.w, PITCH.y + PITCH.h), { x: 1240, y: 632 });
    assert.equal(depthScale(PITCH.y), PROJECTION.flatScale);
    assert.equal(depthScale(PITCH.y + PITCH.h), PROJECTION.flatScale);
  });
});

test('project is monotone and depth scale stays inside its clamps', () => {
  withMode(true, () => {
    assert.ok(project(640, 120).y < project(640, 400).y, 'deeper world y lands lower on screen');
    assert.ok(project(200, 360).x < project(900, 360).x, 'screen x follows world x');
    assert.ok(depthScale(120) < depthScale(600), 'near players draw larger');
    for (let y = PITCH.y; y <= PITCH.y + PITCH.h; y += 34) {
      const scale = depthScale(y);
      assert.ok(scale >= 0.85 && scale <= 1.6, `scale ${scale} at y ${y}`);
    }
    assert.equal(depthScale(PITCH.y), 0.85);
    assert.equal(depthScale(PITCH.y + PITCH.h), 1.6);
  });
});

test('both goal mouths stay in frame, tall enough, with edge margin in both modes', () => {
  for (const enabled of [true, false]) {
    withMode(enabled, () => {
      for (const lineX of [PITCH.goalLineL, PITCH.goalLineR]) {
        const top = project(lineX, PITCH.mouthY0);
        const bottom = project(lineX, PITCH.mouthY1);
        assert.ok(top.x >= 8 && top.x <= VIEW.width - 8, `mouth x margin ${top.x}`);
        assert.ok(bottom.y - top.y >= 70, `mouth height ${bottom.y - top.y} in mode ${enabled}`);
        assert.ok(top.y >= 0 && bottom.y <= VIEW.height, 'mouth inside the frame');
      }
      assert.ok(project(PITCH.x, PITCH.y + PITCH.h).x >= 8, 'near-left corner margin');
      assert.ok(project(PITCH.x + PITCH.w, PITCH.y + PITCH.h).x <= VIEW.width - 8, 'near-right corner margin');
    });
  }
});

test('unproject round-trips project across the pitch including corners', () => {
  for (const enabled of [true, false]) {
    withMode(enabled, () => {
      const points = [
        [PITCH.x, PITCH.y],
        [PITCH.x + PITCH.w, PITCH.y],
        [PITCH.x, PITCH.y + PITCH.h],
        [PITCH.x + PITCH.w, PITCH.y + PITCH.h],
        [640, 360],
        [PITCH.goalLineR, PITCH.mouthY0],
        [300, 500],
        [1000, 180],
      ];
      for (const [x, y] of points) {
        const screen = project(x, y);
        const back = unproject(screen.x, screen.y);
        assert.ok(Math.abs(back.x - x) < 1e-6, `x round-trip ${x} -> ${back.x} mode ${enabled}`);
        assert.ok(Math.abs(back.y - y) < 1e-6, `y round-trip ${y} -> ${back.y} mode ${enabled}`);
      }
    });
  }
});

test('unproject clamps screen points outside the trapezoid onto the pitch', () => {
  withMode(true, () => {
    const inStands = unproject(640, 90);
    assert.equal(inStands.y, PITCH.y, 'a click in the far stands clamps to the far touchline');
    assert.ok(Number.isFinite(inStands.x));
    const offFrame = unproject(-400, 1400);
    assert.ok(offFrame.x >= PITCH.x && offFrame.x <= PITCH.x + PITCH.w, 'x clamped');
    assert.ok(offFrame.y >= PITCH.y && offFrame.y <= PITCH.y + PITCH.h, 'y clamped');
    const hud = unproject(640, 20);
    assert.equal(hud.y, PITCH.y);
  });
});

test('project is deterministic', () => {
  withMode(true, () => {
    assert.deepEqual(project(777, 444), project(777, 444));
    assert.deepEqual(unproject(777, 444), unproject(777, 444));
  });
});

test('worldPointer is the PLAY path while buttons stay on screen coordinates', () => {
  withMode(true, () => {
    const buttons = programmeButtons();
    const play = buttons.find((b) => b.id === 'play');
    const centre = { x: play.x + play.w / 2, y: play.y + play.h / 2 };
    assert.equal(hitButton(centre.x, centre.y, buttons), 'play', 'programme PLAY still hit-tests in screen space');
    const input = createInputState();
    input.pointer.x = centre.x;
    input.pointer.y = centre.y;
    const world = worldPointer(input, unproject);
    assert.ok(world.x >= PITCH.x && world.x <= PITCH.x + PITCH.w, 'world pointer lands on the pitch');
    assert.ok(world.y >= PITCH.y && world.y <= PITCH.y + PITCH.h, 'world pointer y on the pitch');
    assert.notDeepEqual(world, centre, 'world and screen paths are distinct under projection');
  });
});

test('pointer teammate pick chooses the same player in both modes', () => {
  const state = createMatch({ seed: 3, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const target = state.teams[0].players[7];
  target.x = 800;
  target.y = 420;
  for (const player of state.teams[0].players) {
    if (player !== target && player.role !== 'GK') {
      player.x = 150;
      player.y = 140;
    }
  }
  for (const enabled of [true, false]) {
    withMode(enabled, () => {
      const screen = project(target.x, target.y);
      const world = unproject(screen.x, screen.y);
      const picked = pickTeammate(state, world, PRESS_TRIGGER);
      assert.equal(picked, target, `mode ${enabled} picks the pointed-at teammate`);
    });
  }
});

test('pixel floors hold at judge scale from the render constants', () => {
  withMode(true, () => {
    const scaleAtMouth = depthScale(PITCH.centreY);
    const ballDiameter256 = (RENDER.ballR + 34 * RENDER.ballZScale) * 2 * scaleAtMouth * 0.2;
    assert.ok(ballDiameter256 >= 5, `ball disc at 256px: ${ballDiameter256.toFixed(1)}px`);
    const shadowGap256 = 34 * RENDER.ballRise * scaleAtMouth * 0.2;
    assert.ok(shadowGap256 >= 3, `shadow separation at 256px: ${shadowGap256.toFixed(1)}px`);
    const farVertex768 = (project(290, PITCH.y).x - project(100, PITCH.y).x) * 0.6;
    assert.ok(farVertex768 >= 55, `far spanX 190 at 768px: ${farVertex768.toFixed(1)}px`);
    const spanY768 = (project(640, 330).y - project(640, 200).y) * 0.6;
    assert.ok(spanY768 >= 55, `spanY 130 at 768px: ${spanY768.toFixed(1)}px`);
  });
});

test('the simulation hash ignores the projection mode', () => {
  const run = (enabled) => withMode(enabled, () => {
    const state = createMatch({ seed: 42, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
    for (let tick = 0; tick < 3600; tick += 1) stepMatch(state, null);
    return JSON.stringify({ score: state.score, events: state.eventLog, ball: [state.ball.x, state.ball.y] });
  });
  assert.equal(run(true), run(false), 'projection is render-only');
});
