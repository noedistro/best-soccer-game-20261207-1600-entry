import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PITCH, SYSTEMS } from '../game/src/config.js';
import { STAND, crowdHeadRadius, drawCrowd } from '../game/src/crowd.js';
import { SCORER_PLATE, bannerModel, drawMatchHud, scoreboardModel, telemetryLine, telemetryParts, trapStatus } from '../game/src/hud.js';
import { createMatch } from '../game/src/match.js';
import { moveById } from '../game/src/moves.js';
import { aimModel, drawScene, project } from '../game/src/render.js';
import { stageShot } from '../game/src/shots.js';

function shotSeeds() {
  const shots = JSON.parse(readFileSync(new URL('../shots.json', import.meta.url), 'utf8'));
  const seeds = {};
  for (const shot of shots) {
    seeds[shot.query.match(/shot=([a-z]+)/)[1]] = Number.parseInt(shot.query.match(/seed=(\d+)/)[1], 10);
  }
  return seeds;
}

function stubCtx() {
  const texts = [];
  return {
    texts,
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', globalAlpha: 1,
    fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, ellipse() {}, fill() {}, stroke() {}, save() {}, restore() {}, clip() {},
    translate() {}, rotate() {}, setLineDash() {}, roundRect() {}, quadraticCurveTo() {},
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
    measureText(text) { return { width: String(text).length * 10 }; },
    fillText(text) { texts.push(String(text)); },
  };
}

test('cover banner headlines the drawn triangle and names the sim move on one plate', () => {
  const state = stageShot('cover', shotSeeds().cover).state;
  const model = bannerModel(state);
  assert.ok(model, 'banner model exists on the cover tick');
  assert.ok(model.headline.includes(SYSTEMS.triangle), `headline names the drawn geometry: ${model.headline}`);
  assert.ok(model.headline.includes('LIVE'), 'triangle is live, not claimed as a fired move');
  assert.ok(!model.headline.includes('Shape +1'), 'no Shape claim for a move that has not fired');
  for (const player of [state.ball.passFrom, state.ball.passTarget]) {
    assert.ok(model.sub.includes(player.name), `sub names ${player.name}: ${model.sub}`);
  }
  assert.ok(model.sub.includes('one-touch'), 'sub carries the measured one-touch tag');
  assert.equal(model.companion, undefined, 'v3 has no companion plate');
  if (state.banner.moveId !== 'brinepool-triangle') {
    assert.ok(model.move.includes(moveById(state.banner.moveId).name), 'the single plate still names the sim move');
    assert.ok(model.move.includes('Shape +1'), 'the move suffix carries the real Shape reward');
  }
});

test('a fired triangle move headlines itself with the Shape reward', () => {
  const state = stageShot('cover', shotSeeds().cover).state;
  state.banner = { moveId: 'brinepool-triangle', team: 0, untilTick: state.tick + 100 };
  const model = bannerModel(state);
  assert.ok(model.headline.includes(moveById('brinepool-triangle').name), model.headline);
  assert.ok(model.headline.includes('Shape +1'), 'fired move may claim its reward');
  assert.equal(model.move, null, 'no move suffix when headline already is the sim move');
});

test('without triangle geometry the banner headlines the sim move and club', () => {
  const state = createMatch({ seed: 4, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  state.banner = { moveId: 'tide-switch', team: 1, untilTick: state.tick + 100 };
  const model = bannerModel(state);
  assert.ok(model.headline.includes(moveById('tide-switch').name), model.headline);
  assert.ok(model.headline.includes('Shape +1'));
  assert.ok(model.sub.includes(state.teams[1].club.name), 'sub names the banner club');
  state.banner = null;
  assert.equal(bannerModel(state), null, 'no banner, no plate');
});

test('ball readout reports measured speed, power and one-touch only while the ball is loose', () => {
  const cover = stageShot('cover', shotSeeds().cover).state;
  const parts = telemetryParts(cover);
  assert.ok(parts.length >= 2, 'readout has parts on the cover tick');
  assert.ok(parts[0].startsWith('BALL ') && parts[0].endsWith(' px/s'), parts[0]);
  assert.ok(parts.some((part) => part.startsWith('POWER ')), 'power part present');
  assert.ok(parts.includes('ONE-TOUCH'), 'one-touch part is measured, not decorative');
  assert.equal(telemetryLine(cover), parts.join(' · '), 'line joins the same parts');
  const fresh = createMatch({ seed: 4, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  assert.deepEqual(telemetryParts(fresh), [], 'owned ball shows no readout');
  assert.equal(telemetryLine(fresh), null);
});

test('scorer plate sits in the top band clear of the arc corridor, mouths and centre circle', () => {
  assert.deepEqual(SCORER_PLATE, { x: 370, y: 64, w: 540, h: 88 });
  const rect = SCORER_PLATE;
  const segHitsRect = (a, b) => {
    const steps = 64;
    for (let i = 0; i <= steps; i += 1) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const y = a.y + ((b.y - a.y) * i) / steps;
      if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) return true;
    }
    return false;
  };
  for (const fromY of [PITCH.mouthY0, PITCH.centreY, PITCH.mouthY1]) {
    const from = project(760, fromY);
    const mouth = project(PITCH.goalLineR, PITCH.centreY);
    assert.equal(segHitsRect(from, mouth), false, `arc corridor from y ${fromY} clears the plate`);
  }
  for (const lineX of [PITCH.goalLineL, PITCH.goalLineR]) {
    const top = project(lineX, PITCH.mouthY0);
    assert.ok(top.y > rect.y + rect.h, 'plate ends above both goal mouths');
  }
  const centre = project(PITCH.centreX, PITCH.centreY);
  assert.ok(centre.y - 70 > rect.y + rect.h, 'plate clears the centre circle');
  assert.ok(rect.y >= 60, 'plate clears the scoreboard band');
});

test('scoreboard model carries shorts, score and clock from state', () => {
  const state = stageShot('cover', shotSeeds().cover).state;
  const model = scoreboardModel(state);
  assert.equal(model.homeShort, state.teams[0].club.short);
  assert.equal(model.awayShort, state.teams[1].club.short);
  assert.equal(model.scoreText, `${state.score[0]}-${state.score[1]}`);
  assert.ok(model.clock.includes("'"), model.clock);
});

test('trap status names the pressing team only while the trap is live', () => {
  const cover = stageShot('cover', shotSeeds().cover).state;
  const status = trapStatus(cover);
  assert.ok(status, 'cover trap is live');
  assert.equal(status.team, 1, 'Saltmarsh presses on the cover tick');
  assert.equal(status.short, cover.teams[1].club.short);
  const fresh = createMatch({ seed: 4, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  assert.equal(trapStatus(fresh), null, 'kickoff shape has no trap');
});

test('aim model points at the real pass receiver, then at the mouse', () => {
  const cover = stageShot('cover', shotSeeds().cover).state;
  const passAim = aimModel(cover, {});
  assert.equal(passAim.kind, 'pass');
  assert.equal(passAim.x, cover.ball.passTarget.x);
  assert.equal(passAim.y, cover.ball.passTarget.y);

  const fresh = createMatch({ seed: 4, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  assert.equal(fresh.ball.owner.team, 0, 'kickoff owner premise');
  const mouseAim = aimModel(fresh, { showAim: true, aimX: 900, aimY: 200 });
  assert.equal(mouseAim.kind, 'mouse');
  assert.equal(mouseAim.x, 900);
  assert.equal(mouseAim.y, 200);
  const clamped = aimModel(fresh, { showAim: true, aimX: 9999, aimY: -50 });
  assert.ok(clamped.x <= PITCH.x + PITCH.w && clamped.y >= PITCH.y, 'mouse aim clamps to the pitch');
  assert.equal(aimModel(fresh, { showAim: false, aimX: 900, aimY: 200 }), null, 'hidden aim stays hidden');
});

test('stands are colour mass in pinned bands with no board or zone text', () => {
  assert.equal(STAND.farY, 62);
  assert.equal(STAND.farY + STAND.farH, 146, 'far stand ends above the pitch far edge');
  assert.equal(STAND.nearY, 636);
  assert.equal(STAND.nearY + STAND.nearH, 664, 'near stand ends where the bottom strip begins');
  assert.ok(crowdHeadRadius(0.8) > crowdHeadRadius(0.1), 'erupting heads draw larger than seated heads');
  assert.equal(crowdHeadRadius(0.8), 4.6);
  assert.equal(crowdHeadRadius(0.1), 3.4);
  const state = stageShot('goal', shotSeeds().goal).state;
  const ctx = stubCtx();
  drawCrowd(ctx, state);
  const joined = ctx.texts.join(' | ');
  assert.ok(!joined.includes('LANTERN END') && !joined.includes('HARBOUR END'), 'zones read as colour, never text');
  assert.ok(!joined.includes(state.teams[0].club.name.toUpperCase()), 'no ad-board club text');
});

test('match HUD and scene paint banner, readout and scorer plate without radar or ticker text', () => {
  const cover = stageShot('cover', shotSeeds().cover).state;
  const hudCtx = stubCtx();
  drawMatchHud(hudCtx, cover);
  const hudText = hudCtx.texts.join(' | ');
  assert.ok(!hudText.includes('HARBOUR RADAR'), 'radar plate is gone');
  assert.ok(hudText.includes(SYSTEMS.triangle.toUpperCase()), 'banner headline paints');
  assert.ok(hudText.includes(cover.ball.passTarget.name), 'banner names the receiver');
  assert.ok(hudText.includes('px/s'), 'ball readout paints measured units');
  assert.ok(hudText.includes('no offside'), 'fairness declaration survives the redesign');

  const sceneCtx = stubCtx();
  drawScene(sceneCtx, cover, { showAim: true, aimX: cover.ball.passTarget.x, aimY: cover.ball.passTarget.y });
  const sceneText = sceneCtx.texts.join(' | ');
  assert.ok(!sceneText.includes(cover.teams[0].club.name.toUpperCase()), 'no ad boards in the scene');
  assert.ok(!sceneText.includes('AIM'), 'aim label text is gone, the ring remains');

  const goal = stageShot('goal', shotSeeds().goal).state;
  const goalCtx = stubCtx();
  drawMatchHud(goalCtx, goal);
  const goalText = goalCtx.texts.join(' | ');
  assert.ok(goalText.includes('GOAL!'), 'scorer plate still paints');
  assert.ok(goalText.includes(goal.lastGoal.scorerName), 'scorer plate names the scorer');
  assert.ok(goalText.includes('over the dive') || goalText.includes('beyond the glove'), 'beaten phrase matches the computed cause');
});
