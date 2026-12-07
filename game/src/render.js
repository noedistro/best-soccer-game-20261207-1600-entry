// Pitch rendering: marked areas, chunky kits, the ball at speed and floodlit crowd strips.
import { PITCH, VIEW } from './config.js';
import { shadowOffset } from './ball.js';
import { drawCrowd } from './crowd.js';

export const SCREEN = {
  PROGRAMME: 'programme',
  PLAY: 'play',
  PAUSED: 'paused',
  FULLTIME: 'fulltime',
};

const SKIN_TONES = ['#f2c79b', '#d99e6a', '#a9713f', '#7c4a26'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    ctx,
    draw(state, ui) {
      drawScene(ctx, state, ui);
    },
  };
}

export function drawScene(ctx, state, ui = {}) {
  ctx.fillStyle = state.pitch.surround;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPitchMarkings(ctx, state.pitch);
  drawCrowd(ctx, state);
  drawAimLine(ctx, state, ui);
  const ordered = [...state.teams[0].players, ...state.teams[1].players].sort((a, b) => a.y - b.y);
  for (const player of ordered) drawPlayer(ctx, state, player);
  drawBall(ctx, state.ball);
  drawRestartMarker(ctx, state);
  drawFloodlights(ctx);
}

export function drawPitchMarkings(ctx, pitch) {
  const bands = 12;
  const bandWidth = PITCH.w / bands;
  for (let i = 0; i < bands; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? pitch.grassA : pitch.grassB;
    ctx.fillRect(PITCH.x + i * bandWidth, PITCH.y, bandWidth + 1, PITCH.h);
  }
  ctx.strokeStyle = pitch.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.centreX, PITCH.y);
  ctx.lineTo(PITCH.centreX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centreX, PITCH.centreY, PITCH.circleR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = pitch.line;
  ctx.beginPath();
  ctx.arc(PITCH.centreX, PITCH.centreY, 4, 0, Math.PI * 2);
  ctx.fill();

  for (const side of [0, 1]) {
    const lineX = side === 0 ? PITCH.goalLineL : PITCH.goalLineR;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? lineX : lineX - PITCH.boxDepth,
      PITCH.centreY - PITCH.boxHalfH,
      PITCH.boxDepth,
      PITCH.boxHalfH * 2,
    );
    ctx.strokeRect(
      side === 0 ? lineX : lineX - PITCH.sixDepth,
      PITCH.centreY - PITCH.sixHalfH,
      PITCH.sixDepth,
      PITCH.sixHalfH * 2,
    );
    const spotX = lineX + dir * PITCH.spotDist;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.centreY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, PITCH.centreY, 42, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    drawGoal(ctx, pitch, lineX, dir);
  }

  const corners = [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
    [PITCH.x, PITCH.y + PITCH.h, Math.PI * 1.5],
  ];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, PITCH.cornerR, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, pitch, lineX, dir) {
  const netX = dir > 0 ? lineX - 22 : lineX;
  ctx.fillStyle = 'rgba(245,248,250,0.16)';
  ctx.fillRect(netX, PITCH.mouthY0, 22, PITCH.mouthH);
  ctx.strokeStyle = 'rgba(245,248,250,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(netX + i * 5.5, PITCH.mouthY0);
    ctx.lineTo(netX + i * 5.5, PITCH.mouthY1);
    ctx.stroke();
  }
  for (let i = 1; i < 6; i += 1) {
    ctx.beginPath();
    ctx.moveTo(netX, PITCH.mouthY0 + i * 16);
    ctx.lineTo(netX + 22, PITCH.mouthY0 + i * 16);
    ctx.stroke();
  }
  ctx.strokeStyle = pitch.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(netX, PITCH.mouthY0, 22, PITCH.mouthH);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lineX - 3, PITCH.mouthY0 - 3, 6, 6);
  ctx.fillRect(lineX - 3, PITCH.mouthY1 - 3, 6, 6);
}

export function drawKitSwatch(ctx, club, x, y, w, h, keeper = false) {
  const base = keeper ? club.accent : club.base;
  const accent = keeper ? club.base : club.accent;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = accent;
  if (!keeper && club.pattern === 'hoops') {
    for (let i = 0; i < 3; i += 1) ctx.fillRect(x, y + h * (0.22 + i * 0.26), w, h * 0.13);
  } else if (!keeper && club.pattern === 'stripes') {
    for (let i = 0; i < 3; i += 1) ctx.fillRect(x + w * (0.2 + i * 0.26), y, w * 0.12, h);
  } else if (!keeper && club.pattern === 'sash') {
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.72);
    ctx.lineTo(x + w, y + h * 0.1);
    ctx.lineTo(x + w, y + h * 0.34);
    ctx.lineTo(x, y + h * 0.96);
    ctx.closePath();
    ctx.fill();
  } else if (!keeper && club.pattern === 'halves') {
    ctx.fillRect(x + w / 2, y, w / 2, h);
  } else if (!keeper && club.pattern === 'quarters') {
    ctx.fillRect(x + w / 2, y, w / 2, h / 2);
    ctx.fillRect(x, y + h / 2, w / 2, h / 2);
  } else {
    ctx.fillRect(x, y + h * 0.12, w, h * 0.1);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,16,24,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.stroke();
}

function drawPlayer(ctx, state, player) {
  const club = state.teams[player.team].club;
  const controlled = player.team === 0 && player.index === state.controlled;
  ctx.fillStyle = 'rgba(8,14,10,0.35)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 17, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = club.base;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 15, 15, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (controlled) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 15, 24, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const diving = player.role === 'GK' && state.phase === 'goal' && state.lastGoal && state.lastGoal.team !== player.team;
  if (diving) {
    const towardBall = Math.sign(state.ball.y - player.y) || 1;
    const reachX = player.x + (player.team === 0 ? -14 : 14);
    ctx.save();
    ctx.translate(reachX, player.y + towardBall * 8);
    ctx.rotate(towardBall * 0.5);
    drawKitSwatch(ctx, club, -24, -10, 48, 22, true);
    ctx.restore();
    ctx.fillStyle = SKIN_TONES[player.index % SKIN_TONES.length];
    ctx.beginPath();
    ctx.arc(reachX + (player.team === 0 ? -24 : 24), player.y + towardBall * 16, 6.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  drawKitSwatch(ctx, club, player.x - 12, player.y - 14, 24, 30, player.role === 'GK');
  ctx.fillStyle = SKIN_TONES[player.index % SKIN_TONES.length];
  ctx.beginPath();
  ctx.arc(player.x, player.y - 19, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 21, 6.5, Math.PI, Math.PI * 2);
  ctx.fill();
  const tickX = player.x + Math.cos(player.facing) * 17;
  const tickY = player.y + Math.sin(player.facing) * 17;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(tickX, tickY, 2.6, 0, Math.PI * 2);
  ctx.fill();
  if (controlled) {
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = player.name;
    const width = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(10,18,28,0.88)';
    ctx.beginPath();
    ctx.roundRect(player.x - width / 2, player.y - 52, width, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, player.x, player.y - 36);
    ctx.fillStyle = 'rgba(10,18,28,0.8)';
    ctx.fillRect(player.x - 16, player.y + 22, 32, 5);
    ctx.fillStyle = player.stamina < 25 ? '#ff5d5d' : '#7be07b';
    ctx.fillRect(player.x - 16, player.y + 22, 32 * (player.stamina / 100), 5);
  }
}

function drawAimLine(ctx, state, ui) {
  const ball = state.ball;
  if (ball.passTarget) {
    const target = ball.passTarget;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y - ball.z * 0.55);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#4dd8ff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y + 15, 17 + Math.sin(state.tick * 0.3) * 2, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!ui.showAim || !ball.owner || ball.owner.team !== 0) return;
  const aimX = Math.min(PITCH.x + PITCH.w, Math.max(PITCH.x, ui.aimX ?? ball.x));
  const aimY = Math.min(PITCH.y + PITCH.h, Math.max(PITCH.y, ui.aimY ?? ball.y));
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(ball.x, ball.y);
  ctx.lineTo(aimX, aimY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(aimX, aimY, 13, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawBall(ctx, ball) {
  const offset = shadowOffset(ball);
  ctx.fillStyle = 'rgba(8,14,10,0.4)';
  ctx.beginPath();
  ctx.ellipse(ball.x + offset * 0.5, ball.y + 7 + offset * 0.35, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ball.trail.forEach((point, index) => {
    ctx.fillStyle = `rgba(255,255,255,${0.16 + index * 0.13})`;
    ctx.strokeStyle = 'rgba(20,24,31,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(point.x, point.y - ball.z * 0.55, 5 + index * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  const radius = 9 + ball.z * 0.14;
  const cy = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#14181f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#14181f';
  const spin = (ball.x + ball.y) * 0.03;
  for (let i = 0; i < 3; i += 1) {
    const angle = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(angle) * radius * 0.45, cy + Math.sin(angle) * radius * 0.45, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRestartMarker(ctx, state) {
  if (state.phase !== 'restart' || !state.restart) return;
  const restart = state.restart;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(restart.x, restart.y, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = restart.kind.toUpperCase();
  const width = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(10,18,28,0.9)';
  ctx.beginPath();
  ctx.roundRect(restart.x - width / 2, restart.y - 44, width, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, restart.x, restart.y - 25);
}

function drawFloodlights(ctx) {
  const corners = [[0, 0], [VIEW.width, 0], [0, VIEW.height], [VIEW.width, VIEW.height]];
  for (const [x, y] of corners) {
    const gradient = ctx.createRadialGradient(x, y, 10, x, y, 430);
    gradient.addColorStop(0, 'rgba(255,248,210,0.13)');
    gradient.addColorStop(1, 'rgba(255,248,210,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
