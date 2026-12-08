// Floodlit stands: Harbour/Lantern ends erupt for their own goal.
import { CROWD, PITCH, clamp } from './config.js';

export const CROWD_ZONES = [
  { id: 'harbour-end', name: 'Harbour End', x0: 40, x1: 430, strip: 'both' },
  { id: 'north-side', name: 'North Side', x0: 430, x1: 850, strip: 'top' },
  { id: 'south-side', name: 'South Side', x0: 430, x1: 850, strip: 'bottom' },
  { id: 'lantern-end', name: 'Lantern End', x0: 850, x1: 1240, strip: 'both' },
];

export const STAND = { topY: 56, bottomY: 632, h: 32, boardTopY: 88, boardBottomY: 618, boardH: 14 };

export function adBoardTexts(s) {
  return [s.teams[0].club.name, s.pitch.name, 'TIDELINE DERBY', s.pitch.note, s.teams[1].club.name].map((label) => label.toUpperCase());
}

export function createCrowdZones() {
  const zones = {};
  for (const zone of CROWD_ZONES) zones[zone.id] = CROWD.base;
  return zones;
}

export function zoneEruption(s, id) {
  return s.crowdZones?.[id] ?? CROWD.base;
}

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

export function createCrowd() {
  return { eruption: 0 };
}

export function stepCrowd(crowd, s) {
  crowd.eruption = crowdEruptionLevel(s);
  return crowd.eruption;
}

function hash01(i, salt) {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}

function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function zoneClub(s, z, i, salt) {
  if (z.id === 'harbour-end') return s.teams[0].club;
  if (z.id === 'lantern-end') return s.teams[1].club;
  return hash01(i, salt + 21) > 0.5 ? s.teams[0].club : s.teams[1].club;
}

function drawStandZone(ctx, s, z, y, salt) {
  const er = zoneEruption(s, z.id);
  const width = z.x1 - z.x0;
  const cols = Math.max(10, Math.round(width / 11));
  const headR = er >= CROWD.labelMin ? 3.6 : er <= 0.2 ? 2.7 : 3.1;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const i = row * cols + col;
      const bounce = er > 0.15 ? Math.abs(Math.sin(s.tick * 0.35 + i * 0.7)) * er * 6 : 0;
      const x = z.x0 + 7 + (col / cols) * (width - 14) + hash01(i, salt) * 3;
      const cy = y + 6 + row * 9 - bounce;
      const club = zoneClub(s, z, i, salt);
      rect(ctx, x - 3.4, cy + 2.4, 6.8, 4.6, hash01(i, salt + 9) > 0.4 ? club.base : club.accent);
      disc(ctx, x, cy, headR, hash01(i, salt + 4) > 0.5 ? '#e8c39a' : '#b97f4e');
    }
  }
  if (er < CROWD.labelMin) return;
  const club = zoneClub(s, z, 0, salt);
  for (let flag = 0; flag < 3; flag += 1) {
    const x = z.x0 + 34 + flag * ((width - 68) / 2);
    const wave = Math.sin(s.tick * 0.22 + flag * 1.7) * (2 + er * 4);
    ctx.fillStyle = club.base;
    ctx.beginPath();
    ctx.moveTo(x, y + 2);
    ctx.lineTo(x + 20, y + 5 + wave);
    ctx.lineTo(x, y + 10);
    ctx.closePath();
    ctx.fill();
    rect(ctx, x, y + 2, 3, 11, club.accent);
  }
  const label = z.name.toUpperCase();
  ctx.font = '800 16px system-ui, sans-serif';
  const lw = ctx.measureText(label).width + 16;
  const cx = (z.x0 + z.x1) / 2;
  rect(ctx, cx - lw / 2, y + 12, lw, 18, 'rgba(10,18,28,0.9)');
  ctx.fillStyle = '#ffd94d';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, y + 26);
}

function drawStand(ctx, s, y, strip, salt) {
  rect(ctx, PITCH.x, y, PITCH.w, STAND.h, '#0c1521');
  rect(ctx, PITCH.x, y, PITCH.w, 3, 'rgba(244,247,250,0.1)');
  rect(ctx, PITCH.x, y + 10, PITCH.w, 8, 'rgba(244,247,250,0.05)');
  rect(ctx, PITCH.x, y + 20, PITCH.w, 8, 'rgba(244,247,250,0.05)');
  rect(ctx, 429, y, 2, STAND.h, 'rgba(6,10,16,0.6)');
  rect(ctx, 849, y, 2, STAND.h, 'rgba(6,10,16,0.6)');
  for (const z of CROWD_ZONES) {
    if (z.strip === strip || z.strip === 'both') drawStandZone(ctx, s, z, y, salt);
  }
}

function drawBoards(ctx, s, y) {
  const texts = adBoardTexts(s);
  const fills = [s.teams[0].club.base, '#16283e', '#123524', '#16283e', s.teams[1].club.base];
  const segW = PITCH.w / texts.length;
  texts.forEach((label, i) => {
    const x = PITCH.x + i * segW;
    rect(ctx, x, y, segW - 3, STAND.boardH, fills[i]);
    ctx.font = `800 ${label.length > 20 ? 10 : 12}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f7fa';
    ctx.fillText(label, x + segW / 2 - 1, y + 11);
  });
}

function drawConfetti(ctx, s) {
  const er = crowdEruptionLevel(s);
  if (er <= 0.2 || !s.lastGoal) return;
  const goalX = s.lastGoal.team === 0 ? PITCH.goalLineR : PITCH.goalLineL;
  const cols = ['#ffd94d', '#ff7a3c', '#7be0d3', '#f4f1e6', '#ff5d8f'];
  const age = s.tick - s.lastGoal.tick;
  ctx.globalAlpha = Math.max(0, er - age / 260);
  for (let i = 0; i < 90; i += 1) {
    const radius = age * (1.2 + hash01(i, 31) * 2.6);
    const angle = hash01(i, 47) * Math.PI * 2;
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(goalX + Math.cos(angle) * radius, PITCH.centreY + Math.sin(angle) * radius * 0.62 + age * 0.35, 5, 3);
  }
  ctx.globalAlpha = 1;
}

export function drawCrowd(ctx, s) {
  drawStand(ctx, s, STAND.topY, 'top', 3);
  drawStand(ctx, s, STAND.bottomY, 'bottom', 17);
  drawBoards(ctx, s, STAND.boardTopY);
  drawBoards(ctx, s, STAND.boardBottomY);
  drawConfetti(ctx, s);
}
