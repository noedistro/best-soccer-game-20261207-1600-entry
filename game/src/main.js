// Boot, screens and the fixed-step loop: programme to match to full-time and back again.
import { clampFrameSeconds, MATCH } from './config.js';
import { CLUBS } from './clubs.js';
import { PITCHES } from './pitches.js';
import { FEATS, featCount } from './feats.js';
import { parseSeed } from './random.js';
import { ballSpeed } from './ball.js';
import { teamStamina } from './stamina.js';
import { moveById } from './moves.js';
import { PRESS_TRIGGER } from './ai.js';
import { clockText, createMatch, stepMatch } from './match.js';
import { createSeason, cupOpponent, nextFixture, parseSave, recordResult, seasonTable, serializeSeason, simulateMatch } from './league.js';
import { ACTION, bindInput, createInputState, hitButton, intentFromInput } from './input.js';
import { createSound } from './sound.js';
import { createCrowd, stepCrowd } from './crowd.js';
import { SCREEN, createRenderer } from './render.js';
import { drawFullTime, drawMatchHud, drawPaused, drawProgramme, fulltimeButtons, programmeButtons } from './hud.js';
import { stageShot } from './shots.js';

const SAVE_KEY = 'tideline-derby-save-v1';
const MAX_FRAME = MATCH.maxFrameSeconds;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const fallbackSeed = Math.floor(Math.random() * 4294967296);
const bootSeed = parseSeed(params.get('seed'), fallbackSeed);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const ctx = renderer.ctx;
const sound = createSound();
const crowd = createCrowd();

function announce(message) {
  status.textContent = message;
}

function fixturePitchIndex(fixture) {
  const pitchId = CLUBS[fixture.home].homePitch;
  return Math.max(0, PITCHES.findIndex((pitch) => pitch.id === pitchId));
}

function shotUi(state) {
  const target = state?.ball?.passTarget;
  return {
    showAim: Boolean(target),
    aimX: target ? target.x : state?.ball?.x ?? 640,
    aimY: target ? target.y : state?.ball?.y ?? 360,
    ballSpeed: state ? ballSpeed(state.ball) : 0,
  };
}

function drawShotScene(scene) {
  if (scene.screen === SCREEN.PROGRAMME) {
    drawProgramme(ctx, scene.season, { difficultyIndex: scene.season.difficultyIndex });
    return;
  }
  renderer.draw(scene.state, shotUi(scene.state));
  if (scene.screen === SCREEN.FULLTIME) drawFullTime(ctx, scene.state, scene.season, {});
  else drawMatchHud(ctx, scene.state);
}

function runShot(name) {
  const scene = stageShot(name, bootSeed);
  window.__shotReport = scene.report;
  let painted = 0;
  function paint() {
    drawShotScene(scene);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function loadSeason() {
  try {
    const saved = parseSave(window.localStorage.getItem(SAVE_KEY) ?? '');
    if (saved) return saved;
  } catch {
    // Storage may be unavailable: the season then lives for this visit only.
  }
  return createSeason({ seed: bootSeed, difficultyIndex: 1 });
}

function saveSeason(season) {
  try {
    window.localStorage.setItem(SAVE_KEY, serializeSeason(season));
  } catch {
    // A full or blocked store never stops the match.
  }
}

function runGame() {
  const input = createInputState();
  let season = loadSeason();
  let screen = SCREEN.PROGRAMME;
  let matchState = null;
  let currentFixture = null;
  let cupMode = false;
  let exhibition = false;
  let resultRecorded = false;
  let matchSeed = bootSeed;
  let accumulator = 0;
  let last = performance.now();

  announce('Tideline Derby programme. Press Enter to play the next fixture.');

  function startMatch() {
    if (season.finished) {
      season = createSeason({ seed: season.seed + 1, difficultyIndex: season.difficultyIndex });
      saveSeason(season);
    }
    currentFixture = nextFixture(season);
    cupMode = !currentFixture;
    const opponent = currentFixture
      ? (currentFixture.home === season.playerClub ? currentFixture.away : currentFixture.home)
      : cupOpponent(season);
    const pitchIndex = currentFixture ? fixturePitchIndex(currentFixture) : 0;
    matchSeed += 1;
    matchState = createMatch({
      seed: season.seed * 1000 + matchSeed,
      homeIndex: season.playerClub,
      awayIndex: opponent,
      pitchIndex,
      difficultyIndex: season.difficultyIndex,
      cup: cupMode,
    });
    exhibition = false;
    resultRecorded = false;
    accumulator = 0;
    screen = SCREEN.PLAY;
    sound.whistle();
    announce(`Kickoff against ${CLUBS[opponent].name}. ${clockText(matchState)}.`);
  }

  function recordMatchResult() {
    if (!matchState || resultRecorded || exhibition) return;
    resultRecorded = true;
    const state = matchState;
    if (cupMode) {
      season.cup.opponent = state.teams[1].club ? CLUBS.indexOf(state.teams[1].club) : cupOpponent(season);
      season.cup.played = true;
      season.cup.homeGoals = state.score[0];
      season.cup.awayGoals = state.score[1];
      season.cup.winner = state.winner;
      season.cup.scorers = state.scorers;
      recordResult(season, { home: season.playerClub, away: season.cup.opponent, played: false, homeGoals: 0, awayGoals: 0, scorers: [] }, {
        homeGoals: state.score[0], awayGoals: state.score[1], scorers: state.scorers, stats: state.stats, winner: state.winner,
      });
      if (state.winner === 0) season.agg.cupWins += 1;
      if (seasonTable(season)[0].clubIndex === season.playerClub) season.agg.titles += 1;
      season.finished = true;
    } else if (currentFixture) {
      const playerHome = currentFixture.home === season.playerClub;
      const result = playerHome
        ? { homeGoals: state.score[0], awayGoals: state.score[1], scorers: state.scorers, stats: state.stats, winner: state.winner }
        : {
          homeGoals: state.score[1], awayGoals: state.score[0],
          scorers: state.scorers.map((scorer) => ({ ...scorer, team: 1 - scorer.team })),
          stats: [state.stats[1], state.stats[0]],
          winner: state.winner === null || state.winner === 'shared' ? state.winner : 1 - state.winner,
        };
      recordResult(season, currentFixture, result);
      for (const other of season.fixtures) {
        if (other.round !== currentFixture.round || other.played) continue;
        const simulated = simulateMatch(season.seed * 1000 + other.round * 37 + other.home * 11 + other.away * 5, other.home, other.away, fixturePitchIndex(other), season.difficultyIndex);
        recordResult(season, other, simulated);
      }
    }
    saveSeason(season);
  }

  function handleAction(action, point) {
    if (action === ACTION.MUTE) {
      const muted = sound.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    if (action === 'pointer-down' && point) {
      if (screen === SCREEN.PROGRAMME) {
        const id = hitButton(point.x, point.y, programmeButtons());
        if (id === 'play') startMatch();
        else if (id?.startsWith('difficulty-')) {
          season.difficultyIndex = Number.parseInt(id.slice('difficulty-'.length), 10);
          saveSeason(season);
          sound.tick();
        }
      } else if (screen === SCREEN.FULLTIME) {
        const id = hitButton(point.x, point.y, fulltimeButtons(season));
        if (id === 'next') {
          screen = SCREEN.PROGRAMME;
          announce('Back to the programme.');
        } else if (id === 'rematch') rematch();
      } else if (screen === SCREEN.PLAY && matchState) {
        let best = null;
        let bestDistance = PRESS_TRIGGER;
        for (const player of matchState.teams[0].players) {
          if (player.role === 'GK') continue;
          const distance = Math.hypot(player.x - point.x, player.y - point.y);
          if (distance < bestDistance) {
            bestDistance = distance;
            best = player;
          }
        }
        if (best) matchState.controlled = best.index;
      }
      return;
    }
    if (screen === SCREEN.PROGRAMME) {
      if (action === ACTION.CONFIRM) startMatch();
    } else if (screen === SCREEN.PLAY) {
      if (action === ACTION.PAUSE) {
        screen = SCREEN.PAUSED;
        announce('Paused.');
      }
    } else if (screen === SCREEN.PAUSED) {
      if (action === ACTION.PAUSE || action === ACTION.CONFIRM) {
        screen = SCREEN.PLAY;
        announce('Playing.');
      }
    } else if (screen === SCREEN.FULLTIME) {
      if (action === ACTION.CONFIRM) {
        screen = SCREEN.PROGRAMME;
        announce('Back to the programme.');
      } else if (action === ACTION.RESTART) rematch();
    }
  }

  function rematch() {
    if (!matchState) return;
    const opponent = CLUBS.indexOf(matchState.teams[1].club);
    matchSeed += 1;
    matchState = createMatch({
      seed: season.seed * 1000 + matchSeed,
      homeIndex: season.playerClub,
      awayIndex: opponent,
      pitchIndex: PITCHES.indexOf(matchState.pitch),
      difficultyIndex: season.difficultyIndex,
      cup: cupMode,
    });
    exhibition = true;
    resultRecorded = true;
    accumulator = 0;
    screen = SCREEN.PLAY;
    announce('Exhibition rematch: the league result already stands.');
  }

  bindInput(canvas, input, handleAction);
  canvas.focus();
  window.__tideline = {
    screen: () => screen,
    matchPhase: () => matchState?.phase ?? null,
    score: () => (matchState ? [...matchState.score] : null),
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN.PLAY) {
      screen = SCREEN.PAUSED;
      announce('Paused.');
    }
  });

  function playSounds(events) {
    for (const event of events) {
      if (event.includes('goal team')) sound.goal();
      else if (event.includes('post')) sound.post();
      else if (event.includes('save')) sound.save();
      else if (event.includes('shot')) sound.kick();
      else if (event.includes('pass')) sound.pass();
      else if (event.includes('foul') || event.includes('halftime')) sound.whistle();
      else if (event.includes('move')) {
        const move = moveById(event.split(' ')[2]);
        if (move) announce(`${move.name}. Shape ${matchState.shape[0].value} of 5.`);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameSeconds = clampFrameSeconds(Math.min((now - last) / 1000, MAX_FRAME));
    last = now;

    if (screen === SCREEN.PROGRAMME && input.difficultyPick !== null) {
      season.difficultyIndex = input.difficultyPick;
      input.difficultyPick = null;
      saveSeason(season);
    }

    if (screen === SCREEN.PLAY && matchState) {
      accumulator += frameSeconds;
      while (accumulator >= MATCH.step && screen === SCREEN.PLAY) {
        const intent = intentFromInput(input, matchState);
        const events = stepMatch(matchState, intent);
        playSounds(events);
        stepCrowd(crowd, matchState);
        accumulator -= MATCH.step;
        if (matchState.phase === 'fulltime') {
          recordMatchResult();
          screen = SCREEN.FULLTIME;
          sound.whistle();
          announce(`Full time ${matchState.score[0]} to ${matchState.score[1]}. Feats ${featCount(season.agg)} of ${FEATS.length}. Team stamina ${Math.round(teamStamina(matchState.teams[0].players))}.`);
          break;
        }
      }
    } else {
      accumulator = 0;
    }

    if (screen === SCREEN.PROGRAMME) {
      drawProgramme(ctx, season, { difficultyIndex: season.difficultyIndex });
    } else if (matchState) {
      renderer.draw(matchState, {
        showAim: matchState.ball.owner?.team === 0,
        aimX: input.pointer.x,
        aimY: input.pointer.y,
      });
      if (screen === SCREEN.FULLTIME) drawFullTime(ctx, matchState, season, {});
      else drawMatchHud(ctx, matchState);
      if (screen === SCREEN.PAUSED) drawPaused(ctx);
    }
  }

  requestAnimationFrame(frame);
}

if (shotName) runShot(shotName);
else runGame();
