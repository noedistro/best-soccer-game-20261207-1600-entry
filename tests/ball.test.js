import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL_EVENT, ballSpeed, createBall, isGoal, launchBall, shadowOffset, stepBall } from '../game/src/ball.js';
import { BALL, PITCH } from '../game/src/config.js';
import { PITCHES } from '../game/src/pitches.js';

const dry = PITCHES[0];
const cage = PITCHES.find((p) => p.boards);
const STEP = 1 / 60;

function run(ball, seconds, pitch = dry) {
  let events = 0;
  const ticks = Math.round(seconds / STEP);
  for (let i = 0; i < ticks; i += 1) events |= stepBall(ball, STEP, pitch);
  return events;
}

test('friction decays the ball to rest without NaN or negative speed', () => {
  const ball = createBall();
  ball.x = 640; ball.y = 360;
  launchBall(ball, 300, 60, 0);
  run(ball, 2);
  const midSpeed = ballSpeed(ball);
  assert.ok(midSpeed > 0 && midSpeed < 300, `speed decayed to ${midSpeed}`);
  run(ball, 10);
  assert.equal(ballSpeed(ball), 0);
  assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y));
  assert.ok(ball.x > 640, 'ball travelled forward');
});

test('goal only when the whole ball crosses the line between the posts', () => {
  const ball = createBall();
  ball.y = 360;
  ball.x = PITCH.goalLineR;
  assert.equal(isGoal(ball), null, 'centre on the line is not a goal');
  ball.x = PITCH.goalLineR + BALL.radius - 0.1;
  assert.equal(isGoal(ball), null, 'radius straddling the line is not a goal');
  ball.x = PITCH.goalLineR + BALL.radius;
  assert.equal(isGoal(ball), 'right', 'whole ball over is a goal');
  ball.x = PITCH.goalLineL - BALL.radius;
  assert.equal(isGoal(ball), 'left');
  ball.x = PITCH.goalLineL - BALL.radius + 0.1;
  assert.equal(isGoal(ball), null);
});

test('wide of the post is out behind, never a goal', () => {
  const ball = createBall();
  ball.x = PITCH.goalLineR + BALL.radius + 4;
  ball.y = PITCH.mouthY0 - 12;
  assert.equal(isGoal(ball), null);
  const events = stepBall(ball, STEP, dry);
  assert.ok(events & BALL_EVENT.OUT_BACK);
  assert.ok(!(events & BALL_EVENT.GOAL_RIGHT));
});

test('stepBall reports a goal event on full crossing', () => {
  const ball = createBall();
  ball.x = PITCH.goalLineR - 2;
  ball.y = 360;
  launchBall(ball, 500, 0, 0);
  const events = run(ball, 0.2);
  assert.ok(events & BALL_EVENT.GOAL_RIGHT);
});

test('post bounce reflects the ball back into play', () => {
  const ball = createBall();
  ball.x = PITCH.goalLineR - 16;
  ball.y = PITCH.mouthY0;
  launchBall(ball, 520, 0, 0);
  const events = run(ball, 0.3);
  assert.ok(events & BALL_EVENT.POST, 'post event fired');
  assert.ok(ball.vx < 0, 'ball reflected back toward the pitch');
});

test('rising shot height rises then falls, shadow follows height', () => {
  const ball = createBall();
  ball.x = 640; ball.y = 360;
  launchBall(ball, 400, 0, 320);
  let peak = 0;
  for (let i = 0; i < 90; i += 1) {
    stepBall(ball, STEP, dry);
    peak = Math.max(peak, ball.z);
    assert.ok(ball.z >= 0);
    assert.equal(shadowOffset(ball), ball.z * 0.35);
  }
  assert.ok(peak > 30, `peak height ${peak}`);
  assert.equal(ball.z, 0, 'ball lands');
});

test('arcTrail keeps at most 24 points with historical heights and clears under an owner', () => {
  const ball = createBall();
  ball.x = 300; ball.y = 360;
  launchBall(ball, 500, 0, 300);
  let apexTick = -1;
  let peak = 0;
  for (let i = 0; i < 120; i += 1) {
    stepBall(ball, STEP, dry);
    assert.ok(ball.arcTrail.length <= 24, `trail length ${ball.arcTrail.length}`);
    if (ball.z > peak) {
      peak = ball.z;
      apexTick = i;
    }
  }
  assert.ok(ball.arcTrail.every((point) => Number.isFinite(point.z)), 'every point carries its own z');
  const heights = ball.arcTrail.map((point) => point.z);
  assert.ok(Math.max(...heights) <= peak + 1e-9, 'trail heights are historical, not the running z');
  ball.owner = { x: ball.x, y: ball.y };
  stepBall(ball, STEP, dry);
  assert.equal(ball.arcTrail.length, 0, 'an owned ball leaves no trail');
  assert.ok(apexTick > 0, 'the arc rose before it fell');
});

test('velocity cap holds at extreme launch power', () => {
  const ball = createBall();
  launchBall(ball, 5000, 5000, 0);
  assert.ok(ballSpeed(ball) <= BALL.maxSpeed + 1e-9);
});

test('side boundary: throw-in out on open pitches, boards bounce in the cage', () => {
  const open = createBall();
  open.x = 640; open.y = PITCH.y + 4;
  launchBall(open, 0, -420, 0);
  const openEvents = run(open, 0.3);
  assert.ok(openEvents & BALL_EVENT.OUT_SIDE);

  const walled = createBall();
  walled.x = 640; walled.y = PITCH.y + 4;
  launchBall(walled, 0, -420, 0);
  const cageEvents = run(walled, 0.3, cage);
  assert.ok(cageEvents & BALL_EVENT.BOUNCE_BOARD);
  assert.ok(!(cageEvents & BALL_EVENT.OUT_SIDE));
  assert.ok(walled.vy > 0, 'ball bounced back in');
});

test('wet surface keeps the ball rolling longer than dry grass', () => {
  const wet = PITCHES.find((p) => p.frictionScale === 0.8);
  assert.ok(wet, 'a wet pitch exists');
  const a = createBall(); a.x = 300; a.y = 360; launchBall(a, 500, 0, 0);
  const b = createBall(); b.x = 300; b.y = 360; launchBall(b, 500, 0, 0);
  run(a, 2, dry);
  run(b, 2, wet);
  assert.ok(b.x > a.x, `wet ${b.x} should out-roll dry ${a.x}`);
});
