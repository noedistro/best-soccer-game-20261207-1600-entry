import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { buildLeagueTable, createSeason, cupOpponent, nextFixture, parseSave, playCupFinal, playRound, seasonTable, serializeSeason, simulateMatch } from '../game/src/league.js';

test('season has seven player fixtures, one against each other club', () => {
  const season = createSeason({ seed: 4 });
  assert.equal(season.fixtures.length, 28);
  const playerFixtures = season.fixtures.filter((f) => f.home === 0 || f.away === 0);
  assert.equal(playerFixtures.length, 7);
  const opponents = playerFixtures.map((f) => (f.home === 0 ? f.away : f.home)).sort();
  assert.deepEqual(opponents, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(nextFixture(season).round, 1);
});

test('table arithmetic: points, goal difference and ordering', () => {
  const fixtures = [
    { home: 0, away: 1, played: true, homeGoals: 3, awayGoals: 1 },
    { home: 2, away: 0, played: true, homeGoals: 1, awayGoals: 1 },
    { home: 1, away: 2, played: true, homeGoals: 0, awayGoals: 2 },
    { home: 3, away: 4, played: false, homeGoals: 0, awayGoals: 0 },
  ];
  const table = buildLeagueTable(fixtures);
  const tideline = table.find((row) => row.clubIndex === 0);
  assert.deepEqual(
    { p: tideline.p, w: tideline.w, d: tideline.d, l: tideline.l, gf: tideline.gf, ga: tideline.ga, gd: tideline.gd, pts: tideline.pts },
    { p: 2, w: 1, d: 1, l: 0, gf: 4, ga: 2, gd: 2, pts: 4 },
  );
  assert.equal(table[0].pts, 4);
  assert.equal(table.find((row) => row.clubIndex === 3).p, 0, 'unplayed fixtures do not count');
  const playedSum = table.reduce((sum, row) => sum + row.p, 0);
  assert.equal(playedSum, 6, 'three played fixtures count twice');
});

test('AI versus AI season sim is deterministic for the same seed', () => {
  const a = simulateMatch(123, 0, 2, 0, 1);
  const b = simulateMatch(123, 0, 2, 0, 1);
  assert.equal(a.homeGoals, b.homeGoals);
  assert.equal(a.awayGoals, b.awayGoals);
  assert.deepEqual(a.scorers, b.scorers);

  const seasonA = createSeason({ seed: 8 });
  const seasonB = createSeason({ seed: 8 });
  playRound(seasonA, 1);
  playRound(seasonB, 1);
  const hash = (season) => createHash('sha256').update(JSON.stringify(seasonTable(season).map((r) => [r.clubIndex, r.pts, r.gd]))).digest('hex');
  assert.equal(hash(seasonA), hash(seasonB));
  const played = seasonA.fixtures.filter((f) => f.played).length;
  assert.equal(played, 4, 'one round plays four fixtures');
  assert.equal(seasonA.agg.matches, 1, 'player aggregates count the player fixture');
});

test('cup final pairs the player with the top other club and finishes the season', () => {
  const season = createSeason({ seed: 6 });
  for (let round = 1; round <= 7; round += 1) playRound(season, round);
  assert.equal(nextFixture(season), null);
  const opponent = cupOpponent(season);
  assert.notEqual(opponent, season.playerClub);
  const table = seasonTable(season);
  const topOther = table.find((row) => row.clubIndex !== season.playerClub);
  assert.equal(opponent, topOther.clubIndex);
  playCupFinal(season);
  assert.equal(season.finished, true);
  assert.equal(season.cup.played, true);
  if (season.cup.winner === 0) assert.equal(season.agg.cupWins, 1);
  if (table[0].clubIndex === season.playerClub) assert.equal(season.agg.titles, 1);
});

test('save parsing survives garbage and round-trips a real season', () => {
  assert.equal(parseSave('garbage'), null);
  assert.equal(parseSave('{"fixtures":[]}'), null);
  assert.equal(parseSave('{"fixtures":['), null);
  assert.equal(parseSave('null'), null);
  assert.equal(parseSave('42'), null);
  const season = createSeason({ seed: 2 });
  playRound(season, 1);
  const restored = parseSave(serializeSeason(season));
  assert.ok(restored);
  assert.deepEqual(seasonTable(restored).map((r) => r.pts), seasonTable(season).map((r) => r.pts));
  assert.equal(restored.agg.matches, season.agg.matches);
});
