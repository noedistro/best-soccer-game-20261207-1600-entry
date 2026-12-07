import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PITCHES, pitchById, pitchEffectText } from '../game/src/pitches.js';

test('six pitches with unique names and ids', () => {
  assert.equal(PITCHES.length, 6);
  assert.equal(new Set(PITCHES.map((p) => p.name)).size, 6);
  assert.equal(new Set(PITCHES.map((p) => p.id)).size, 6);
});

test('surface modifiers match the programme text values', () => {
  const wet = pitchById('saltmarsh-flat');
  assert.equal(wet.frictionScale, 0.8);
  assert.ok(pitchEffectText(wet).includes('-20%'), pitchEffectText(wet));

  const mud = pitchById('ironquay-yard');
  assert.equal(mud.staminaScale, 1.15);
  assert.ok(pitchEffectText(mud).includes('+15%'), pitchEffectText(mud));

  const cage = pitchById('rooftop-cage');
  assert.equal(cage.boards, true);
  assert.ok(pitchEffectText(cage).includes('boards'));

  const home = pitchById('harbour-floodlights');
  assert.equal(home.frictionScale, 1);
  assert.equal(home.staminaScale, 1);
  assert.ok(pitchEffectText(home).includes('balanced'));
});

test('boards exist only on the rooftop cage', () => {
  for (const pitch of PITCHES) {
    assert.equal(pitch.boards, pitch.id === 'rooftop-cage', pitch.name);
  }
});

test('every pitch states an effect and carries a palette', () => {
  for (const pitch of PITCHES) {
    assert.ok(pitchEffectText(pitch).length > 3, pitch.name);
    assert.ok(pitch.note.length > 5, pitch.name);
    for (const key of ['grassA', 'grassB', 'line', 'surround']) {
      assert.match(pitch[key], /^#[0-9a-f]{6}$/i, `${pitch.name} ${key}`);
    }
  }
});
