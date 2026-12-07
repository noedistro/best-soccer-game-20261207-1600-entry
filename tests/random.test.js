import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRandom, parseSeed } from '../game/src/random.js';

test('same seed gives identical sequence', () => {
  const a = createRandom(42);
  const b = createRandom(42);
  const seqA = Array.from({ length: 1000 }, () => a.next());
  const seqB = Array.from({ length: 1000 }, () => b.next());
  assert.deepEqual(seqA, seqB);
});

test('different seeds diverge and outputs stay in [0,1)', () => {
  const a = createRandom(1);
  const b = createRandom(2);
  let differ = false;
  for (let i = 0; i < 200; i += 1) {
    const x = a.next();
    const y = b.next();
    assert.ok(x >= 0 && x < 1, `x ${x} out of range`);
    assert.ok(y >= 0 && y < 1, `y ${y} out of range`);
    if (x !== y) differ = true;
  }
  assert.ok(differ);
});

test('extreme seeds produce valid streams', () => {
  for (const seed of [0, -1, 2147483647, 4294967296, 4294967301, -99999]) {
    const rng = createRandom(seed);
    for (let i = 0; i < 50; i += 1) {
      const v = rng.next();
      assert.ok(Number.isFinite(v) && v >= 0 && v < 1, `seed ${seed} gave ${v}`);
    }
  }
});

test('int helper respects inclusive bounds', () => {
  const rng = createRandom(7);
  for (let i = 0; i < 500; i += 1) {
    const v = rng.int(6);
    assert.ok(Number.isInteger(v) && v >= 0 && v < 6);
  }
  const rng2 = createRandom(7);
  for (let i = 0; i < 200; i += 1) {
    const v = rng2.range(10, 20);
    assert.ok(v >= 10 && v < 20);
  }
});

test('parseSeed handles empty, text, fractional and huge input', () => {
  assert.equal(parseSeed('', 99), 99);
  assert.equal(parseSeed('abc', 99), 99);
  assert.equal(parseSeed(null, 99), 99);
  assert.equal(parseSeed(undefined, 99), 99);
  assert.equal(parseSeed('1.5', 99), 1);
  assert.equal(parseSeed('-3', 99), -3);
  assert.equal(parseSeed('123456789012', 99), 123456789012);
});
