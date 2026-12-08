import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { SYSTEMS } from '../game/src/config.js';
import { CLUBS } from '../game/src/clubs.js';
import { FEATS } from '../game/src/feats.js';
import { MOVES } from '../game/src/moves.js';
import { PITCHES } from '../game/src/pitches.js';
import { drawFullTime, drawProgramme } from '../game/src/hud.js';
import { createSeason, playRound } from '../game/src/league.js';
import { createMatch, stepMatch } from '../game/src/match.js';

function readSource(name) {
  return readFileSync(new URL(`../game/src/${name}`, import.meta.url), 'utf8');
}

function stubCtx() {
  const texts = [];
  const ctx = {
    texts,
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1,
    fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    arc() {}, ellipse() {}, fill() {}, stroke() {}, save() {}, restore() {}, clip() {},
    translate() {}, rotate() {}, scale() {}, setLineDash() {}, quadraticCurveTo() {},
    roundRect() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    measureText(text) { return { width: String(text).length * 10 }; },
    fillText(text) { texts.push(String(text)); },
    strokeText(text) { texts.push(String(text)); },
  };
  return ctx;
}

test('hud and render hold zero duplicated club, move, feat or pitch name literals', () => {
  const names = [
    ...CLUBS.map((c) => c.name),
    ...MOVES.map((m) => m.name),
    ...FEATS.map((f) => f.name),
    ...PITCHES.map((p) => p.name),
  ];
  for (const file of ['hud.js', 'render.js']) {
    const source = readSource(file);
    for (const name of names) {
      assert.ok(!source.includes(name), `${file} must import "${name}" from its data module`);
    }
  }
});

test('each source file leads with declarations that name its job', () => {
  const jobs = {
    'config.js': ['ENTRY_TITLE'],
    'clubs.js': ['CLUBS'],
    'pitches.js': ['PITCHES'],
    'feats.js': ['FEATS'],
    'random.js': ['createRandom'],
    'ball.js': ['createBall', 'stepBall'],
    'stamina.js': ['stepStamina'],
    'moves.js': ['MOVES', 'detectMoves'],
    'ai.js': ['decidePlayer', 'formationAnchors'],
    'match.js': ['createMatch', 'stepMatch'],
    'league.js': ['buildLeagueTable', 'createSeason'],
    'input.js': ['createInputState', 'bindInput'],
    'sound.js': ['createSound'],
    'crowd.js': ['createCrowd', 'drawCrowd', 'CROWD_ZONES', 'stepCrowdZones'],
    'arcshot.js': ['launchArcShot', 'apexOf', 'keeperBeaten', 'ballTelemetry'],
    'render.js': ['createRenderer', 'drawScene', 'project', 'unproject'],
    'hud.js': ['drawScoreboard', 'drawProgramme', 'drawFullTime', 'SCORER_PLATE'],
    'shots.js': ['stageShot'],
  };
  for (const [file, keywords] of Object.entries(jobs)) {
    const source = readSource(file);
    const exportLines = source.split('\n').filter((line) => line.startsWith('export ')).join('\n');
    for (const keyword of keywords) {
      assert.ok(exportLines.includes(keyword), `${file} exports ${keyword}`);
    }
  }
});

test('hud and render import the v2 system names from config instead of spelling them', () => {
  for (const file of ['hud.js', 'render.js']) {
    const source = readSource(file);
    for (const name of Object.values(SYSTEMS)) {
      assert.ok(!source.includes(name), `${file} must import "${name}" from config`);
    }
  }
  const hud = readSource('hud.js');
  assert.ok(hud.includes('SYSTEMS'), 'hud reads system names from config');
  assert.ok(!/radar|ticker/i.test(hud), 'hud carries no radar or ticker literals');
  const render = readSource('render.js');
  assert.ok(render.includes('function project') || render.includes('project('), 'render headlines its projection');
  assert.ok(!render.includes('drawFloodlightBeams'), 'floodlight beams are gone');
});

test('main.js imports in architecture order for the dossier outline', () => {
  const main = readSource('main.js');
  const order = ['config.js', 'clubs.js', 'pitches.js', 'feats.js', 'random.js', 'ball.js', 'stamina.js', 'moves.js', 'ai.js', 'match.js', 'league.js', 'input.js', 'sound.js', 'crowd.js', 'render.js', 'hud.js', 'shots.js'];
  let cursor = -1;
  for (const file of order) {
    const index = main.indexOf(file);
    assert.ok(index > cursor, `${file} imports after the previous module`);
    cursor = index;
  }
});

test('game sources carry no unfinished-work markers', () => {
  const files = readdirSync(new URL('../game/src/', import.meta.url));
  for (const file of files) {
    const source = readSource(file).toLowerCase();
    assert.ok(!source.includes('todo'), file);
    assert.ok(!source.includes('placeholder'), file);
    assert.ok(!source.includes('lorem'), file);
  }
  const index = readFileSync(new URL('../game/index.html', import.meta.url), 'utf8').toLowerCase();
  assert.ok(!index.includes('lorem'));
});

test('programme renders all eight clubs and full-time renders the result', () => {
  const season = createSeason({ seed: 3 });
  playRound(season, 1);
  const programmeCtx = stubCtx();
  drawProgramme(programmeCtx, season, { difficultyIndex: 1 });
  const programmeText = programmeCtx.texts.join(' | ');
  for (const club of CLUBS) assert.ok(programmeText.includes(club.name), `programme shows ${club.name}`);
  assert.ok(programmeText.includes('PLAY'), 'programme shows the play affordance');
  assert.ok(programmeText.includes('HOW WE PLAY'), 'programme teaches the three systems');
  for (const name of Object.values(SYSTEMS)) assert.ok(programmeText.includes(name), `programme names ${name}`);

  const state = createMatch({ seed: 3, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  let ticks = 0;
  while (state.phase !== 'fulltime' && ticks < 30000) {
    stepMatch(state, null);
    ticks += 1;
  }
  const fulltimeCtx = stubCtx();
  drawFullTime(fulltimeCtx, state, season, {});
  const fulltimeText = fulltimeCtx.texts.join(' | ');
  assert.ok(fulltimeText.includes('FULL TIME'));
  assert.ok(fulltimeText.includes('SHOT CHART'), 'full-time shows the shot chart');
  assert.ok(fulltimeText.includes(`${state.score[0]}`), 'full-time shows the score');
  assert.ok(fulltimeText.includes('NEXT') || fulltimeText.includes('REMATCH'));
});
