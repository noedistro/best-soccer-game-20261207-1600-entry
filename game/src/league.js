// League season: seven fixtures plus a cup final, table computed by the same match engine.
import { CLUBS } from './clubs.js';
import { createAggregates } from './feats.js';
import { createMatch, stepMatch } from './match.js';
import { pitchById } from './pitches.js';

export function buildLeagueTable(fixtures) {
  const rows = CLUBS.map((club, index) => ({ clubIndex: index, club, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0 }));
  for (const fixture of fixtures) {
    if (!fixture.played) continue;
    const home = rows[fixture.home];
    const away = rows[fixture.away];
    home.p += 1; away.p += 1;
    home.gf += fixture.homeGoals; home.ga += fixture.awayGoals;
    away.gf += fixture.awayGoals; away.ga += fixture.homeGoals;
    if (fixture.homeGoals > fixture.awayGoals) {
      home.w += 1; away.l += 1; home.pts += 3;
    } else if (fixture.homeGoals < fixture.awayGoals) {
      away.w += 1; home.l += 1; away.pts += 3;
    } else {
      home.d += 1; away.d += 1; home.pts += 1; away.pts += 1;
    }
  }
  for (const row of rows) row.gd = row.gf - row.ga;
  return rows.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.club.name.localeCompare(b.club.name));
}

export function createSeason(opts = {}) {
  const playerClub = opts.playerClub ?? 0;
  const others = CLUBS.map((_, index) => index).filter((index) => index !== playerClub);
  const fixtures = [];
  for (let round = 0; round < 7; round += 1) {
    const opponent = others[round];
    const playerHome = round % 2 === 0;
    fixtures.push({
      round: round + 1,
      home: playerHome ? playerClub : opponent,
      away: playerHome ? opponent : playerClub,
      played: false, homeGoals: 0, awayGoals: 0, scorers: [],
    });
    const rest = others.filter((index) => index !== opponent);
    const rotated = rest.map((_, i) => rest[(i + round) % rest.length]);
    for (let pair = 0; pair < 3; pair += 1) {
      fixtures.push({
        round: round + 1,
        home: rotated[pair * 2],
        away: rotated[pair * 2 + 1],
        played: false, homeGoals: 0, awayGoals: 0, scorers: [],
      });
    }
  }
  return {
    seed: opts.seed ?? 1,
    playerClub,
    difficultyIndex: opts.difficultyIndex ?? 1,
    fixtures,
    agg: createAggregates(),
    cup: { opponent: null, played: false, homeGoals: 0, awayGoals: 0, winner: null },
    finished: false,
  };
}

export function seasonTable(season) { return buildLeagueTable(season.fixtures); }

export function nextFixture(season) {
  return season.fixtures.find((fixture) => !fixture.played && (fixture.home === season.playerClub || fixture.away === season.playerClub)) ?? null;
}

export function cupOpponent(season) {
  const table = seasonTable(season);
  const topOther = table.find((row) => row.clubIndex !== season.playerClub);
  return topOther ? topOther.clubIndex : 1;
}

export function simulateMatch(seed, homeIndex, awayIndex, pitchIndex, difficultyIndex, cup = false) {
  const state = createMatch({ seed, homeIndex, awayIndex, pitchIndex, difficultyIndex, cup });
  let ticks = 0;
  while (state.phase !== 'fulltime' && ticks < 30000) {
    stepMatch(state, null);
    ticks += 1;
  }
  return {
    homeGoals: state.score[0],
    awayGoals: state.score[1],
    scorers: state.scorers,
    stats: state.stats,
    winner: state.winner,
    state,
  };
}

export function fixturePitchIndex(fixture) {
  const homeClub = CLUBS[fixture.home];
  const pitch = pitchById(homeClub.homePitch);
  return Math.max(0, ['harbour-floodlights', 'market-square', 'rooftop-cage', 'saltmarsh-flat', 'lantern-pier', 'ironquay-yard'].indexOf(pitch.id));
}

// A played player match mapped into fixture home/away terms for recordResult.
export function playerResultFor(fixture, playerClub, state) {
  if (fixture.home === playerClub) {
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

export function recordResult(season, fixture, result) {
  fixture.played = true;
  fixture.homeGoals = result.homeGoals;
  fixture.awayGoals = result.awayGoals;
  fixture.scorers = result.scorers ?? [];
  const playerIsHome = fixture.home === season.playerClub;
  const playerIsAway = fixture.away === season.playerClub;
  if (!playerIsHome && !playerIsAway) return;
  const team = playerIsHome ? 0 : 1;
  const stats = result.stats?.[team];
  const goalsFor = team === 0 ? result.homeGoals : result.awayGoals;
  const goalsAgainst = team === 0 ? result.awayGoals : result.homeGoals;
  const agg = season.agg;
  agg.matches += 1;
  agg.goals += goalsFor;
  if (goalsFor > goalsAgainst) agg.wins += 1;
  if (goalsAgainst === 0) agg.cleanSheets += 1;
  if (stats) {
    agg.tackles += stats.tackles;
    agg.moves += stats.movesCount;
    agg.passesDone += stats.passesDone;
    agg.shotsOnTarget += stats.onTarget;
    agg.pressesWon += stats.tackles;
    for (const [moveId, count] of Object.entries(stats.moves)) {
      agg.moveCounts[moveId] = (agg.moveCounts[moveId] ?? 0) + count;
    }
  }
  const scorerCounts = {};
  for (const scorer of fixture.scorers) {
    if (scorer.team === team) scorerCounts[scorer.name] = (scorerCounts[scorer.name] ?? 0) + 1;
  }
  if (Object.values(scorerCounts).some((count) => count >= 3)) agg.hatTricks += 1;
  let trailed = false;
  let running = [0, 0];
  for (const scorer of fixture.scorers) {
    running[scorer.team] += 1;
    if (running[team] < running[1 - team]) trailed = true;
  }
  if (trailed && goalsFor > goalsAgainst) agg.comebacks += 1;
}

export function playRound(season, round) {
  for (const fixture of season.fixtures) {
    if (fixture.round !== round || fixture.played) continue;
    const seed = season.seed * 1000 + fixture.round * 37 + fixture.home * 11 + fixture.away * 5;
    const result = simulateMatch(seed, fixture.home, fixture.away, fixturePitchIndex(fixture), season.difficultyIndex);
    recordResult(season, fixture, result);
  }
}

export function playCupFinal(season) {
  const opponent = cupOpponent(season);
  season.cup.opponent = opponent;
  const seed = season.seed * 7919 + 13;
  const result = simulateMatch(seed, season.playerClub, opponent, 0, season.difficultyIndex, true);
  season.cup.played = true;
  season.cup.homeGoals = result.homeGoals;
  season.cup.awayGoals = result.awayGoals;
  season.cup.winner = result.winner;
  season.cup.scorers = result.scorers;
  recordResult(season, { home: season.playerClub, away: opponent, played: false, homeGoals: 0, awayGoals: 0, scorers: [] }, result);
  if (result.winner === 0) season.agg.cupWins += 1;
  const table = seasonTable(season);
  if (table[0].clubIndex === season.playerClub) season.agg.titles += 1;
  season.finished = true;
  return result;
}

export function serializeSeason(season) {
  return JSON.stringify({
    seed: season.seed,
    playerClub: season.playerClub,
    difficultyIndex: season.difficultyIndex,
    fixtures: season.fixtures,
    agg: season.agg,
    cup: season.cup,
    finished: season.finished,
  });
}

export function parseSave(text) {
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object') return null;
    if (!Array.isArray(data.fixtures) || data.fixtures.length !== 28) return null;
    if (!data.agg || typeof data.agg !== 'object' || typeof data.agg.moveCounts !== 'object') return null;
    if (!Number.isInteger(data.playerClub) || data.playerClub < 0 || data.playerClub >= CLUBS.length) return null;
    for (const fixture of data.fixtures) {
      if (!Number.isInteger(fixture.home) || !Number.isInteger(fixture.away)) return null;
    }
    return {
      seed: Number.isInteger(data.seed) ? data.seed : 1,
      playerClub: data.playerClub,
      difficultyIndex: [0, 1, 2].includes(data.difficultyIndex) ? data.difficultyIndex : 1,
      fixtures: data.fixtures,
      agg: { ...createAggregates(), ...data.agg },
      cup: data.cup && typeof data.cup === 'object' ? data.cup : { opponent: null, played: false, homeGoals: 0, awayGoals: 0, winner: null },
      finished: Boolean(data.finished),
    };
  } catch {
    return null;
  }
}
