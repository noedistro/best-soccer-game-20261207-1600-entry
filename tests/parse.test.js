import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const srcDir = new URL('../game/src/', import.meta.url).pathname;

test('every game module parses as an ES module', () => {
  const files = readdirSync(srcDir).filter((name) => name.endsWith('.js'));
  assert.equal(files.length, 19, 'nineteen one-job modules');
  for (const file of files) {
    execFileSync(process.execPath, ['--check', join(srcDir, file)], { stdio: 'pipe' });
  }
});

test('browser-free modules import cleanly in Node', async () => {
  const modules = ['config.js', 'clubs.js', 'pitches.js', 'feats.js', 'random.js', 'ball.js', 'stamina.js', 'moves.js', 'ai.js', 'arcshot.js', 'match.js', 'league.js', 'input.js', 'sound.js', 'crowd.js', 'render.js', 'hud.js', 'shots.js'];
  for (const file of modules) {
    const loaded = await import(`../game/src/${file}`);
    assert.ok(Object.keys(loaded).length > 0, `${file} exports something`);
  }
});
