// Floodlit crowd strips: dot supporters, club flags and the eruption when a goal crosses.
import { PITCH } from './config.js';

export function createCrowd() {
  return { eruption: 0 };
}

export function stepCrowd(crowd, state) {
  crowd.eruption = state.crowdEruption;
  return crowd.eruption;
}

export function crowdEruptionLevel(state) {
  return state.crowdEruption;
}

function hash01(index, salt) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function drawStrip(ctx, state, y, height, salt) {
  const eruption = state.crowdEruption;
  ctx.fillStyle = '#101a26';
  ctx.fillRect(PITCH.x, y, PITCH.w, height);
  const clubs = state.teams.map((side) => side.club);
  const cols = 120;
  const rows = 2;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const index = row * cols + col;
      const bounce = eruption > 0.15 ? Math.abs(Math.sin(state.tick * 0.35 + index)) * eruption * 5 : 0;
      const x = PITCH.x + 6 + (col / cols) * (PITCH.w - 12) + hash01(index, salt) * 4;
      const cy = y + 7 + row * 10 - bounce;
      const club = clubs[col % 2];
      ctx.fillStyle = hash01(index, salt + 9) > 0.42 ? club.base : '#d9c8a9';
      ctx.beginPath();
      ctx.arc(x, cy, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let flag = 0; flag < 10; flag += 1) {
    const club = clubs[flag % 2];
    const x = PITCH.x + 60 + flag * ((PITCH.w - 120) / 9);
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
}

function drawConfetti(ctx, state) {
  const eruption = state.crowdEruption;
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
  drawStrip(ctx, state, 64, 24, 3);
  drawStrip(ctx, state, 632, 24, 17);
  drawConfetti(ctx, state);
}
