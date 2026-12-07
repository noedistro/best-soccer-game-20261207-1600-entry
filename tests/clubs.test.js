import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLUBS, colourDistance, hueDegrees, totalNamedPlayers } from '../game/src/clubs.js';
import { PITCHES } from '../game/src/pitches.js';

const FAMOUS = ['Lionel Messi', 'Cristiano Ronaldo', 'Kylian Mbappe', 'Erling Haaland', 'Neymar Junior', 'Mohamed Salah', 'Kevin De Bruyne', 'Harry Kane', 'Luka Modric', 'Virgil van Dijk'];

test('eight clubs with unique names and shorts', () => {
  assert.equal(CLUBS.length, 8);
  assert.equal(new Set(CLUBS.map((c) => c.name)).size, 8);
  assert.equal(new Set(CLUBS.map((c) => c.short)).size, 8);
  assert.equal(new Set(CLUBS.map((c) => c.id)).size, 8);
});

test('88 named players, eleven per club, unique and invented', () => {
  assert.equal(totalNamedPlayers(), 88);
  const all = [];
  for (const club of CLUBS) {
    assert.equal(club.players.length, 11, club.name);
    assert.equal(new Set(club.players).size, 11, `${club.name} squad unique`);
    for (const name of club.players) {
      assert.ok(name.includes(' '), `${name} is a full name`);
      assert.ok(!FAMOUS.includes(name), `${name} is not a famous real footballer`);
      all.push(name);
    }
  }
  assert.equal(new Set(all).size, 88, 'every name distinct across the league');
});

test('ratings in range, formations field ten outfield players, home pitches exist', () => {
  const pitchIds = new Set(PITCHES.map((p) => p.id));
  for (const club of CLUBS) {
    for (const key of ['pace', 'press', 'finish']) {
      assert.ok(club.ratings[key] >= 1 && club.ratings[key] <= 5, `${club.name} ${key}`);
    }
    const outfield = club.formation.split('-').reduce((sum, part) => sum + Number.parseInt(part, 10), 0);
    assert.equal(outfield, 10, `${club.name} formation ${club.formation}`);
    assert.ok(pitchIds.has(club.homePitch), `${club.name} home pitch`);
    assert.ok(['hoops', 'sash', 'stripes', 'halves', 'plain', 'quarters'].includes(club.pattern));
  }
});

test('kits are pairwise distinguishable and no opponent wears Tideline teal', () => {
  const tideline = CLUBS[0];
  assert.ok(hueDegrees(tideline.base) >= 150 && hueDegrees(tideline.base) <= 205, 'Tideline is the teal club');
  for (let i = 0; i < CLUBS.length; i += 1) {
    for (let j = i + 1; j < CLUBS.length; j += 1) {
      const distance = colourDistance(CLUBS[i].base, CLUBS[j].base);
      assert.ok(distance > 55, `${CLUBS[i].name} vs ${CLUBS[j].name} distance ${distance.toFixed(1)}`);
    }
  }
  for (const club of CLUBS.slice(1)) {
    const hue = hueDegrees(club.base);
    assert.ok(hue < 150 || hue > 205, `${club.name} hue ${hue.toFixed(0)} stays out of the teal family`);
  }
});
