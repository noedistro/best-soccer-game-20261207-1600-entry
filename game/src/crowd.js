// Floodlit stands: Harbour/Lantern ends erupt for their own goal.
import { CROWD, PITCH, clamp } from './config.js';
import { disc, project, rect } from './render.js';

export const CROWD_ZONES = [
  { id: 'harbour-end', name: 'Harbour End', x0: 40, x1: 430, strip: 'both' },
  { id: 'north-side', name: 'North Side', x0: 430, x1: 850, strip: 'top' },
  { id: 'south-side', name: 'South Side', x0: 430, x1: 850, strip: 'bottom' },
  { id: 'lantern-end', name: 'Lantern End', x0: 850, x1: 1240, strip: 'both' },
];

// Screen-space stand bands, identical in both render modes: the far stand
// fills y62-146 above the pitch, the near silhouettes sit at y636-664.
export const STAND = { farY: 62, farH: 84, nearY: 636, nearH: 28 };

export function createCrowdZones() {
  const zones = {};
  for (const zone of CROWD_ZONES) zones[zone.id] = CROWD.base;
  return zones;
}

export function zoneEruption(s, id) { return s.crowdZones?.[id] ?? CROWD.base; }

function crowdEruptionLevel(s) {
  let best = 0;
  for (const zone of CROWD_ZONES) best = Math.max(best, zoneEruption(s, zone.id));
  return best;
}

export function stepCrowdZones(s) {
  const zones = createCrowdZones();
  const goal = s.lastGoal;
  if (goal && s.tick >= goal.tick && s.tick - goal.tick <= 300) {
    const fade = Math.pow(CROWD.decay, s.tick - goal.tick);
    zones['north-side'] = CROWD.base + 0.47 * fade;
    zones['south-side'] = zones['north-side'];
    zones[goal.team === 0 ? 'lantern-end' : 'harbour-end'] = CROWD.base + 0.92 * fade;
    zones[goal.team === 0 ? 'harbour-end' : 'lantern-end'] = CROWD.base - 0.03 * fade;
  }
  const ball = s.ball;
  if (ball?.shot && (ball.z > 0 || ball.vz > 0)) {
    const targetEnd = ball.shot.team === 0 ? 'lantern-end' : 'harbour-end';
    zones[targetEnd] = Math.max(zones[targetEnd], Math.min(CROWD.anticipationCap, ball.z / 50));
  }
  if (s.lastPostTick !== null && s.lastPostTick !== undefined && s.tick >= s.lastPostTick && s.tick - s.lastPostTick <= 120) {
    const end = s.lastPostSide === 'right' ? 'lantern-end' : 'harbour-end';
    zones[end] = Math.max(zones[end], CROWD.postPulse * Math.pow(CROWD.postDecay, s.tick - s.lastPostTick));
  }
  if (s.lastTrapWin && s.tick >= s.lastTrapWin.tick && s.tick - s.lastTrapWin.tick <= 90) {
    const pulse = CROWD.base + CROWD.trapPulse * Math.pow(CROWD.trapDecay, s.tick - s.lastTrapWin.tick);
    zones['north-side'] = Math.max(zones['north-side'], pulse);
    zones['south-side'] = Math.max(zones['south-side'], pulse);
  }
  for (const zone of CROWD_ZONES) zones[zone.id] = clamp(zones[zone.id], 0, 1);
  s.crowdZones = zones;
  return zones;
}

export function createCrowd() { return { eruption: 0 }; }

export function stepCrowd(crowd, s) { crowd.eruption = crowdEruptionLevel(s); return crowd.eruption; }

export function crowdHeadRadius(eruption) {
  if (eruption >= CROWD.labelMin) return 4.6;
  if (eruption <= 0.2) return 3.4;
  return 4.0;
}

function hash01(i, salt) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function zoneClub(s, z, i, salt) {
  if (z.id === 'harbour-end') return s.teams[0].club;
  if (z.id === 'lantern-end') return s.teams[1].club;
  return hash01(i, salt + 21) > 0.5 ? s.teams[0].club : s.teams[1].club;
}

// One stand zone as colour mass: club-colour bodies, big flags on eruption, no text.
function drawStandZone(ctx, s, z, y, rows, salt, silhouette) {
  const er = zoneEruption(s, z.id);
  const width = z.x1 - z.x0;
  const cols = Math.max(12, Math.round(width / 13));
  const headR = crowdHeadRadius(er) * (silhouette ? 0.8 : 1);
  const rowGap = silhouette ? 11 : 15;
  const bounceAmp = er >= CROWD.labelMin ? 10 * er : er > 0.15 ? er * 5 : 0;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const i = row * cols + col;
      const bounce = Math.abs(Math.sin(s.tick * 0.35 + i * 0.7)) * bounceAmp;
      const x = z.x0 + 8 + (col / cols) * (width - 16) + hash01(i, salt) * 3;
      const cy = y + 8 + row * rowGap - bounce;
      const club = zoneClub(s, z, i, salt);
      const body = silhouette ? 'rgba(6,10,16,0.92)' : hash01(i, salt + 9) > 0.4 ? club.base : club.accent;
      const head = silhouette ? body : hash01(i, salt + 4) > 0.5 ? '#e8c39a' : '#b97f4e';
      rect(ctx, x - 4.5, cy + 3, 9, 6, body);
      disc(ctx, x, cy, headR, head);
    }
  }
  if (er < CROWD.labelMin || silhouette) return;
  const club = zoneClub(s, z, 0, salt);
  for (let flag = 0; flag < 3; flag += 1) {
    const x = z.x0 + 40 + flag * ((width - 80) / 2);
    const wave = Math.sin(s.tick * 0.22 + flag * 1.7) * (2 + er * 4);
    ctx.fillStyle = club.base;
    ctx.beginPath();
    ctx.moveTo(x, y + 4); ctx.lineTo(x + 28, y + 8 + wave); ctx.lineTo(x, y + 20);
    ctx.closePath(); ctx.fill();
    rect(ctx, x, y + 4, 3, 16, club.accent);
  }
}

function drawStand(ctx, s, y, h, strip, salt, silhouette) {
  rect(ctx, PITCH.x, y, PITCH.w, h, silhouette ? '#0a1119' : '#0c1521');
  rect(ctx, PITCH.x, y, PITCH.w, 3, 'rgba(244,247,250,0.12)');
  rect(ctx, 429, y, 2, h, 'rgba(6,10,16,0.6)');
  rect(ctx, 849, y, 2, h, 'rgba(6,10,16,0.6)');
  const rows = silhouette ? 2 : 5;
  for (const z of CROWD_ZONES) {
    if (z.strip === strip || z.strip === 'both') drawStandZone(ctx, s, z, y, rows, salt, silhouette);
  }
}

function drawConfetti(ctx, s) {
  const er = crowdEruptionLevel(s);
  if (er <= 0.2 || !s.lastGoal) return;
  const goalX = s.lastGoal.team === 0 ? PITCH.goalLineR : PITCH.goalLineL;
  const mouth = project(goalX, PITCH.centreY);
  const cols = ['#ffd94d', '#ff7a3c', '#7be0d3', '#f4f1e6', '#ff5d8f'];
  const age = s.tick - s.lastGoal.tick;
  ctx.globalAlpha = Math.max(0, er - age / 260);
  for (let i = 0; i < 90; i += 1) {
    const radius = age * (1.2 + hash01(i, 31) * 2.6);
    const angle = hash01(i, 47) * Math.PI * 2;
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(mouth.x + Math.cos(angle) * radius, mouth.y + Math.sin(angle) * radius * 0.62 + age * 0.35, 5, 3);
  }
  ctx.globalAlpha = 1;
}

export function drawCrowd(ctx, s) {
  drawStand(ctx, s, STAND.farY, STAND.farH, 'top', 3, false);
  drawStand(ctx, s, STAND.nearY, STAND.nearH, 'bottom', 17, true);
  drawConfetti(ctx, s);
}
