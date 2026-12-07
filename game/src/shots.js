// Screenshot staging: autopilot plays the real simulation to each frame, scores are never written.
import { ballSpeed } from './ball.js';
import { ONE_TOUCH_MAX_HOLD, PITCH } from './config.js';
import { pressTrapFor } from './ai.js';
import { chainMatchesTriangle, triangleFor } from './moves.js';
import { stepCrowdZones, zoneEruption } from './crowd.js';
import { CLUBS } from './clubs.js';
import { PITCHES } from './pitches.js';
import { createMatch, minuteOf, stepMatch } from './match.js';
import { createSeason, nextFixture, playRound, recordResult, seasonTable, simulateMatch } from './league.js';
import { SCREEN } from './render.js';

export function coverScore(state) {
  const ball = state.ball;
  if (state.phase !== 'play' || ball.owner || !ball.passTarget || !ball.passFrom) return -1;
  if (ball.passFrom.team !== 0) return -1;
  if (ballSpeed(ball) < 220) return -1;
  const triangle = triangleFor(state, 0);
  if (!triangle) return -1;
  if (!triangle.players.includes(ball.passFrom) || !triangle.players.includes(ball.passTarget)) return -1;
  if (!chainMatchesTriangle(state.tracker, triangle)) return -1;
  if (!pressTrapFor(state, 1)) return -1;
  if (!ball.passMeta || ball.passMeta.holdSeconds > ONE_TOUCH_MAX_HOLD) return -1;
  const shape = state.shape[0].value;
  const bannerLive = Boolean(state.banner && state.banner.untilTick > state.tick);
  if (shape < 4 || !bannerLive) return -1;
  const minute = minuteOf(state);
  if (minute < 55 || minute > 75) return -1;
  const [home, away] = state.score;
  if (home + away < 2 || home + away > 5) return -1;
  let nearest = Infinity;
  for (const side of state.teams) {
    for (const player of side.players) {
      nearest = Math.min(nearest, Math.hypot(player.x - ball.x, player.y - ball.y));
    }
  }
  const toTarget = Math.hypot(ball.passTarget.x - ball.x, ball.passTarget.y - ball.y);
  const fromPasser = Math.hypot(ball.passFrom.x - ball.x, ball.passFrom.y - ball.y);
  if (nearest < 55 || toTarget < 70 || toTarget > 300 || fromPasser < 45) return -1;
  if (ball.x < 180 || ball.x > 1100 || ball.y < 150 || ball.y > 570) return -1;
  let score = shape * 10 + nearest;
  if (home === 2 && away === 1) score += 60;
  else score += 35;
  if (minute >= 58 && minute <= 74) score += 25;
  if (state.banner.moveId === 'brinepool-triangle') score += 40;
  if (ball.passTarget.x > ball.x) score += 15;
  if (ball.x >= 520) score += 25;
  if (ball.z >= 8) score += 10;
  return score;
}

function runToTick(seed, targetTick) {
  const state = createMatch({ seed, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  while (state.tick < targetTick && state.phase !== 'fulltime') stepMatch(state, null);
  return state;
}

function stageCover(seed) {
  const probe = createMatch({ seed, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  let bestTick = -1;
  let bestScore = -1;
  while (probe.phase !== 'fulltime') {
    stepMatch(probe, null);
    const score = coverScore(probe);
    if (score > bestScore) {
      bestScore = score;
      bestTick = probe.tick;
    }
  }
  const state = runToTick(seed, Math.max(bestTick, 0));
  return {
    screen: SCREEN.PLAY,
    state,
    season: null,
    report: {
      scoreLine: `${state.score[0]}-${state.score[1]}`,
      minute: minuteOf(state),
      midPass: state.ball.owner === null && Boolean(state.ball.passTarget),
      banner: Boolean(state.banner && state.banner.untilTick > state.tick),
      bannerMove: state.banner?.moveId ?? null,
      shape: state.ball.passFrom ? state.shape[state.ball.passFrom.team].value : 0,
      triangle: Boolean(triangleFor(state, 0) && chainMatchesTriangle(state.tracker, triangleFor(state, 0))),
      trap: Boolean(pressTrapFor(state, 1)),
      oneTouch: Boolean(state.ball.passMeta && state.ball.passMeta.holdSeconds <= ONE_TOUCH_MAX_HOLD),
      tickScore: bestScore,
    },
  };
}

export function goalScore(state) {
  const goal = state.lastGoal;
  if (!goal || goal.team !== 0) return -1;
  if (goal.beatenBy !== 'height' && goal.beatenBy !== 'reach') return -1;
  const ball = state.ball;
  if (ball.z < 34) return -1;
  if ((goal.fromX ?? 0) < 880) return -1;
  const toTopPost = Math.abs(ball.y - PITCH.mouthY0);
  const toBottomPost = Math.abs(ball.y - PITCH.mouthY1);
  const cornerGap = Math.min(toTopPost, toBottomPost);
  if (cornerGap > 30) return -1;
  const atCapture = { ...state, tick: goal.tick + 6 };
  stepCrowdZones(atCapture);
  if (zoneEruption(atCapture, 'lantern-end') < 0.8) return -1;
  if (zoneEruption(atCapture, 'harbour-end') > 0.2) return -1;
  let score = ball.z * 2 - cornerGap + (goal.apexPx ?? 0);
  if (state.score[0] + state.score[1] <= 5) score += 20;
  if (goal.minute >= 15 && goal.minute <= 85) score += 10;
  return score;
}

function stageGoal(seed) {
  const probe = createMatch({ seed, homeIndex: 0, awayIndex: 1, pitchIndex: 0, difficultyIndex: 1 });
  let targetTick = -1;
  let bestScore = -1;
  let fallbackTick = -1;
  while (probe.phase !== 'fulltime') {
    stepMatch(probe, null);
    if (probe.phase === 'goal' && probe.lastGoal && probe.lastGoal.tick === probe.tick) {
      if (fallbackTick < 0 && probe.lastGoal.rising) fallbackTick = probe.lastGoal.tick + 6;
      const score = goalScore(probe);
      if (score > bestScore) {
        bestScore = score;
        targetTick = probe.lastGoal.tick + 6;
      }
    }
  }
  const tick = targetTick >= 0 ? targetTick : fallbackTick;
  const state = runToTick(seed, Math.max(tick, 0));
  return {
    screen: SCREEN.PLAY,
    state,
    season: null,
    report: {
      rising: Boolean(state.lastGoal?.rising),
      arc: bestScore >= 0,
      beatenBy: state.lastGoal?.beatenBy ?? null,
      apexPx: state.lastGoal?.apexPx ?? 0,
      fromX: state.lastGoal?.fromX ?? null,
      lantern: zoneEruption(state, 'lantern-end'),
      harbour: zoneEruption(state, 'harbour-end'),
      scorer: state.lastGoal?.scorerName ?? null,
      scoreLine: `${state.score[0]}-${state.score[1]}`,
    },
  };
}

function stageLeague(seed) {
  const season = createSeason({ seed, difficultyIndex: 1 });
  playRound(season, 1);
  playRound(season, 2);
  playRound(season, 3);
  const tablePlayed = seasonTable(season).reduce((sum, row) => sum + row.p, 0);
  return {
    screen: SCREEN.PROGRAMME,
    state: null,
    season,
    report: { fixturesPlayed: season.fixtures.filter((f) => f.played).length, tablePlayed },
  };
}

function fixturePitchIndex(fixture) {
  const pitchId = CLUBS[fixture.home].homePitch;
  return Math.max(0, PITCHES.findIndex((pitch) => pitch.id === pitchId));
}

function mapPlayerResult(fixture, season, state) {
  const playerHome = fixture.home === season.playerClub;
  if (playerHome) {
    return { homeGoals: state.score[0], awayGoals: state.score[1], scorers: state.scorers, stats: state.stats, winner: state.winner };
  }
  return {
    homeGoals: state.score[1],
    awayGoals: state.score[0],
    scorers: state.scorers.map((scorer) => ({ ...scorer, team: 1 - scorer.team })),
    stats: [state.stats[1], state.stats[0]],
    winner: state.winner === null || state.winner === 'shared' ? state.winner : 1 - state.winner,
  };
}

function stageFulltime(seed) {
  const season = createSeason({ seed, difficultyIndex: 1 });
  playRound(season, 1);
  playRound(season, 2);
  const fixture = nextFixture(season);
  const opponent = fixture.home === season.playerClub ? fixture.away : fixture.home;
  const state = createMatch({ seed: seed * 31 + 7, homeIndex: season.playerClub, awayIndex: opponent, pitchIndex: fixturePitchIndex(fixture), difficultyIndex: 1 });
  while (state.phase !== 'fulltime') stepMatch(state, null);
  recordResult(season, fixture, mapPlayerResult(fixture, season, state));
  for (const other of season.fixtures) {
    if (other.round !== fixture.round || other.played) continue;
    const result = simulateMatch(seed * 1000 + other.round * 37 + other.home * 11 + other.away * 5, other.home, other.away, fixturePitchIndex(other), 1);
    recordResult(season, other, result);
  }
  return {
    screen: SCREEN.FULLTIME,
    state,
    season,
    report: {
      scoreLine: `${state.score[0]}-${state.score[1]}`,
      margin: Math.abs(state.score[0] - state.score[1]),
      distinctMoves: Object.keys(state.stats[0].moves).length,
      shotLog: state.stats[0].shotLog.length + state.stats[1].shotLog.length,
    },
  };
}

export function stageShot(name, seed) {
  const safeSeed = Number.isInteger(seed) ? seed : 1;
  if (name === 'cover') return stageCover(safeSeed);
  if (name === 'goal') return stageGoal(safeSeed);
  if (name === 'fulltime') return stageFulltime(safeSeed);
  return stageLeague(safeSeed);
}
