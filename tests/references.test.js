import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const gameDir = new URL('../game/', import.meta.url).pathname;
const repoDir = new URL('../', import.meta.url).pathname;

function gameFiles(dir = gameDir, prefix = '') {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...gameFiles(path, rel));
    else found.push({ path, rel });
  }
  return found;
}

const BANNED = [
  'http://', 'https://', 'fetch(', 'XMLHttpRequest', 'WebSocket', 'EventSource',
  'sendBeacon', 'new Worker', 'importScripts', 'eval(', 'new Function',
  'document.cookie', 'serviceWorker', 'import(',
];

test('game sources load nothing over the network and use no banned APIs', () => {
  for (const file of gameFiles()) {
    if (!/\.(js|html|css|json)$/.test(file.rel)) continue;
    const source = readFileSync(file.path, 'utf8');
    for (const banned of BANNED) {
      assert.ok(!source.includes(banned), `${file.rel} must not contain ${banned}`);
    }
    assert.ok(!source.includes('://'), `${file.rel} names no URL scheme`);
    assert.ok(!/src="\/\//.test(source) && !/href="\/\//.test(source), `${file.rel} has no protocol-relative load`);
  }
});

test('every import is relative and resolves inside game/', () => {
  for (const file of gameFiles()) {
    if (!file.rel.endsWith('.js')) continue;
    const source = readFileSync(file.path, 'utf8');
    const specifiers = [...source.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    for (const specifier of specifiers) {
      assert.ok(specifier.startsWith('./'), `${file.rel} import ${specifier} is relative`);
      const resolved = join(file.path, '..', specifier);
      assert.ok(existsSync(resolved), `${file.rel} import ${specifier} resolves`);
      assert.ok(resolved.startsWith(gameDir), `${file.rel} import ${specifier} stays in game/`);
    }
  }
});

test('index.html loads one module, no import map, data favicon', () => {
  const index = readFileSync(join(gameDir, 'index.html'), 'utf8');
  assert.equal((index.match(/type="module"/g) ?? []).length, 1);
  assert.ok(!index.includes('importmap'));
  assert.ok(index.includes('rel="icon"') && index.includes('href="data:'));
  assert.ok(index.includes('src="./src/main.js"'));
  assert.ok(index.includes('width="1280"') && index.includes('height="720"'));
});

test('simulation modules never read wall-clock or unseeded randomness', () => {
  const simFiles = ['config.js', 'clubs.js', 'pitches.js', 'feats.js', 'random.js', 'ball.js', 'stamina.js', 'moves.js', 'ai.js', 'match.js', 'league.js'];
  for (const file of simFiles) {
    const source = readFileSync(join(gameDir, 'src', file), 'utf8');
    assert.ok(!source.includes('Math.random'), file);
    assert.ok(!source.includes('Date.now'), file);
    assert.ok(!source.includes('performance.now'), file);
    assert.ok(!source.includes('new Date'), file);
  }
});

test('entrypoint never removes the output directory or reads the clock', () => {
  const mainTs = readFileSync(join(repoDir, 'main.ts'), 'utf8');
  assert.ok(!mainTs.includes('rmSync'));
  assert.ok(!mainTs.includes('Date.now'));
  assert.ok(!mainTs.includes('Math.random'));
  assert.ok(mainTs.includes('mkdirSync'));
  assert.ok(mainTs.includes('cpSync'));
  assert.ok(mainTs.includes('buildDossier'));
});

test('game tree is small, plain and symlink-free', () => {
  let entries = 0;
  let bytes = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const path = join(dir, entry.name);
      assert.ok(!entry.isSymbolicLink(), path);
      if (entry.isDirectory()) walk(path);
      else bytes += statSync(path).size;
    }
  };
  walk(gameDir);
  assert.ok(entries <= 993, `${entries} entries`);
  assert.ok(bytes <= 48 * 1024 * 1024, `${bytes} bytes`);
  assert.ok(statSync(join(gameDir, 'index.html')).size <= 1024 * 1024);
});
