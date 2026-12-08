// Pitch rendering: markings, chunky kits, ball, floodlights, aim.
import { KEEPER, PITCH, TRAP, VIEW, clamp } from './config.js';
import { shadowOffset } from './ball.js';
import { drawCrowd } from './crowd.js';
import { keeperDiveState, pressTrapFor } from './ai.js';
import { chainMatchesTriangle, triangleFor } from './moves.js';

export const SCREEN = { PROGRAMME: 'programme', PLAY: 'play', PAUSED: 'paused', FULLTIME: 'fulltime' };

const SKIN_TONES = ['#f2c79b', '#d99e6a', '#a9713f', '#7c4a26'];
const P = PITCH;

function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}

function ring(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.stroke();
}

function seg(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function ell(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 7);
}

function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { ctx, draw(state, ui) { drawScene(ctx, state, ui); } };
}

export function drawScene(ctx, s, ui = {}) {
  rect(ctx, 0, 0, VIEW.width, VIEW.height, s.pitch.surround);
  drawPitchMarkings(ctx, s.pitch);
  drawCrowd(ctx, s);
  drawFloodlightBeams(ctx);
  const trap = pressTrapFor(s, 0) ?? pressTrapFor(s, 1);
  drawTrapWedge(ctx, trap);
  drawTriangleLines(ctx, activeTriangle(s));
  drawAimLine(ctx, s, ui);
  const ordered = [...s.teams[0].players, ...s.teams[1].players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayer(ctx, s, p, trap);
  drawGloveMarkers(ctx, s);
  drawBall(ctx, s.ball);
  drawRestartMarker(ctx, s);
  drawFloodlights(ctx);
}

function drawPitchMarkings(ctx, pt) {
  const bw = P.w / 12;
  for (let i = 0; i < 12; i += 1) rect(ctx, P.x + i * bw, P.y, bw + 1, P.h, i % 2 === 0 ? pt.grassA : pt.grassB);
  ctx.strokeStyle = pt.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(P.x, P.y, P.w, P.h);
  seg(ctx, P.centreX, P.y, P.centreX, P.y + P.h);
  ring(ctx, P.centreX, P.centreY, P.circleR);
  disc(ctx, P.centreX, P.centreY, 4, pt.line);
  for (const side of [0, 1]) {
    const lineX = side === 0 ? P.goalLineL : P.goalLineR;
    const dir = side === 0 ? 1 : -1;
    for (const [depth, half] of [[P.boxDepth, P.boxHalfH], [P.sixDepth, P.sixHalfH]]) {
      ctx.strokeRect(side === 0 ? lineX : lineX - depth, P.centreY - half, depth, half * 2);
    }
    const spotX = lineX + dir * P.spotDist;
    disc(ctx, spotX, P.centreY, 4, pt.line);
    ctx.beginPath();
    ctx.arc(spotX, P.centreY, 42, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    drawGoal(ctx, pt, lineX, dir);
  }
  const corners = [[P.x, P.y, 0], [P.x + P.w, P.y, Math.PI / 2], [P.x + P.w, P.y + P.h, Math.PI], [P.x, P.y + P.h, Math.PI * 1.5]];
  for (const [cx, cy, start] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, P.cornerR, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, pt, lineX, dir) {
  const netX = dir > 0 ? lineX - 22 : lineX;
  rect(ctx, netX, P.mouthY0, 22, P.mouthH, 'rgba(245,248,250,0.16)');
  ctx.strokeStyle = 'rgba(245,248,250,0.55)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) seg(ctx, netX + i * 5.5, P.mouthY0, netX + i * 5.5, P.mouthY1);
  for (let i = 1; i < 6; i += 1) seg(ctx, netX, P.mouthY0 + i * 16, netX + 22, P.mouthY0 + i * 16);
  ctx.strokeStyle = pt.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(netX, P.mouthY0, 22, P.mouthH);
  rect(ctx, lineX - 3, P.mouthY0 - 3, 6, 6, '#ffffff');
  rect(ctx, lineX - 3, P.mouthY1 - 3, 6, 6, '#ffffff');
}

export function drawKitSwatch(ctx, c, x, y, w, h, keeper = false) {
  const base = keeper ? c.accent : c.base;
  const accent = keeper ? c.base : c.accent;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.clip();
  rect(ctx, x, y, w, h, base);
  ctx.fillStyle = accent;
  const pat = keeper ? 'band' : c.pattern;
  if (pat === 'hoops') for (let i = 0; i < 3; i += 1) ctx.fillRect(x, y + h * (0.22 + i * 0.26), w, h * 0.13);
  else if (pat === 'stripes') for (let i = 0; i < 3; i += 1) ctx.fillRect(x + w * (0.2 + i * 0.26), y, w * 0.12, h);
  else if (pat === 'sash') {
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.72);
    ctx.lineTo(x + w, y + h * 0.1);
    ctx.lineTo(x + w, y + h * 0.34);
    ctx.lineTo(x, y + h * 0.96);
    ctx.closePath();
    ctx.fill();
  } else if (pat === 'halves') ctx.fillRect(x + w / 2, y, w / 2, h);
  else if (pat === 'quarters') {
    ctx.fillRect(x + w / 2, y, w / 2, h / 2);
    ctx.fillRect(x, y + h / 2, w / 2, h / 2);
  } else ctx.fillRect(x, y + h * 0.12, w, h * 0.1);
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,16,24,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.stroke();
}

export function activeTriangle(s) {
  const team = s.ball.passFrom?.team ?? s.ball.owner?.team;
  if (team === undefined || team === null) return null;
  const tri = triangleFor(s, team);
  return tri && chainMatchesTriangle(s.tracker, tri) ? tri : null;
}

function drawTrapWedge(ctx, trap) {
  if (!trap) return;
  const cr = trap.carrier;
  for (const role of ['closer', 'locker']) {
    const pr = trap[role];
    const dx = cr.x - pr.x;
    const dy = cr.y - pr.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = (-dy / len) * 30;
    const py = (dx / len) * 30;
    ctx.fillStyle = 'rgba(255,93,93,0.11)';
    ctx.beginPath();
    ctx.moveTo(pr.x, pr.y);
    ctx.lineTo(cr.x + px, cr.y + py);
    ctx.lineTo(cr.x - px, cr.y - py);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,93,93,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawTriangleLines(ctx, tri) {
  if (!tri) return;
  const [a, b, c] = tri.players;
  ctx.strokeStyle = 'rgba(255,217,77,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,217,77,0.95)';
  ctx.lineWidth = 2.5;
  for (const p of tri.players) ring(ctx, p.x, p.y, 20);
}

function skinOf(p) {
  return SKIN_TONES[p.index % SKIN_TONES.length];
}

function drawGloveMarkers(ctx, s) {
  for (const team of [0, 1]) {
    const dive = keeperDiveState(s, team);
    if (dive !== 'diving' && dive !== 'beaten') continue;
    const kp = s.teams[team].players[0];
    const dx = s.ball.x - kp.x;
    const dy = s.ball.y - kp.y;
    const dist = Math.hypot(dx, dy) || 1;
    const reach = Math.min(dist, KEEPER.diveReach);
    const gx = kp.x + (dx / dist) * reach;
    const gy = kp.y + (dy / dist) * reach;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    seg(ctx, kp.x, kp.y, gx, gy);
    ring(ctx, gx, gy, 9);
    disc(ctx, gx, gy, 3, '#ffd94d');
  }
}

function staminaBar(ctx, p, colour) {
  rect(ctx, p.x - 16, p.y + 22, 32, 5, 'rgba(10,18,28,0.8)');
  rect(ctx, p.x - 16, p.y + 22, 32 * (p.stamina / 100), 5, p.stamina < 25 ? '#ff5d5d' : colour);
}

function drawPlayer(ctx, s, p, trap = null) {
  const club = s.teams[p.team].club;
  const controlled = p.team === 0 && p.index === s.controlled;
  ctx.fillStyle = 'rgba(8,14,10,0.35)';
  ell(ctx, p.x, p.y + 17, 15, 5);
  ctx.fill();
  ctx.strokeStyle = club.base;
  ctx.lineWidth = 4;
  ell(ctx, p.x, p.y + 15, 15, 6);
  ctx.stroke();
  if (controlled) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ell(ctx, p.x, p.y + 15, 24, 10);
    ctx.stroke();
  }
  const dive = p.role === 'GK' ? keeperDiveState(s, p.team) : 'idle';
  if (dive === 'diving' || dive === 'beaten') {
    const ang = Math.atan2(s.ball.y - p.y, s.ball.x - p.x);
    const st = 16 + Math.min(1, (p.speedNow ?? 0) / KEEPER.maxSpeed) * 20;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    drawKitSwatch(ctx, club, -st, -10, st * 2, 22, true);
    ctx.restore();
    disc(ctx, p.x + Math.cos(ang) * (st + 6), p.y + Math.sin(ang) * (st + 6), 6.5, skinOf(p));
    return;
  }
  drawKitSwatch(ctx, club, p.x - 12, p.y - 14, 24, 30, p.role === 'GK');
  disc(ctx, p.x, p.y - 19, 6.5, skinOf(p));
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 21, 6.5, Math.PI, Math.PI * 2);
  ctx.fill();
  disc(ctx, p.x + Math.cos(p.facing) * 17, p.y + Math.sin(p.facing) * 17, 2.6, '#ffffff');
  if (trap && TRAP.roles.some((role) => trap[role] === p)) staminaBar(ctx, p, '#ffb84d');
  if (controlled) {
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(p.name).width + 14;
    ctx.fillStyle = 'rgba(10,18,28,0.88)';
    ctx.beginPath();
    ctx.roundRect(p.x - w / 2, p.y - 52, w, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p.name, p.x, p.y - 36);
    staminaBar(ctx, p, '#7be07b');
  }
}

export function aimModel(s, ui = {}) {
  const b = s.ball;
  if (b.passTarget) return { x: b.passTarget.x, y: b.passTarget.y, kind: 'pass' };
  if (!ui.showAim || !b.owner || b.owner.team !== 0) return null;
  return { x: clamp(ui.aimX ?? b.x, P.x, P.x + P.w), y: clamp(ui.aimY ?? b.y, P.y, P.y + P.h), kind: 'mouse' };
}

function drawAimLine(ctx, s, ui) {
  const aim = aimModel(s, ui);
  if (!aim) return;
  const b = s.ball;
  const col = aim.kind === 'pass' ? '#4dd8ff' : '#ffd94d';
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.setLineDash([9, 6]);
  ctx.beginPath();
  ctx.moveTo(b.x, b.y - b.z * 0.55);
  ctx.lineTo(aim.x, aim.y);
  ctx.stroke();
  ctx.setLineDash([]);
  if (aim.kind === 'pass') {
    ell(ctx, aim.x, aim.y + 15, 18 + Math.sin(s.tick * 0.3) * 2, 7);
    ctx.stroke();
  }
  ctx.lineWidth = 3.5;
  ring(ctx, aim.x, aim.y, 15);
  ctx.beginPath();
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    ctx.moveTo(aim.x + dx * 18, aim.y + dy * 18);
    ctx.lineTo(aim.x + dx * 25, aim.y + dy * 25);
  }
  ctx.stroke();
  disc(ctx, aim.x, aim.y, 3, col);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AIM', aim.x, aim.y - 38);
}

function drawBall(ctx, b) {
  const offset = shadowOffset(b);
  ctx.fillStyle = 'rgba(8,14,10,0.4)';
  ell(ctx, b.x + offset * 0.5, b.y + 7 + offset * 0.35, 9, 3.5);
  ctx.fill();
  b.arcTrail.forEach((pt, i) => {
    const fade = 0.25 + (i / Math.max(1, b.arcTrail.length)) * 0.55;
    ctx.fillStyle = `rgba(8,14,10,${fade * 0.45})`;
    ell(ctx, pt.x, pt.y + 7, 6, 2.4);
    ctx.fill();
    disc(ctx, pt.x, pt.y - pt.z * 0.55, 4 + pt.z * 0.1, `rgba(255,255,255,${fade})`);
    ctx.strokeStyle = 'rgba(20,24,31,0.4)';
    ctx.lineWidth = 1.5;
    ring(ctx, pt.x, pt.y - pt.z * 0.55, 4 + pt.z * 0.1);
  });
  if (b.shot && b.shot.apexPx >= 20 && b.arcTrail.length > 0) {
    let apex = b.arcTrail[0];
    for (const pt of b.arcTrail) if (pt.z > apex.z) apex = pt;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ring(ctx, apex.x, apex.y - apex.z * 0.55, 12);
  }
  const r = 9 + b.z * 0.14;
  const cy = b.y - b.z * 0.55;
  disc(ctx, b.x, cy, r, '#ffffff');
  ctx.strokeStyle = '#14181f';
  ctx.lineWidth = 2;
  ring(ctx, b.x, cy, r);
  const spin = (b.x + b.y) * 0.03;
  for (let i = 0; i < 3; i += 1) {
    const ang = spin + (i * Math.PI * 2) / 3;
    disc(ctx, b.x + Math.cos(ang) * r * 0.45, cy + Math.sin(ang) * r * 0.45, r * 0.24, '#14181f');
  }
}

function drawRestartMarker(ctx, s) {
  if (s.phase !== 'restart' || !s.restart) return;
  const rs = s.restart;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ring(ctx, rs.x, rs.y, 15);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = rs.kind.toUpperCase();
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(10,18,28,0.9)';
  ctx.beginPath();
  ctx.roundRect(rs.x - w / 2, rs.y - 44, w, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, rs.x, rs.y - 25);
}

const LAMPS = [[30, 68], [1250, 68], [30, 652], [1250, 652]];

function drawFloodlightBeams(ctx) {
  ctx.fillStyle = 'rgba(255,244,190,0.055)';
  for (const [x, y] of LAMPS) {
    const sx = x < VIEW.width / 2 ? 1 : -1;
    const sy = y < VIEW.height / 2 ? 1 : -1;
    const cx = sx > 0 ? P.x : P.x + P.w;
    const cy = sy > 0 ? P.y : P.y + P.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(cx + sx * 290, cy);
    ctx.lineTo(cx, cy + sy * 240);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFloodlights(ctx) {
  for (const [x, y] of LAMPS) {
    const gr = ctx.createRadialGradient(x, y, 8, x, y, 300);
    gr.addColorStop(0, 'rgba(255,248,210,0.16)');
    gr.addColorStop(1, 'rgba(255,248,210,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    rect(ctx, x - 14, y - 9, 28, 18, '#1b2838');
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 3; col += 1) disc(ctx, x - 8 + col * 8, y - 4 + row * 8, 2.4, '#fff6c9');
    }
    rect(ctx, x - 2, y + (y < VIEW.height / 2 ? 9 : -19), 4, 10, '#2c3e55');
  }
}
