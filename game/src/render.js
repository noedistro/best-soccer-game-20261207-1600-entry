// Pitch rendering: broadcast projection, markings, chunky kits, ball, aim.
import { KEEPER, PITCH, PROJECTION, RENDER, TRAP, VIEW, clamp } from './config.js';
import { shadowOffset } from './ball.js';
import { drawCrowd } from './crowd.js';
import { keeperDiveState, pressTrapFor } from './ai.js';
import { chainMatchesTriangle, triangleFor } from './moves.js';

export const SCREEN = { PROGRAMME: 'programme', PLAY: 'play', PAUSED: 'paused', FULLTIME: 'fulltime' };

const SKIN_TONES = ['#f2c79b', '#d99e6a', '#a9713f', '#7c4a26'];
const P = PITCH;
const TRAP_RING_COLOURS = { closer: '#ff5d5d', locker: '#ffb84d', cover: '#ff8a5d' };

// project maps the fixed world pitch onto the screen trapezoid; unproject maps back.
export function depthScale(y) {
  if (!PROJECTION.enabled) return PROJECTION.flatScale;
  const t = clamp((y - P.y) / P.h, 0, 1);
  return PROJECTION.minScale + t * (PROJECTION.maxScale - PROJECTION.minScale);
}

export function project(x, y) {
  const t = clamp((y - P.y) / P.h, 0, 1);
  const sy = PROJECTION.farY + t * (PROJECTION.nearY - PROJECTION.farY);
  const u = (x - P.x) / P.w;
  if (!PROJECTION.enabled) return { x: P.x + u * P.w, y: sy };
  const left = PROJECTION.farLeft + t * (PROJECTION.nearLeft - PROJECTION.farLeft);
  const right = PROJECTION.farRight + t * (PROJECTION.nearRight - PROJECTION.farRight);
  return { x: left + u * (right - left), y: sy };
}

export function unproject(sx, sy) {
  const t = clamp((sy - PROJECTION.farY) / (PROJECTION.nearY - PROJECTION.farY), 0, 1);
  const y = P.y + t * P.h;
  let u;
  if (!PROJECTION.enabled) u = (sx - P.x) / P.w;
  else {
    const left = PROJECTION.farLeft + t * (PROJECTION.nearLeft - PROJECTION.farLeft);
    const right = PROJECTION.farRight + t * (PROJECTION.nearRight - PROJECTION.farRight);
    u = (sx - left) / (right - left);
  }
  return { x: clamp(P.x + u * P.w, P.x, P.x + P.w), y };
}

export function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
}

export function ring(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
}

export function seg(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

export function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function ell(ctx, x, y, rx, ry) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7);
}

function pathWorld(ctx, pts, close = false) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const p = project(x, y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  if (close) ctx.closePath();
}

function segW(ctx, x1, y1, x2, y2) {
  pathWorld(ctx, [[x1, y1], [x2, y2]]); ctx.stroke();
}

function rectW(ctx, x, y, w, h) {
  pathWorld(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
}

function arcW(ctx, cx, cy, r, a0, a1, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  pathWorld(ctx, pts); ctx.stroke();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return { ctx, draw(state, ui) { drawScene(ctx, state, ui); } };
}

export function drawScene(ctx, s, ui = {}) {
  rect(ctx, 0, 0, VIEW.width, VIEW.height, s.pitch.surround);
  drawPitchMarkings(ctx, s.pitch);
  drawCrowd(ctx, s);
  const trap = pressTrapFor(s, 0) ?? pressTrapFor(s, 1);
  drawTrap(ctx, trap, false);
  drawTriangleLines(ctx, activeTriangle(s));
  drawAimLine(ctx, s, ui);
  const ordered = [...s.teams[0].players, ...s.teams[1].players].sort((a, b) => a.y - b.y);
  for (const p of ordered) drawPlayerShadow(ctx, s, p);
  for (const p of ordered) drawPlayer(ctx, s, p, trap);
  drawTrap(ctx, trap, true);
  drawGloveMarkers(ctx, s);
  drawBall(ctx, s.ball);
  drawControlledTag(ctx, s);
  drawRestartMarker(ctx, s);
}

function drawPitchMarkings(ctx, pt) {
  const bw = P.w / 12;
  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? pt.grassA : pt.grassB;
    rectW(ctx, P.x + i * bw, P.y, bw, P.h); ctx.fill();
  }
  ctx.strokeStyle = pt.line; ctx.lineWidth = 3.5;
  rectW(ctx, P.x, P.y, P.w, P.h); ctx.stroke();
  segW(ctx, P.centreX, P.y, P.centreX, P.y + P.h);
  arcW(ctx, P.centreX, P.centreY, P.circleR, 0, Math.PI * 2, 36);
  const centre = project(P.centreX, P.centreY);
  disc(ctx, centre.x, centre.y, 4, pt.line);
  for (const side of [0, 1]) {
    const lineX = side === 0 ? P.goalLineL : P.goalLineR;
    const dir = side === 0 ? 1 : -1;
    for (const [depth, half] of [[P.boxDepth, P.boxHalfH], [P.sixDepth, P.sixHalfH]]) {
      rectW(ctx, side === 0 ? lineX : lineX - depth, P.centreY - half, depth, half * 2); ctx.stroke();
    }
    const spotX = lineX + dir * P.spotDist;
    const spot = project(spotX, P.centreY);
    disc(ctx, spot.x, spot.y, 4, pt.line);
    const a0 = side === 0 ? -0.93 : Math.PI - 0.93;
    arcW(ctx, spotX, P.centreY, 42, a0, a0 + 1.86, 12);
    drawGoal(ctx, pt, lineX, dir);
  }
  const corners = [[P.x, P.y, 0], [P.x + P.w, P.y, Math.PI / 2], [P.x + P.w, P.y + P.h, Math.PI], [P.x, P.y + P.h, Math.PI * 1.5]];
  for (const [cx, cy, start] of corners) arcW(ctx, cx, cy, P.cornerR, start, start + Math.PI / 2, 6);
}

function drawGoal(ctx, pt, lineX, dir) {
  const netX = dir > 0 ? lineX - 22 : lineX;
  ctx.fillStyle = 'rgba(245,248,250,0.16)';
  rectW(ctx, netX, P.mouthY0, 22, P.mouthH); ctx.fill();
  ctx.strokeStyle = 'rgba(245,248,250,0.55)'; ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) segW(ctx, netX + i * 5.5, P.mouthY0, netX + i * 5.5, P.mouthY1);
  for (let i = 1; i < 6; i += 1) segW(ctx, netX, P.mouthY0 + i * 16, netX + 22, P.mouthY0 + i * 16);
  ctx.strokeStyle = pt.line; ctx.lineWidth = 3.5;
  rectW(ctx, netX, P.mouthY0, 22, P.mouthH); ctx.stroke();
  for (const my of [P.mouthY0, P.mouthY1]) {
    const post = project(lineX, my);
    const size = 7 * depthScale(my);
    rect(ctx, post.x - size / 2, post.y - size / 2, size, size, '#ffffff');
  }
}

export function drawKitSwatch(ctx, c, x, y, w, h, keeper = false) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.clip();
  rect(ctx, x, y, w, h, keeper ? c.accent : c.base);
  ctx.fillStyle = keeper ? c.base : c.accent;
  const pat = keeper ? 'band' : c.pattern;
  if (pat === 'hoops') for (let i = 0; i < 3; i += 1) ctx.fillRect(x, y + h * (0.22 + i * 0.26), w, h * 0.13);
  else if (pat === 'stripes') for (let i = 0; i < 3; i += 1) ctx.fillRect(x + w * (0.2 + i * 0.26), y, w * 0.12, h);
  else if (pat === 'sash') {
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.72); ctx.lineTo(x + w, y + h * 0.1);
    ctx.lineTo(x + w, y + h * 0.34); ctx.lineTo(x, y + h * 0.96);
    ctx.closePath(); ctx.fill();
  } else if (pat === 'halves') ctx.fillRect(x + w / 2, y, w / 2, h);
  else if (pat === 'quarters') {
    ctx.fillRect(x + w / 2, y, w / 2, h / 2);
    ctx.fillRect(x, y + h / 2, w / 2, h / 2);
  } else ctx.fillRect(x, y + h * 0.12, w, h * 0.1);
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,16,24,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.stroke();
}

export function activeTriangle(s) {
  const team = s.ball.passFrom?.team ?? s.ball.owner?.team;
  if (team === undefined || team === null) return null;
  const tri = triangleFor(s, team);
  return tri && chainMatchesTriangle(s.tracker, tri) ? tri : null;
}

function drawTrap(ctx, trap, ringsOnly) {
  if (!trap) return;
  const cp = project(trap.carrier.x, trap.carrier.y);
  const cs = depthScale(trap.carrier.y);
  for (const role of TRAP.roles) {
    const pr = trap[role];
    const pp = project(pr.x, pr.y);
    if (ringsOnly) {
      ctx.strokeStyle = TRAP_RING_COLOURS[role]; ctx.lineWidth = 3.5;
      ring(ctx, pp.x, pp.y, 22 * depthScale(pr.y));
      continue;
    }
    const dx = cp.x - pp.x;
    const dy = cp.y - pp.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = (-dy / len) * 30 * cs;
    const py = (dx / len) * 30 * cs;
    ctx.fillStyle = 'rgba(255,93,93,0.16)';
    ctx.beginPath();
    ctx.moveTo(pp.x, pp.y); ctx.lineTo(cp.x + px, cp.y + py); ctx.lineTo(cp.x - px, cp.y - py);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,93,93,0.8)'; ctx.lineWidth = 3; ctx.stroke();
  }
}

function drawTriangleLines(ctx, tri) {
  if (!tri) return;
  const [a, b, c] = tri.players;
  ctx.strokeStyle = 'rgba(255,217,77,0.95)'; ctx.lineWidth = 4;
  pathWorld(ctx, [[a.x, a.y], [b.x, b.y], [c.x, c.y]], true); ctx.stroke();
  ctx.lineWidth = 3;
  for (const p of tri.players) {
    const pp = project(p.x, p.y);
    ring(ctx, pp.x, pp.y, 24 * depthScale(p.y));
  }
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
    const kpS = project(kp.x, kp.y);
    const gS = project(gx, gy);
    const gs = depthScale(gy);
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4;
    seg(ctx, kpS.x, kpS.y, gS.x, gS.y);
    ring(ctx, gS.x, gS.y, RENDER.gloveR * gs);
    disc(ctx, gS.x, gS.y, 4 * gs, '#ffd94d');
  }
}

function staminaBar(ctx, sx, sy, s, stamina, colour) {
  const w = 40 * s;
  rect(ctx, sx - w / 2, sy, w, 7 * s, 'rgba(10,18,28,0.85)');
  rect(ctx, sx - w / 2, sy, w * (stamina / 100), 7 * s, stamina < 25 ? '#ff5d5d' : colour);
}

function drawPlayerShadow(ctx, s, p) {
  const pp = project(p.x, p.y);
  const sc = depthScale(p.y);
  ctx.fillStyle = 'rgba(8,14,10,0.35)';
  ell(ctx, pp.x, pp.y + 20 * sc, 20 * sc, 6 * sc); ctx.fill();
  ctx.strokeStyle = s.teams[p.team].club.base; ctx.lineWidth = 4;
  ell(ctx, pp.x, pp.y + 20 * sc, 20 * sc, 7 * sc); ctx.stroke();
  if (p.team === 0 && p.index === s.controlled) {
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.5;
    ell(ctx, pp.x, pp.y + 20 * sc, 30 * sc, 11 * sc); ctx.stroke();
  }
}

function drawPlayer(ctx, s, p, trap = null) {
  const club = s.teams[p.team].club;
  const pp = project(p.x, p.y);
  const sc = depthScale(p.y);
  const dive = p.role === 'GK' ? keeperDiveState(s, p.team) : 'idle';
  if (dive === 'diving' || dive === 'beaten') {
    const ang = Math.atan2(s.ball.y - p.y, s.ball.x - p.x);
    const st = (22 + Math.min(1, (p.speedNow ?? 0) / KEEPER.maxSpeed) * 26) * sc;
    ctx.save(); ctx.translate(pp.x, pp.y); ctx.rotate(ang);
    drawKitSwatch(ctx, club, -st, -11 * sc, st * 2, 22 * sc, true);
    ctx.restore();
    disc(ctx, pp.x + Math.cos(ang) * (st + 7 * sc), pp.y + Math.sin(ang) * (st + 7 * sc), 7 * sc, skinOf(p));
    return;
  }
  const w = RENDER.playerW * sc;
  drawKitSwatch(ctx, club, pp.x - w / 2, pp.y - 20 * sc, w, RENDER.playerH * sc, p.role === 'GK');
  disc(ctx, pp.x, pp.y - 27 * sc, 8 * sc, skinOf(p));
  ctx.fillStyle = '#241a12';
  ctx.beginPath(); ctx.arc(pp.x, pp.y - 29 * sc, 8 * sc, Math.PI, Math.PI * 2); ctx.fill();
  disc(ctx, pp.x + Math.cos(p.facing) * 20 * sc, pp.y + Math.sin(p.facing) * 20 * sc, 3 * sc, '#ffffff');
  if (trap && TRAP.roles.some((role) => trap[role] === p)) staminaBar(ctx, pp.x, pp.y + 24 * sc, sc, p.stamina, '#ffb84d');
}

function drawControlledTag(ctx, s) {
  const p = s.teams[0].players[s.controlled];
  if (!p) return;
  const pp = project(p.x, p.y);
  const sc = depthScale(p.y);
  ctx.font = '700 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(p.name).width + 14;
  ctx.fillStyle = 'rgba(10,18,28,0.88)';
  ctx.beginPath(); ctx.roundRect(pp.x - w / 2, pp.y - 64 * sc, w, 22, 6); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(p.name, pp.x, pp.y - 64 * sc + 16);
  staminaBar(ctx, pp.x, pp.y + 24 * sc, sc, p.stamina, '#7be07b');
}

export function aimModel(s, ui = {}) {
  const b = s.ball;
  if (b.passTarget) return { x: b.passTarget.x, y: b.passTarget.y, kind: 'pass' };
  if (!ui.showAim || !b.owner || b.owner.team !== 0) return null;
  return { x: clamp(ui.aimX ?? b.x, P.x, P.x + P.w), y: clamp(ui.aimY ?? b.y, P.y, P.y + P.h), kind: 'mouse' };
}

function ballScreen(b) {
  const pp = project(b.x, b.y);
  const sc = depthScale(b.y);
  return { x: pp.x, y: pp.y - b.z * RENDER.ballRise * sc, groundY: pp.y, sc };
}

function drawAimLine(ctx, s, ui) {
  const aim = aimModel(s, ui);
  if (!aim) return;
  const from = ballScreen(s.ball);
  const to = project(aim.x, aim.y);
  const ts = depthScale(aim.y);
  const col = aim.kind === 'pass' ? '#4dd8ff' : '#ffd94d';
  ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.setLineDash([10, 6]);
  seg(ctx, from.x, from.y, to.x, to.y);
  ctx.setLineDash([]);
  if (aim.kind === 'pass') {
    ell(ctx, to.x, to.y + 16 * ts, (20 + Math.sin(s.tick * 0.3) * 2) * ts, 8 * ts); ctx.stroke();
  }
  ctx.lineWidth = 4;
  ring(ctx, to.x, to.y, 16 * ts);
  ctx.beginPath();
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    ctx.moveTo(to.x + dx * 19 * ts, to.y + dy * 19 * ts);
    ctx.lineTo(to.x + dx * 27 * ts, to.y + dy * 27 * ts);
  }
  ctx.stroke();
  disc(ctx, to.x, to.y, 3.5 * ts, col);
}

function drawBall(ctx, b) {
  const offset = shadowOffset(b);
  const here = ballScreen(b);
  ctx.fillStyle = 'rgba(8,14,10,0.4)';
  ell(ctx, here.x + offset * 0.5 * here.sc, here.groundY + 8 * here.sc + offset * 0.35 * here.sc, 13 * here.sc, 4.5 * here.sc);
  ctx.fill();
  const trailPts = b.arcTrail.map((pt) => {
    const pp = project(pt.x, pt.y);
    const ps = depthScale(pt.y);
    return { x: pp.x, y: pp.y - pt.z * RENDER.ballRise * ps, groundY: pp.y, ps, z: pt.z };
  });
  trailPts.forEach((pt, i) => {
    const fade = 0.25 + (i / Math.max(1, trailPts.length)) * 0.55;
    ctx.fillStyle = `rgba(8,14,10,${fade * 0.4})`;
    ell(ctx, pt.x, pt.groundY + 8 * pt.ps, 7 * pt.ps, 2.8 * pt.ps); ctx.fill();
  });
  if (trailPts.length > 1) {
    const width = 5 + Math.max(...trailPts.map((pt) => pt.z)) * 0.16;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [style, w] of [['rgba(20,24,31,0.55)', width + 2.5], ['rgba(255,255,255,0.92)', width]]) {
      ctx.strokeStyle = style; ctx.lineWidth = w;
      ctx.beginPath();
      trailPts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
      ctx.lineTo(here.x, here.y); ctx.stroke();
    }
  }
  if (b.shot && b.shot.apexPx >= 20 && trailPts.length > 0) {
    let apex = trailPts[0];
    for (const pt of trailPts) if (pt.z > apex.z) apex = pt;
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3.5;
    ring(ctx, apex.x, apex.y, RENDER.apexRingR * apex.ps);
  }
  const r = (RENDER.ballR + b.z * RENDER.ballZScale) * here.sc;
  disc(ctx, here.x, here.y, r, '#ffffff');
  ctx.strokeStyle = '#14181f'; ctx.lineWidth = 3;
  ring(ctx, here.x, here.y, r);
  const spin = (b.x + b.y) * 0.03;
  for (let i = 0; i < 3; i += 1) {
    const ang = spin + (i * Math.PI * 2) / 3;
    disc(ctx, here.x + Math.cos(ang) * r * 0.45, here.y + Math.sin(ang) * r * 0.45, r * 0.24, '#14181f');
  }
}

function drawRestartMarker(ctx, s) {
  if (s.phase !== 'restart' || !s.restart) return;
  const pp = project(s.restart.x, s.restart.y);
  const sc = depthScale(s.restart.y);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
  ring(ctx, pp.x, pp.y, 16 * sc);
  ctx.font = '700 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  const label = s.restart.kind.toUpperCase();
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = 'rgba(10,18,28,0.9)';
  ctx.beginPath(); ctx.roundRect(pp.x - w / 2, pp.y - 46 * sc, w, 26, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, pp.x, pp.y - 46 * sc + 19);
}
