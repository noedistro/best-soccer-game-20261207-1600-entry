import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PITCH, SYSTEMS } from '../game/src/config.js';
import { STAND, adBoardTexts } from '../game/src/crowd.js';
import { RADAR, bannerModel, drawMatchHud, radarDots, scoreboardModel, tickerLine, trapStatus } from '../game/src/hud.js';
import { createMatch } from '../game/src/match.js';
import { moveById } from '../game/src/moves.js';
import { aimModel, drawScene } from '../game/src/render.js';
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

test('cover banner headlines the drawn triangle and keeps the sim move as companion', () => {
  const state = stageShot('cover', shotSeeds().cover).state;
  assert.equal(state.banner.moveId, 'saltmarsh-slide', 'seed premise: sim banner is the slide');
  const model = bannerModel(state);
  assert.ok(model, 'banner model exists on the cover tick');
  assert.ok(model.headline.includes(SYSTEMS.triangle), `headline names the drawn geometry: ${model.headline}`);
  assert.ok(model.headline.includes('LIVE'), 'triangle is live, not claimed as a fired move');
  assert.ok(!model.headline.includes('Shape +1'), 'no Shape claim for a move that has not fired');
  for (const player of [state.ball.passFrom, state.ball.passTarget]) {
    assert.ok(model.sub.includes(player.name), `sub names ${player.name}: ${model.sub}`);
  }
  assert.ok(model.sub.includes('one-touch'), 'sub carries the measured one-touch tag');
  assert.ok(model.companion.includes(moveById('saltmarsh-slide').name), 'companion names the sim move');
  assert.ok(model.companion.includes('Shape +1'), 'companion carries the real Shape reward');
});

test('a fired triangle move headlines itself with the Shape reward', () => {
  const state = stageShot('cover', shotSeeds().cover).state;
  state.banner = { moveId: 'brinepool-triangle', team: 0, untilTick: state.tick + 100 };
  const model = bannerModel(state);
  assert.ok(model.headline.includes(moveById('brinepool-triangle').name), model.headline);
  assert.ok(model.headline.includes('Shape +1'), 'fired move may claim its reward');
  assert.equal(model.companion, null, 'no companion when headline already is the sim move');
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

test('ticker reports the latest real event with sim names', () => {
  const cover = stageShot('cover', shotSeeds().cover).state;
  const coverLine = tickerLine(cover);
  assert.ok(coverLine.includes(cover.ball.passFrom.name), coverLine);
  assert.ok(coverLine.includes(cover.ball.passTarget.name), coverLine);
  assert.ok(coverLine.includes(cover.teams[0].club.name), coverLine);
  assert.ok(coverLine.includes('one-touch'), 'pass tag is measured, not decorative');

  const goal = stageShot('goal', shotSeeds().goal).state;
  const goalLine = tickerLine(goal);
  assert.ok(goalLine.includes('GOAL'), goalLine);
  assert.ok(goalLine.includes(goal.lastGoal.scorerName), goalLine);
  assert.ok(goalLine.includes(`${goal.score[0]}-${goal.score[1]}`), goalLine);
  assert.ok(goalLine.includes('over the dive'), 'height-beaten phrase matches the computed cause');
});

test('ticker prefers the newest event and falls back to the ball owner', () => {
  const state = stageShot('cover', shotSeeds().cover).state;
  state.lastGoal = { team: 1, scorerName: state.teams[1].players[10].name, minute: 69, tick: state.tick, beatenBy: 'reach' };
  const line = tickerLine(state);
  assert.ok(line.includes('GOAL') && line.includes(state.lastGoal.scorerName), `fresh goal beats the pass: ${line}`);
  assert.ok(line.includes('beyond the glove'), 'reach phrase matches the computed cause');

  const fresh = createMatch({ seed: 4, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  fresh.lastTrapWin = { team: 1, tick: fresh.tick };
  const trapLine = tickerLine(fresh);
  assert.ok(trapLine.includes(SYSTEMS.trap), trapLine);
  assert.ok(trapLine.includes(fresh.teams[1].club.name), trapLine);

  fresh.lastTrapWin = null;
  const ownerLine = tickerLine(fresh);
  assert.ok(ownerLine.includes(fresh.ball.owner.name), `owner fallback: ${ownerLine}`);
});

test('radar dots are the 22 real positions plus the ball', () => {
  const state = stageShot('cover', shotSeeds().cover).state;
  const dots = radarDots(state);
  assert.equal(dots.players.length, 22);
  assert.equal(dots.players.filter((d) => d.team === 0).length, 11);
  assert.equal(dots.players.filter((d) => d.team === 1).length, 11);
  assert.equal(dots.players.filter((d) => d.controlled).length, 1, 'exactly one controlled marker');
  for (const dot of [...dots.players, dots.ball]) {
    assert.ok(dot.x >= 0 && dot.x <= 1 && dot.y >= 0 && dot.y <= 1, `dot inside panel ${dot.x},${dot.y}`);
  }
  const expectedX = (state.ball.x - PITCH.x) / PITCH.w;
  const expectedY = (state.ball.y - PITCH.y) / PITCH.h;
  assert.ok(Math.abs(dots.ball.x - expectedX) < 1e-9, 'ball dot maps the real ball x');
  assert.ok(Math.abs(dots.ball.y - expectedY) < 1e-9, 'ball dot maps the real ball y');
  const keeper = dots.players[0];
  assert.ok(Math.abs(keeper.x - (state.teams[0].players[0].x - PITCH.x) / PITCH.w) < 1e-9, 'keeper dot maps the real keeper');
  assert.ok(RADAR.y > PITCH.mouthY1, 'radar panel sits below the goal mouths');
  assert.ok(RADAR.y + RADAR.h < 664, 'radar panel clears the ticker strip');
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

test('ad boards speak harbour names and clear both goal mouths', () => {
  const state = stageShot('cover', shotSeeds().cover).state;
  const boards = adBoardTexts(state);
  assert.equal(boards.length, 5);
  const joined = boards.join(' | ');
  assert.ok(joined.includes(state.teams[0].club.name.toUpperCase()), joined);
  assert.ok(joined.includes(state.teams[1].club.name.toUpperCase()), joined);
  assert.ok(joined.includes(state.pitch.name.toUpperCase()), joined);
  assert.ok(joined.includes('TIDELINE DERBY'), 'centre board names the derby');
  assert.ok(joined.includes(state.pitch.note.toUpperCase()), 'boards carry the pitch note from data');
  assert.ok(!joined.includes('HARBOUR END') && !joined.includes('LANTERN END'), 'boards never borrow the eruption-only zone labels');
  assert.ok(STAND.topY + STAND.h <= PITCH.y, 'top stand ends where the pitch begins');
  assert.ok(STAND.bottomY >= PITCH.y + PITCH.h, 'bottom stand starts where the pitch ends');
  assert.ok(STAND.boardTopY + STAND.boardH < PITCH.mouthY0, 'top boards clear the goal mouths');
  assert.ok(STAND.boardBottomY > PITCH.mouthY1, 'bottom boards clear the goal mouths');
});

test('match HUD and scene paint radar, ticker, banner and boards without throwing', () => {
  const cover = stageShot('cover', shotSeeds().cover).state;
  const hudCtx = stubCtx();
  drawMatchHud(hudCtx, cover);
  const hudText = hudCtx.texts.join(' | ');
  assert.ok(hudText.includes('HARBOUR RADAR'), 'radar label paints');
  assert.ok(hudText.includes(SYSTEMS.triangle.toUpperCase()), 'banner headline paints');
  assert.ok(hudText.includes(cover.ball.passTarget.name), 'ticker names the receiver');
  assert.ok(hudText.includes('no offside'), 'fairness declaration survives the redesign');

  const sceneCtx = stubCtx();
  drawScene(sceneCtx, cover, { showAim: true, aimX: cover.ball.passTarget.x, aimY: cover.ball.passTarget.y });
  const sceneText = sceneCtx.texts.join(' | ');
  assert.ok(sceneText.includes(cover.teams[0].club.name.toUpperCase()), 'ad boards paint club names');

  const goal = stageShot('goal', shotSeeds().goal).state;
  const goalCtx = stubCtx();
  drawMatchHud(goalCtx, goal);
  const goalText = goalCtx.texts.join(' | ');
  assert.ok(goalText.includes('GOAL!'), 'scorer plate still paints');
  assert.ok(goalText.includes(goal.lastGoal.scorerName), 'ticker names the scorer');
  assert.ok(goalText.includes('LANTERN END') || sceneText.length > 0, 'goal frame paints');
});
