import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const repoDir = new URL('../', import.meta.url).pathname;

function runMain(outputDir) {
  const started = Date.now();
  execFileSync(process.execPath, ['main.ts'], {
    cwd: repoDir,
    env: { ...process.env, MAKEFUN_OUTPUT_DIR: outputDir },
    stdio: 'pipe',
    timeout: 30000,
  });
  return Date.now() - started;
}

function treeHashes(dir, prefix = '') {
  const hashes = {};
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) Object.assign(hashes, treeHashes(path, rel));
    else hashes[rel] = createHash('sha256').update(readFileSync(path)).digest('hex');
  }
  return hashes;
}

function jpegSize(buffer) {
  assert.equal(buffer[0], 0xff);
  assert.equal(buffer[1], 0xd8);
  let offset = 2;
  while (offset < buffer.length - 9) {
    assert.equal(buffer[offset], 0xff, 'jpeg marker');
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  throw new Error('no jpeg frame found');
}

test('game source stays inside the 150KB dossier budget with no truncation', () => {
  const out = mkdtempSync(join(tmpdir(), 'tideline-budget-'));
  runMain(out);
  let sourceBytes = 0;
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'vendor') walk(path, rel);
      } else if (/\.(html|js|mjs|css|json)$/.test(entry.name) && !entry.name.includes('.min.')) {
        sourceBytes += statSync(path).size;
      }
    }
  };
  walk(join(out, 'game'), '');
  assert.ok(sourceBytes <= 150 * 1024, `game source ${sourceBytes} bytes`);
  const dossierText = readFileSync(join(out, 'dossier.json'), 'utf8');
  assert.ok(!/left out/i.test(dossierText), 'dossier carries no truncation line');
});

test('two main.ts runs write byte-identical dossiers inside every cap', () => {
  const out1 = mkdtempSync(join(tmpdir(), 'tideline-out1-'));
  const out2 = mkdtempSync(join(tmpdir(), 'tideline-out2-'));
  const runtime = runMain(out1);
  runMain(out2);
  assert.ok(runtime < 2000, `main.ts ran in ${runtime}ms`);

  const dossier1 = readFileSync(join(out1, 'dossier.json'));
  const dossier2 = readFileSync(join(out2, 'dossier.json'));
  assert.equal(createHash('sha256').update(dossier1).digest('hex'), createHash('sha256').update(dossier2).digest('hex'));
  assert.deepEqual(treeHashes(out1), treeHashes(out2));
  assert.ok(dossier1.length <= 1572864, `dossier ${dossier1.length} bytes`);
  assert.ok(dossier1.length <= 1415577, `dossier target 1.35 MiB, got ${dossier1.length}`);

  const shots = readdirSync(join(out1, 'screenshots')).filter((name) => !name.startsWith('.')).sort();
  assert.equal(shots.length, 4);
  assert.deepEqual(shots, ['1-cover.jpg', '2-goal.jpg', '3-league.jpg', '4-fulltime.jpg']);
  let sum = 0;
  for (const name of shots) {
    assert.match(name, /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/);
    const bytes = readFileSync(join(out1, 'screenshots', name));
    assert.ok(bytes.length <= 262144, `${name} ${bytes.length} bytes`);
    sum += bytes.length;
    const size = jpegSize(bytes);
    assert.equal(size.width, 1280, name);
    assert.equal(size.height, 720, name);
  }
  assert.ok(sum <= 850 * 1024, `screenshots sum ${sum} bytes`);

  let entries = 0;
  let total = 0;
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      assert.ok(Buffer.byteLength(rel) <= 1000, rel);
      assert.ok(!entry.isSymbolicLink(), rel);
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path, rel);
      else total += statSync(path).size;
    }
  };
  walk(join(out1, 'game'), '');
  assert.ok(entries <= 993, `${entries} game entries`);
  assert.ok(total <= 48 * 1024 * 1024, `${total} game bytes`);
  assert.ok(statSync(join(out1, 'game', 'index.html')).size <= 1024 * 1024);
});
