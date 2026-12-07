// Floodlit crowd zones: Harbour End and Lantern End supporters who erupt for their own goal.
import { CROWD, PITCH, clamp } from './config.js';

export const CROWD_ZONES = [
  { id: 'harbour-end', name: 'Harbour End', x0: 40, x1: 430, strip: 'both' },
  { id: 'north-side', name: 'North Side', x0: 430, x1: 850, strip: 'top' },
  { id: 'south-side', name: 'South Side', x0: 430, x1: 850, strip: 'bottom' },
  { id: 'lantern-end', name: 'Lantern End', x0: 850, x1: 1240, strip: 'both' },
];

export function createCrowdZones() {
  const zones = {};
  for (const zone of CROWD_ZONES) zones[zone.id] = CROWD.base;
  return zones;
}

export function zoneEruption(state, id) {
  return state.crowdZones?.[id] ?? CROWD.base;
}

export function crowdEruptionLevel(state) {
  let best = 0;
  for (const zone of CROWD_ZONES) best = Math.max(best, zoneEruption(state, zone.id));
  return best;
}

export function stepCrowdZones(state) {
  const zones = createCrowdZones();
  const goal = state.lastGoal;
  if (goal && state.tick >= goal.tick && state.tick - goal.tick <= 300) {
    const age = state.tick - goal.tick;
    const fade = Math.pow(CROWD.decay, age);
    const goalEnd = CROWD.base + 0.92 * fade;
    const side = CROWD.base + 0.47 * fade;
    const farEnd = CROWD.base - 0.03 * fade;
    zones['north-side'] = side;
    zones['south-side'] = side;
    if (goal.team === 0) {
      zones['lantern-end'] = goalEnd;
      zones['harbour-end'] = farEnd;
    } else {
      zones['harbour-end'] = goalEnd;
      zones['lantern-end'] = farEnd;
    }
  }
  const ball = state.ball;
  if (ball?.shot && (ball.z > 0 || ball.vz > 0)) {
    const targetEnd = ball.shot.team === 0 ? 'lantern-end' : 'harbour-end';
    const anticipation = Math.min(CROWD.anticipationCap, ball.z / 50);
    zones[targetEnd] = Math.max(zones[targetEnd], anticipation);
  }
  if (state.lastPostTick !== null && state.lastPostTick !== undefined && state.tick >= state.lastPostTick) {
    const age = state.tick - state.lastPostTick;
    if (age <= 120) {
      const end = state.lastPostSide === 'right' ? 'lantern-end' : 'harbour-end';
      zones[end] = Math.max(zones[end], CROWD.postPulse * Math.pow(CROWD.postDecay, age));
    }
  }
  if (state.lastTrapWin && state.tick >= state.lastTrapWin.tick) {
    const age = state.tick - state.lastTrapWin.tick;
    if (age <= 90) {
      const pulse = CROWD.base + CROWD.trapPulse * Math.pow(CROWD.trapDecay, age);
      zones['north-side'] = Math.max(zones['north-side'], pulse);
      zones['south-side'] = Math.max(zones['south-side'], pulse);
    }
  }
  for (const zone of CROWD_ZONES) zones[zone.id] = clamp(zones[zone.id], 0, 1);
  state.crowdZones = zones;
  return zones;
}

export function createCrowd() {
  return { eruption: 0 };
}

export function stepCrowd(crowd, state) {
  crowd.eruption = crowdEruptionLevel(state);
  return crowd.eruption;
}

function hash01(index, salt) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function zoneClub(state, zone, index, salt) {
  if (zone.id === 'harbour-end') return state.teams[0].club;
  if (zone.id === 'lantern-end') return state.teams[1].club;
  return hash01(index, salt + 21) > 0.5 ? state.teams[0].club : state.teams[1].club;
}

function drawZone(ctx, state, zone, y, height, salt) {
  const eruption = zoneEruption(state, zone.id);
  const width = zone.x1 - zone.x0;
  const cols = Math.max(8, Math.round(width / 10));
  const rows = 2;
  const radius = eruption >= CROWD.labelMin ? 4.2 : eruption <= 0.2 ? 2.6 : 3.1;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const index = row * cols + col;
      const bounce = eruption > 0.15 ? Math.abs(Math.sin(state.tick * 0.35 + index)) * eruption * 9 : 0;
      const x = zone.x0 + 6 + (col / cols) * (width - 12) + hash01(index, salt) * 4;
      const cy = y + 7 + row * 10 - bounce;
      const club = zoneClub(state, zone, index, salt);
      ctx.fillStyle = hash01(index, salt + 9) > 0.42 ? club.base : '#d9c8a9';
      ctx.beginPath();
      ctx.arc(x, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (eruption >= CROWD.labelMin) {
    const club = zoneClub(state, zone, 0, salt);
    const flags = zone.strip === 'both' ? 3 : 4;
    for (let flag = 0; flag < flags; flag += 1) {
      const x = zone.x0 + 30 + flag * ((width - 60) / Math.max(1, flags - 1));
      const wave = Math.sin(state.tick * 0.22 + flag * 1.7) * (2 + eruption * 5);
      ctx.fillStyle = club.base;
      ctx.beginPath();
      ctx.moveTo(x, y + 3);
      ctx.lineTo(x + 22, y + 6 + wave);
      ctx.lineTo(x, y + 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = club.accent;
      ctx.fillRect(x, y + 3, 3, 12);
    }
    const label = zone.name.toUpperCase();
    ctx.font = '800 20px system-ui, sans-serif';
    const labelWidth = ctx.measureText(label).width + 18;
    const centreX = (zone.x0 + zone.x1) / 2;
    ctx.fillStyle = 'rgba(10,18,28,0.88)';
    ctx.fillRect(centreX - labelWidth / 2, y + 2, labelWidth, 20);
    ctx.fillStyle = '#ffd94d';
    ctx.textAlign = 'center';
    ctx.fillText(label, centreX, y + 18);
  }
}

function drawStrip(ctx, state, y, height, strip, salt) {
  ctx.fillStyle = '#101a26';
  ctx.fillRect(PITCH.x, y, PITCH.w, height);
  for (const zone of CROWD_ZONES) {
    if (zone.strip === strip || zone.strip === 'both') drawZone(ctx, state, zone, y, height, salt);
  }
}

function drawConfetti(ctx, state) {
  const eruption = crowdEruptionLevel(state);
  if (eruption <= 0.2 || !state.lastGoal) return;
  const goalX = state.lastGoal.team === 0 ? PITCH.goalLineR : PITCH.goalLineL;
  const colours = ['#ffd94d', '#ff7a3c', '#7be0d3', '#f4f1e6', '#ff5d8f'];
  const age = state.tick - state.lastGoal.tick;
  for (let i = 0; i < 90; i += 1) {
    const speed = 1.2 + hash01(i, 31) * 2.6;
    const angle = hash01(i, 47) * Math.PI * 2;
    const radius = age * speed;
    const x = goalX + Math.cos(angle) * radius;
    const y = PITCH.centreY + Math.sin(angle) * radius * 0.62 + age * 0.35;
    ctx.fillStyle = colours[i % colours.length];
    ctx.globalAlpha = Math.max(0, eruption - age / 260);
    ctx.fillRect(x, y, 5, 3);
  }
  ctx.globalAlpha = 1;
}

export function drawCrowd(ctx, state) {
  drawStrip(ctx, state, 64, 24, 'top', 3);
  drawStrip(ctx, state, 632, 24, 'bottom', 17);
  drawConfetti(ctx, state);
}
