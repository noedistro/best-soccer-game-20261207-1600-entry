// Tideline Derby v2 hand-in (Node 22, standard library only): copies game/ and screenshots/ beside
// this file into the output directory and writes dossier.json with the vendored make.fun library.
// Presentation build: floodlit stands, harbour radar, live ticker and a broadcast scoreboard
// sit over the unchanged simulation, so the seeded screenshots stay honest.
// The output directory is only ever created and filled, never removed: in the grader it is a
// mounted volume, so removing it would fail the run. Outside the grader MAKEFUN_OUTPUT_DIR
// stands in for the output path:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// v2 keeps the hand-in mount-safe: create and overwrite only, the output directory itself is never removed.
// The four screenshots beside this file are real Chromium captures of the seeded autopilot scenes.
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's gate caps, exactly as the kit hands them out: the text cap shapes the dossier
// bytes and the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal report: every cap the output breaks, one line each ----

function refusalReport(dir: string, dossierCaps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const num = (value: number): string => value.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  let gameEntries = 0;
  let gameBytes = 0;
  const walk = (current: string, prefix: string): void => {
    let listing;
    try {
      listing = readdirSync(current, { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${prefix} cannot be read`);
      return;
    }
    for (const entry of listing) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      gameEntries += 1;
      if (Buffer.byteLength(rel) > (dossierCaps.game_path_max_bytes ?? 1000)) {
        found.push(`dossier cap: game/${rel} path is ${num(Buffer.byteLength(rel))} bytes`);
      }
      const path = join(current, entry.name);
      const stats = lstatSync(path);
      if (stats.isDirectory()) walk(path, rel);
      else if (stats.isFile()) gameBytes += stats.size;
      else found.push(`dossier: game/${rel} is not a plain file`);
    }
  };
  try {
    if (!lstatSync(gameDir).isDirectory()) found.push('dossier: game/ is missing');
    else walk(gameDir, '');
  } catch {
    found.push('dossier: game/ is missing');
  }
  if (gameEntries > (dossierCaps.game_max_files ?? 993)) {
    found.push(`dossier cap: game/ has ${num(gameEntries)} entries (max ${num(dossierCaps.game_max_files ?? 993)})`);
  }
  if (gameBytes > (dossierCaps.game_max_bytes ?? 50331648)) {
    found.push(`dossier cap: game/ files total ${num(gameBytes)} bytes`);
  }
  try {
    const indexBytes = lstatSync(join(gameDir, 'index.html')).size;
    if (indexBytes > 1048576) found.push(`dossier cap: game/index.html is ${num(indexBytes)} bytes (max 1,048,576)`);
  } catch {
    found.push('dossier: game/index.html is missing');
  }

  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
  } catch {
    found.push('dossier: screenshots/ is missing');
  }
  const maxShots = dossierCaps.screenshots?.max ?? 4;
  const maxShotBytes = dossierCaps.screenshots?.max_bytes ?? 262144;
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
  if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots})`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name} has an invalid name`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${num(bytes)} bytes (max ${num(maxShotBytes)})`);
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
