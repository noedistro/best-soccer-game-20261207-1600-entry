// Match HUD: broadcast scoreboard, pills, banner, ball readout, programme, full-time.
import { DIFFICULTY, ONE_TOUCH_MAX_HOLD, PITCH, SHAPE, SYSTEMS, VIEW } from './config.js';
import { ballTelemetry, beatenPhrase } from './arcshot.js';
import { CLUBS } from './clubs.js';
import { FEATS, featCount } from './feats.js';
import { MOVES, moveById } from './moves.js';
import { pitchById, pitchEffectText } from './pitches.js';
import { clockText, minuteOf, possessionPercents } from './match.js';
import { teamStamina } from './stamina.js';
import { pressTrapFor } from './ai.js';
import { cupOpponent, nextFixture, seasonTable } from './league.js';
import { activeTriangle, disc, drawKitSwatch, rect, ring, seg } from './render.js';

const INK = '#f4f7fa';
const PLATE = 'rgba(10,18,28,0.9)';
const PLATE_EDGE = 'rgba(244,247,250,0.35)';
const GOLD = '#ffd94d';
const MUTED = '#b9c7d6';
const CYAN = '#7be0d3';
const FAIR = 'FAIR PLAY · same stamina · keeper reacts, never teleports · no offside';

export const SCORER_PLATE = { x: 370, y: 64, w: 540, h: 88 };

function plate(ctx, x, y, w, h, fill = PLATE) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = PLATE_EDGE; ctx.lineWidth = 2; ctx.stroke();
}

function text(ctx, value, x, y, size, colour = INK, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

function fitSize(ctx, value, maxWidth, size, weight = 800, min = 13) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const width = ctx.measureText(value).width;
  return width <= maxWidth ? size : Math.max(min, Math.floor(size * (maxWidth / width)));
}

function drawButton(ctx, btn, fill, size, colour = INK) {
  plate(ctx, btn.x, btn.y, btn.w, btn.h, fill);
  text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + size * 0.36, size, colour, 'center', 900);
}

function opponentName(s) {
  const fx = nextFixture(s);
  return CLUBS[fx ? (fx.home === s.playerClub ? fx.away : fx.home) : cupOpponent(s)].name;
}

function drawTableRows(ctx, s, y0, step, hl, drawRow) {
  seasonTable(s).forEach((r, i) => {
    const y = y0 + i * step;
    if (r.clubIndex === s.playerClub) rect(ctx, hl[0], y + hl[1], hl[2], hl[3], 'rgba(255,217,77,0.16)');
    drawRow(r, i, y);
  });
}

export function scoreboardModel(s) {
  return { homeShort: s.teams[0].club.short, awayShort: s.teams[1].club.short, scoreText: `${s.score[0]}-${s.score[1]}`, clock: clockText(s) };
}

export function trapStatus(s) {
  for (const team of [0, 1]) if (pressTrapFor(s, team)) return { team, short: s.teams[team].club.short };
  return null;
}

export function drawScoreboard(ctx, s) {
  const m = scoreboardModel(s);
  plate(ctx, 300, 6, 656, 54);
  text(ctx, `${minuteOf(s)}'`, 316, 41, 28, GOLD, 'left', 900);
  text(ctx, m.clock.split('·')[1]?.trim() ?? '', 316, 57, 13, MUTED, 'left', 700);
  for (const [c, short, x] of [[s.teams[0].club, m.homeShort, 466], [s.teams[1].club, m.awayShort, 742]]) {
    rect(ctx, x, 15, 72, 36, c.base);
    text(ctx, short, x + 36, 41, 22, '#ffffff', 'center', 900);
  }
  text(ctx, m.scoreText, 640, 46, 44, INK, 'center', 900);
  text(ctx, s.difficulty.name, 948, 42, 16, MUTED, 'right', 700);
}

function drawShapePill(ctx, s) {
  plate(ctx, 14, 6, 140, 54);
  const sh = s.shape[0].value;
  text(ctx, `SHAPE ${sh}/${SHAPE.cap}`, 84, 31, 20);
  for (let i = 0; i < SHAPE.cap; i += 1) rect(ctx, 34 + i * 22, 38, 16, 10, i < sh ? GOLD : 'rgba(244,247,250,0.22)');
}

function drawStaminaPill(ctx, s) {
  plate(ctx, 162, 6, 132, 54);
  const st = Math.round(teamStamina(s.teams[0].players));
  text(ctx, `STAMINA ${st}`, 228, 31, 20);
  rect(ctx, 176, 40, 104, 8, 'rgba(244,247,250,0.22)');
  rect(ctx, 176, 40, 104 * (st / 100), 8, st < 25 ? '#ff5d5d' : '#7be07b');
}

function drawLedger(ctx, s) {
  plate(ctx, 960, 6, 306, 54);
  const tr = trapStatus(s);
  if (tr) text(ctx, `${SYSTEMS.trap.toUpperCase()} ON · ${tr.short}`, 1113, 32, 20, '#ff8a8a', 'center', 900);
  else text(ctx, `POS ${possessionPercents(s)[0]}% · SHOTS ${s.stats[0].shots}-${s.stats[1].shots}`, 1113, 32, 20);
  const sub = `MOVES ${Object.keys(s.stats[0].moves).length}/${MOVES.length} · ${s.pitch.name}`;
  text(ctx, sub, 1113, 53, fitSize(ctx, sub, 290, 16, 700, 14), MUTED, 'center', 700);
}

export function telemetryParts(s) {
  const b = s.ball;
  if (s.phase !== 'play' || b.owner || (!b.passTarget && !b.shot)) return [];
  const t = ballTelemetry(b);
  const parts = [`BALL ${Math.round(t.speedPxS)} px/s`];
  if (b.shot) parts.push(`APEX ${Math.round(t.apexPx)}px`);
  parts.push(`POWER ${t.powerPct}%`);
  if (t.curlDir !== 0) parts.push(`CURL ${t.curlDir > 0 ? '→' : '←'}`);
  const mt = b.passMeta;
  if (mt && mt.inTriangle && mt.holdSeconds <= ONE_TOUCH_MAX_HOLD) parts.push('ONE-TOUCH');
  return parts;
}

export function telemetryLine(s) {
  const parts = telemetryParts(s);
  return parts.length ? parts.join(' · ') : null;
}

function drawBallReadout(ctx, s) {
  const parts = telemetryParts(s);
  if (!parts.length) return;
  plate(ctx, 962, 64, 304, 38, 'rgba(8,20,28,0.94)');
  let line = parts[0];
  ctx.font = '900 24px system-ui, sans-serif';
  for (const part of parts.slice(1)) {
    const candidate = `${line} · ${part}`;
    if (ctx.measureText(candidate).width > 284) break;
    line = candidate;
  }
  text(ctx, line, 1114, 91, 24, CYAN, 'center', 900);
}

export function bannerModel(s) {
  if (s.phase === 'goal') return null;
  const bn = s.banner && s.banner.untilTick > s.tick ? s.banner : null;
  const mv = bn ? moveById(bn.moveId) : null;
  const tri = activeTriangle(s);
  if (tri) {
    const mt = s.ball.passMeta;
    const tag = mt && mt.inTriangle && mt.holdSeconds <= ONE_TOUCH_MAX_HOLD ? ' · one-touch' : '';
    const sub = tri.players.map((p) => p.name).join(' · ') + tag;
    if (mv && bn.moveId === 'brinepool-triangle') return { headline: `${mv.name} — Shape +1`, sub, move: null };
    return { headline: `${SYSTEMS.triangle} LIVE`, sub, move: mv ? `${mv.name} Shape +1` : null };
  }
  if (!mv) return null;
  return { headline: `${mv.name} — Shape +1`, sub: s.teams[bn.team].club.name, move: null };
}

function drawMoveBanner(ctx, s) {
  const m = bannerModel(s);
  if (!m) return;
  plate(ctx, 330, 64, 620, 60, 'rgba(20,34,52,0.94)');
  rect(ctx, 330, 64, 6, 60, GOLD);
  const hl = m.headline.toUpperCase();
  text(ctx, hl, 640, 94, fitSize(ctx, hl, 580, 30, 900, 24), GOLD, 'center', 900);
  let subLine = m.sub;
  if (m.move) {
    const candidate = `${m.sub} · ${m.move}`;
    ctx.font = '700 16px system-ui, sans-serif';
    if (ctx.measureText(candidate).width <= 580) subLine = candidate;
  }
  text(ctx, subLine, 640, 116, fitSize(ctx, subLine, 580, 17, 700, 16), INK, 'center', 700);
}

export function drawScorerPlate(ctx, s) {
  if (s.phase !== 'goal' || !s.scorerPlate) return;
  const p = s.scorerPlate;
  plate(ctx, SCORER_PLATE.x, SCORER_PLATE.y, SCORER_PLATE.w, SCORER_PLATE.h, 'rgba(12,26,20,0.97)');
  text(ctx, 'GOAL!', 640, SCORER_PLATE.y + 40, 54, GOLD, 'center', 900);
  const mv = p.moveId ? moveById(p.moveId) : null;
  const ph = beatenPhrase(p.beatenBy);
  const line = `${p.name} ${p.minute}'${mv ? ` · ${mv.name}` : ''}${ph ? ` · ${ph}` : ''}`;
  text(ctx, line, 640, SCORER_PLATE.y + 64, fitSize(ctx, line, 500, 24, 800, 20));
  if (p.apexPx >= 20) text(ctx, `APEX ${Math.round(p.apexPx)}px · POWER ${p.powerPct}%`, 640, SCORER_PLATE.y + 84, 20, CYAN);
}

function drawHalftimePlate(ctx, s) {
  if (s.phase !== 'halftime') return;
  plate(ctx, 440, 300, 400, 130);
  text(ctx, 'HALF TIME', 640, 358, 44, INK, 'center', 900);
  text(ctx, `${s.teams[0].club.short} ${s.score[0]}-${s.score[1]} ${s.teams[1].club.short}`, 640, 402, 30, GOLD);
}

export function drawPaused(ctx) {
  rect(ctx, 0, 0, VIEW.width, VIEW.height, 'rgba(6,10,16,0.55)');
  plate(ctx, 440, 300, 400, 120);
  text(ctx, 'PAUSED', 640, 354, 44, INK, 'center', 900);
  text(ctx, 'P or Enter to resume', 640, 392, 22, GOLD, 'center', 700);
}

function drawBottomStrip(ctx, s) {
  rect(ctx, 0, 664, VIEW.width, 56, 'rgba(8,14,22,0.95)');
  text(ctx, FAIR, 14, 692, 16, INK, 'left', 700);
  text(ctx, 'WASD · J pass · L shoot · Space press · Q switch · P pause · M mute', 1266, 692, 16, GOLD, 'right', 700);
  text(ctx, `MOVES ${Object.keys(s.stats[0].moves).length}/${MOVES.length} · ${s.pitch.name}`, 14, 714, 16, MUTED, 'left', 700);
  text(ctx, pitchEffectText(s.pitch), 1266, 714, 16, GOLD, 'right', 700);
}

export function drawMatchHud(ctx, s) {
  drawScoreboard(ctx, s); drawShapePill(ctx, s); drawStaminaPill(ctx, s);
  drawLedger(ctx, s); drawBallReadout(ctx, s); drawMoveBanner(ctx, s);
  drawScorerPlate(ctx, s); drawHalftimePlate(ctx, s); drawBottomStrip(ctx, s);
}

function drawPips(ctx, label, value, x, y) {
  text(ctx, label, x, y + 4, 11, MUTED, 'left', 700);
  for (let i = 0; i < 5; i += 1) disc(ctx, x + 38 + i * 10, y, 3.6, i < value ? GOLD : 'rgba(244,247,250,0.2)');
}

function drawClubCell(ctx, c, x, y, w, h, isPlayer) {
  plate(ctx, x, y, w, h, isPlayer ? 'rgba(24,44,40,0.96)' : PLATE);
  if (isPlayer) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.stroke();
    text(ctx, 'YOU', x + 30, y + 62, 13, GOLD, 'center', 900);
  }
  disc(ctx, x + 30, y + 28, 19, c.base);
  ctx.strokeStyle = c.accent; ctx.lineWidth = 3;
  ring(ctx, x + 30, y + 28, 19);
  text(ctx, c.short, x + 30, y + 34, 14, c.accent, 'center', 900);
  text(ctx, c.name, x + 58, y + 26, fitSize(ctx, c.name, w - 160, 22), INK, 'left');
  text(ctx, pitchById(c.homePitch).name, x + 58, y + 46, 14, MUTED, 'left', 700);
  [['PACE', c.ratings.pace, 58], ['PRESS', c.ratings.press, 148], ['FINISH', c.ratings.finish, 238]]
    .forEach(([label, value, dx]) => drawPips(ctx, label, value, x + dx, y + 68));
  drawKitSwatch(ctx, c, x + w - 58, y + 10, 44, 32);
}

function drawArcDiagram(ctx, x, y) {
  ctx.strokeStyle = CYAN; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x + 12, y + 28);
  ctx.quadraticCurveTo(x + 118, y - 18, x + 222, y + 20); ctx.stroke();
  ctx.strokeStyle = 'rgba(244,247,250,0.5)'; ctx.lineWidth = 1.5;
  seg(ctx, x + 12, y + 32, x + 222, y + 32);
  disc(ctx, x + 118, y + 2, 6, '#ffffff');
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
  ring(ctx, x + 118, y + 2, 10);
  rect(ctx, x + 228, y + 8, 5, 24, '#ff5d5d');
  ring(ctx, x + 208, y + 24, 6);
}

function drawTrapDiagram(ctx, x, y) {
  const cr = { x: x + 215, y: y + 16 };
  for (const pr of [{ x: x + 40, y: y + 4 }, { x: x + 70, y: y + 28 }, { x: x + 120, y: y + 2 }]) {
    ctx.fillStyle = 'rgba(255,93,93,0.2)';
    ctx.beginPath();
    ctx.moveTo(pr.x, pr.y); ctx.lineTo(cr.x, cr.y - 9); ctx.lineTo(cr.x, cr.y + 9);
    ctx.closePath(); ctx.fill();
    disc(ctx, pr.x, pr.y, 6, '#ff5d5d');
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2;
    ring(ctx, pr.x, pr.y, 10);
  }
  disc(ctx, cr.x, cr.y, 6, '#ffffff');
  rect(ctx, x + 28, y + 32, 26, 4, '#7be07b');
}

function drawTriangleDiagram(ctx, x, y) {
  const pts = [[x + 15, y + 26], [x + 215, y + 26], [x + 115, y + 2]];
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.closePath(); ctx.stroke();
  for (const [px, py] of pts) disc(ctx, px, py, 6, '#ffffff');
  disc(ctx, x + 115, y + 26, 4.5, CYAN);
}

export function drawHowWePlay(ctx) {
  plate(ctx, 36, 496, 722, 92, 'rgba(16,30,46,0.97)');
  text(ctx, 'HOW WE PLAY', 56, 520, 18, GOLD, 'left', 900);
  [[drawArcDiagram, SYSTEMS.arc], [drawTrapDiagram, SYSTEMS.trap], [drawTriangleDiagram, SYSTEMS.triangle]].forEach(([draw, label], i) => {
    draw(ctx, 48 + i * 240, 526);
    text(ctx, label, 163 + i * 240, 580, 18);
  });
  text(ctx, 'arc beats the dive · trap breaks when legs go · triangle speeds the pass', 742, 520, 14, MUTED, 'right', 700);
}

export function programmeButtons() {
  return [
    { id: 'play', x: 500, y: 596, w: 320, h: 72, label: 'PLAY — Enter' },
    ...DIFFICULTY.map((e, i) => ({ id: `difficulty-${i}`, x: 36 + i * 128, y: 606, w: 120, h: 48, label: e.name })),
  ];
}

export function drawProgramme(ctx, s, ui = {}) {
  rect(ctx, 0, 0, VIEW.width, VIEW.height, '#101c2a');
  rect(ctx, 0, 0, VIEW.width, 104, '#17324a');
  text(ctx, `TIDELINE LEAGUE — ${CLUBS.length} CLUBS`, 640, 62, 54, INK, 'center', 900);
  text(ctx, `90-second matches · ${MOVES.length} named moves · ${FEATS.length} feats · passes build Shape`, 640, 92, 21, GOLD, 'center', 700);
  CLUBS.forEach((club, i) => drawClubCell(ctx, club, 36 + (i % 2) * 362, 120 + Math.floor(i / 2) * 94, 352, 86, i === s.playerClub));
  drawHowWePlay(ctx);
  plate(ctx, 770, 120, 474, 446);
  text(ctx, 'LEAGUE TABLE', 794, 154, 26, INK, 'left', 900);
  text(ctx, 'P  W  D  L   GD  PTS', 1220, 154, 16, MUTED, 'right', 700);
  drawTableRows(ctx, s, 188, 34, [782, -22, 450, 30], (r, i, y) => {
    text(ctx, `${i + 1}. ${r.club.short}`, 794, y, 20, INK, 'left');
    text(ctx, `${r.p}  ${r.w}  ${r.d}  ${r.l}   ${r.gd >= 0 ? '+' : ''}${r.gd}  ${r.pts}`, 1220, y, 20, INK, 'right', 700);
  });
  const feats = featCount(s.agg);
  text(ctx, `FEATS ${feats}/${FEATS.length}`, 794, 482, 24, GOLD, 'left', 900);
  rect(ctx, 794, 494, 426, 10, 'rgba(244,247,250,0.2)');
  rect(ctx, 794, 494, 426 * (feats / FEATS.length), 10, GOLD);
  const fx = nextFixture(s);
  const fxText = s.finished ? 'SEASON COMPLETE — new season on PLAY' : fx ? `NEXT: vs ${opponentName(s)} · Round ${fx.round}` : `CUP FINAL: vs ${opponentName(s)}`;
  text(ctx, fxText, 794, 540, 21, INK, 'left');
  const di = ui.difficultyIndex ?? s.difficultyIndex ?? 1;
  for (const btn of programmeButtons()) {
    if (btn.id === 'play') drawButton(ctx, btn, '#14532d', 34);
    else drawButton(ctx, btn, btn.id === `difficulty-${di}` ? '#7a5b12' : PLATE, 19, btn.id === `difficulty-${di}` ? INK : MUTED);
  }
  text(ctx, '7 fixtures + cup final · keys 1-3 · WASD · J pass · L shoot · Space press · Q switch', 640, 684, 14, MUTED, 'center', 700);
  text(ctx, FAIR, 640, 700, 16, INK, 'center', 700);
}

export function fulltimeButtons(s) {
  let nl = 'NEXT — Enter';
  if (s?.finished) nl = 'NEW SEASON — Enter';
  else if (s) nl = `${nextFixture(s) ? 'NEXT' : 'CUP FINAL'}: vs ${opponentName(s)} — Enter`;
  return [
    { id: 'next', x: 300, y: 556, w: 400, h: 64, label: nl },
    { id: 'rematch', x: 720, y: 556, w: 260, h: 64, label: 'REMATCH — R' },
  ];
}

function drawShotChart(ctx, s) {
  plate(ctx, 664, 380, 400, 160, 'rgba(16,30,46,0.97)');
  text(ctx, 'SHOT CHART', 680, 404, 18, GOLD, 'left', 900);
  const [cx, cy, cw, ch] = [680, 412, 368, 112];
  rect(ctx, cx, cy, cw, ch, '#1d4d2e');
  ctx.strokeStyle = 'rgba(244,247,250,0.8)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(cx, cy, cw, ch);
  seg(ctx, cx + cw / 2, cy, cx + cw / 2, cy + ch);
  ring(ctx, cx + cw / 2, cy + ch / 2, 14);
  for (const bx of [cx, cx + cw - 34]) ctx.strokeRect(bx, cy + ch / 2 - 24, 34, 48);
  for (const team of [0, 1]) {
    for (const sh of s.stats[team].shotLog) {
      const px = cx + ((sh.x - PITCH.x) / PITCH.w) * cw;
      const py = cy + ((sh.y - PITCH.y) / PITCH.h) * ch;
      disc(ctx, px, py, 4, sh.onTarget ? GOLD : '#8a97a5');
      if (sh.goal) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ring(ctx, px, py, 7);
      }
    }
  }
  text(ctx, 'gold on target · grey off · ring goal', 864, 536, 12, MUTED, 'center', 700);
}

export function drawFullTime(ctx, s, season, ui = {}) {
  rect(ctx, 0, 0, VIEW.width, VIEW.height, 'rgba(6,10,16,0.74)');
  plate(ctx, 190, 52, 900, 616, 'rgba(10,20,32,0.97)');
  text(ctx, 'FULL TIME', 640, 132, 64, INK, 'center', 900);
  text(ctx, `${s.teams[0].club.name.toUpperCase()} ${s.score[0]}–${s.score[1]} ${s.teams[1].club.name.toUpperCase()}`, 640, 190, 38, GOLD, 'center', 900);
  if (s.winner === 'shared') text(ctx, 'SHARED CUP — honours even after golden goal', 640, 226, 22);
  const scorerLine = s.scorers.map((sc) => `${sc.name} ${sc.minute}'`).join(' · ') || 'No goals — a harbour stalemate';
  text(ctx, scorerLine, 640, 258, fitSize(ctx, scorerLine, 850, 21), '#dbe7f2', 'center', 700);
  const pills = [
    [`SHOTS ${s.stats[0].shots}`, 'on target ' + s.stats[0].onTarget],
    [`POSSESSION ${possessionPercents(s)[0]}%`, 'of the ball'],
    [`MOVES ${Object.keys(s.stats[0].moves).length}/${MOVES.length}`, 'named moves'],
    [`FEATS ${season ? featCount(season.agg) : 0}/${FEATS.length}`, 'season feats'],
  ];
  pills.forEach(([main, sub], i) => {
    const x = 222 + i * 216;
    plate(ctx, x, 286, 200, 68, 'rgba(20,38,58,0.95)');
    text(ctx, main, x + 100, 322, fitSize(ctx, main, 176, 20, 900), INK, 'center', 900);
    text(ctx, sub, x + 100, 346, 15, MUTED, 'center', 700);
  });
  if (season) {
    text(ctx, 'LEAGUE TABLE', 240, 392, 22, INK, 'left', 900);
    drawTableRows(ctx, season, 422, 17, [230, -14, 410, 19], (r, i, y) => {
      const mine = r.clubIndex === season.playerClub;
      text(ctx, `${i + 1}. ${r.club.short}  P${r.p} W${r.w} D${r.d} L${r.l} GD${r.gd >= 0 ? '+' : ''}${r.gd} Pts ${r.pts}`, 240, y, 16, mine ? GOLD : '#dbe7f2', 'left', mine ? 800 : 600);
    });
  }
  drawShotChart(ctx, s);
  for (const btn of fulltimeButtons(season)) drawButton(ctx, btn, btn.id === 'next' ? '#14532d' : PLATE, btn.id === 'next' ? 21 : 24);
}
