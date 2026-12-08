import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ONE_TOUCH_MAX_HOLD, PASS, PITCH, TRAP, TRIANGLE } from '../game/src/config.js';
import { decidePlayer, pressTrapFor } from '../game/src/ai.js';
import { createMoveTracker, detectMoves, triangleFor } from '../game/src/moves.js';
import { createMatch, executePass, stepMatch } from '../game/src/match.js';

function parkOthers(state, keep, team = 0) {
  for (const player of state.teams[team].players) {
    if (!keep.includes(player) && player.role !== 'GK') {
      player.x = 130;
      player.y = 130;
    }
  }
}

function wideScene() {
  const state = createMatch({ seed: 8, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  const a = state.teams[0].players[4];
  const b = state.teams[0].players[5];
  const c = state.teams[0].players[6];
  a.x = 480; a.y = 300;
  b.x = 680; b.y = 300;
  c.x = 580; c.y = 430;
  parkOthers(state, [a, b, c]);
  state.ball.owner = a;
  state.ball.x = a.x;
  state.ball.y = a.y;
  state.ball.passFrom = null;
  state.ball.passTarget = null;
  return { state, a, b, c };
}

test('wide geometry constants are pinned', () => {
  assert.deepEqual(
    { minSide: TRIANGLE.minSide, maxSide: TRIANGLE.maxSide, minArea: TRIANGLE.minArea, minSpanX: TRIANGLE.minSpanX, minSpanY: TRIANGLE.minSpanY },
    { minSide: 90, maxSide: 430, minArea: 9000, minSpanX: 190, minSpanY: 130 },
  );
  assert.equal(TRAP.poolRadius, 340);
  assert.equal(TRAP.closerGap, 30);
  assert.equal(TRAP.lockerT, 0.45);
  assert.equal(TRAP.coverLane, 240);
});

test('triangleFor picks the largest valid area, never the v2 smallest', () => {
  const { state, a, b, c } = wideScene();
  const d = state.teams[0].players[7];
  const e = state.teams[0].players[8];
  d.x = 760; d.y = 320;
  e.x = 620; e.y = 480;
  parkOthers(state, [a, b, c, d, e]);
  const triangle = triangleFor(state, 0);
  assert.ok(triangle, 'a wide triangle exists');
  const narrowArea = Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
  assert.ok(triangle.area > narrowArea, `largest ${triangle.area} beats narrow ${narrowArea}`);
  assert.ok(triangle.area >= 20000, `largest area ${triangle.area}`);
  assert.ok(triangle.players.includes(d) && triangle.players.includes(e), 'the widest triple wins');
});

test('the narrow v2 triangle is rejected by the wide floors', () => {
  const { state, a, b, c } = wideScene();
  b.x = 620; b.y = 300;
  c.x = 560; c.y = 400;
  assert.equal(triangleFor(state, 0), null, 'area 6000 span 120 was valid in v2, invalid in v3');
  assert.ok(a);
});

test('area boundary 8999 fails and 9000 passes', () => {
  const { state, b, c } = wideScene();
  b.x = 680; b.y = 300;
  c.x = 600; c.y = 389.99;
  assert.equal(triangleFor(state, 0), null, 'area 8999');
  c.y = 390;
  const triangle = triangleFor(state, 0);
  assert.ok(triangle, 'area 9000 passes');
  assert.ok(Math.abs(triangle.area - 9000) < 1e-6);
});

test('span boundary: spanX 189 fails, 190 passes, spanY can carry the span', () => {
  const { state, a, b, c } = wideScene();
  a.x = 500; a.y = 300;
  b.x = 689; b.y = 300;
  c.x = 594.5; c.y = 400;
  state.ball.x = a.x; state.ball.y = a.y;
  assert.equal(triangleFor(state, 0), null, 'spanX 189 and spanY 100');
  b.x = 690;
  assert.ok(triangleFor(state, 0), 'spanX 190 passes');
  b.x = 660; b.y = 300;
  c.x = 580; c.y = 460;
  const viaY = triangleFor(state, 0);
  assert.ok(viaY, 'spanX 160 but spanY 160 passes');
  assert.ok(viaY.spanY >= TRIANGLE.minSpanY);
});

test('side boundaries 89/90 and 430/431', () => {
  const { state, a, b, c } = wideScene();
  a.x = 500; a.y = 300;
  b.x = 589; b.y = 300;
  c.x = 590; c.y = 510;
  state.ball.x = a.x; state.ball.y = a.y;
  assert.equal(triangleFor(state, 0), null, 'side 89');
  b.x = 590;
  assert.ok(triangleFor(state, 0), 'side 90 passes');
  a.x = 400; a.y = 300;
  b.x = 831; b.y = 300;
  c.x = 615; c.y = 450;
  state.ball.x = a.x; state.ball.y = a.y;
  assert.equal(triangleFor(state, 0), null, 'side 431');
  b.x = 830;
  assert.ok(triangleFor(state, 0), 'side 430 passes');
});

test('the keeper is never the third vertex however large the area', () => {
  const { state, a, b, c } = wideScene();
  const keeper = state.teams[0].players[0];
  keeper.x = 590;
  keeper.y = 540;
  const triangle = triangleFor(state, 0);
  assert.ok(triangle, 'the outfield triple still forms');
  assert.ok(!triangle.players.includes(keeper), 'GK excluded');
  assert.deepEqual(new Set(triangle.players), new Set([a, b, c]));
});

test('the third vertex must stay within the ball half window', () => {
  const { state, a, b, c } = wideScene();
  a.x = 600; a.y = 300;
  b.x = 700; b.y = 300;
  c.x = 590; c.y = 480;
  state.ball.owner = null;
  state.ball.passFrom = a;
  state.ball.passTarget = b;
  state.ball.x = 1030;
  state.ball.y = 300;
  assert.equal(triangleFor(state, 0), null, 'third vertex 440px from the ball x is outside the window');
  c.x = 600;
  assert.ok(triangleFor(state, 0), 'third vertex exactly 430px from the ball x is inside');
});

test('triangle speed bonus needs the chain match, geometry alone pays nothing', () => {
  const plain = wideScene();
  plain.state.holderSinceTick = plain.state.tick;
  assert.ok(executePass(plain.state, plain.a, plain.b));
  const distance = Math.hypot(plain.b.x - plain.a.x, plain.b.y - plain.a.y);
  const base = Math.min(PASS.maxSpeed, Math.max(PASS.minSpeed, 360 + distance * 0.62));
  assert.equal(plain.state.ball.passMeta.speed, base, 'vertex pass without chain keeps base speed');
  assert.equal(plain.state.ball.passMeta.inTriangle, false);

  const chained = wideScene();
  const tracker = createMoveTracker();
  const pass = (from, to, tick) => detectMoves(tracker, {
    type: 'pass', team: 0, from, to, tick, fromX: 0, fromY: 300, toX: 0, toY: 300,
    wide: false, intoBox: false, pressured: false, forward: false, holdSeconds: 0.4,
  });
  pass(chained.b.index, chained.c.index, 10);
  pass(chained.c.index, chained.a.index, 40);
  chained.state.tracker = tracker;
  chained.state.holderSinceTick = chained.state.tick;
  assert.ok(executePass(chained.state, chained.a, chained.b));
  const boosted = Math.min(PASS.triangleSpeedCap, Math.max(PASS.minSpeed, base * PASS.triangleSpeedScale));
  assert.equal(chained.state.ball.passMeta.speed, boosted, 'chain-matched vertex pass is boosted');
  assert.equal(chained.state.ball.passMeta.inTriangle, true);
});

test('support player moves to a wide point at least 130px from the carrier lane', () => {
  const { state, a, b, c } = wideScene();
  a.x = 500; a.y = 300;
  b.x = 700; b.y = 300;
  c.x = 600; c.y = 400;
  state.ball.x = a.x; state.ball.y = a.y;
  assert.ok(triangleFor(state, 0), 'wide triangle active before support');
  const intent = decidePlayer(state, c);
  const laneDistance = Math.abs(intent.ty - 300);
  assert.ok(laneDistance >= 130, `support target ${laneDistance}px from the carrier-receiver lane`);
  assert.ok(intent.tx >= PITCH.x && intent.tx <= PITCH.x + PITCH.w, 'support target inside the pitch');
});

test('trap role targets stand at least 60px apart on wide and central carriers', () => {
  const build = (carrierY, fromX, fromY, isolated) => {
    const state = createMatch({ seed: 6, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
    const carrier = state.teams[0].players[8];
    carrier.x = 900;
    carrier.y = carrierY;
    carrier.stamina = 90;
    state.ball.owner = carrier;
    state.ball.x = carrier.x;
    state.ball.y = carrier.y;
    const origin = state.teams[0].players[5];
    origin.x = fromX;
    origin.y = fromY;
    state.ball.passFrom = origin;
    state.ball.passTarget = null;
    for (const player of state.teams[0].players) {
      if (player !== carrier && player !== origin && player.role !== 'GK') {
        player.x = isolated ? 200 : 500;
        player.y = isolated ? 150 : 200;
      }
    }
    const pressers = [state.teams[1].players[4], state.teams[1].players[5], state.teams[1].players[6]];
    pressers[0].x = carrier.x + 40; pressers[0].y = carrier.y - 30;
    pressers[1].x = carrier.x - 70; pressers[1].y = carrier.y + 20;
    pressers[2].x = carrier.x + 10; pressers[2].y = carrier.y - 120;
    for (const player of state.teams[1].players) if (player.role !== 'GK') player.stamina = 80;
    for (const player of state.teams[1].players) {
      if (!pressers.includes(player) && player.role !== 'GK') {
        player.x = 200;
        player.y = 150;
      }
    }
    return { state, carrier };
  };
  const separations = (trap) => {
    const pts = [trap.targets.closer, trap.targets.locker, trap.targets.cover];
    const out = [];
    for (let i = 0; i < 3; i += 1) {
      for (let j = i + 1; j < 3; j += 1) out.push(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
    }
    return out;
  };
  const wide = build(PITCH.centreY + 160, 760, 470, false);
  const wideTrap = pressTrapFor(wide.state, 1);
  assert.ok(wideTrap, 'wide trap armed');
  for (const gap of separations(wideTrap)) assert.ok(gap >= 60, `wide role gap ${gap.toFixed(1)}`);
  assert.equal(wideTrap.targets.closer.x, wide.carrier.x + TRAP.closerGap, 'closer 30px goal-side');
  assert.ok(wideTrap.targets.cover.y < wide.carrier.y, 'cover takes the far lane');

  const central = build(PITCH.centreY, 720, 320, true);
  const centralTrap = pressTrapFor(central.state, 1);
  assert.ok(centralTrap, 'isolated central trap armed');
  for (const gap of separations(centralTrap)) assert.ok(gap >= 60, `central role gap ${gap.toFixed(1)}`);
  assert.ok(Math.abs(centralTrap.targets.cover.y - PITCH.centreY) >= 200, 'central cover still guards a far lane');
});

test('existence: wide triangles and one-touch long triangle passes occur in AI play', () => {
  let wideTicks = 0;
  let proofPasses = 0;
  for (let seed = 1; seed <= 20 && (wideTicks === 0 || proofPasses === 0); seed += 1) {
    const state = createMatch({ seed, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
    while (state.phase !== 'fulltime') {
      stepMatch(state, null);
      const tri0 = triangleFor(state, 0);
      const tri1 = triangleFor(state, 1);
      if ((tri0 && tri0.area >= TRIANGLE.minArea) || (tri1 && tri1.area >= TRIANGLE.minArea)) wideTicks += 1;
      const meta = state.ball.passMeta;
      if (meta && meta.releaseTick === state.tick && meta.inTriangle && meta.holdSeconds <= ONE_TOUCH_MAX_HOLD
        && state.ball.passFrom && state.ball.passTarget) {
        const distance = Math.hypot(
          state.ball.passTarget.x - state.ball.passFrom.x,
          state.ball.passTarget.y - state.ball.passFrom.y,
        );
        if (distance >= 160) proofPasses += 1;
      }
    }
  }
  assert.ok(wideTicks > 0, `wide triangle ticks in seeds 1..20: ${wideTicks}`);
  assert.ok(proofPasses > 0, `one-touch wide triangle passes of 160px+: ${proofPasses}`);
});

test('triangleFor stays null without ball context and never throws', () => {
  const state = createMatch({ seed: 5, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  state.ball.owner = null;
  state.ball.passFrom = null;
  state.ball.passTarget = null;
  assert.equal(triangleFor(state, 0), null);
  assert.equal(triangleFor(state, 1), null);
});
