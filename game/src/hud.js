// Match HUD and screens: scoreboard, Shape and stamina pills, banners, programme and full-time.
import { DIFFICULTY, SHAPE, VIEW } from './config.js';
import { CLUBS } from './clubs.js';
import { FEATS, featCount } from './feats.js';
import { MOVES, moveById } from './moves.js';
import { pitchById, pitchEffectText } from './pitches.js';
import { clockText, possessionPercents } from './match.js';
import { teamStamina } from './stamina.js';
import { cupOpponent, nextFixture, seasonTable } from './league.js';
import { drawKitSwatch } from './render.js';

const INK = '#f4f7fa';
const PLATE = 'rgba(10,18,28,0.9)';
const PLATE_EDGE = 'rgba(244,247,250,0.35)';
const GOLD = '#ffd94d';

function plate(ctx, x, y, w, h, fill = PLATE) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PLATE_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, value, x, y, size, colour = INK, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

export function drawScoreboard(ctx, state) {
  const home = state.teams[0].club;
  const away = state.teams[1].club;
  plate(ctx, 424, 6, 442, 52);
  text(ctx, state.difficulty.name, 436, 29, 15, '#b9c7d6', 'left');
  text(ctx, `${home.short} ${state.score[0]}-${state.score[1]} ${away.short}`, 592, 44, 30, INK, 'center', 800);
  text(ctx, clockText(state), 856, 29, 17, GOLD, 'right');
}

export function drawShapePill(ctx, state) {
  plate(ctx, 14, 8, 212, 44);
  const shape = state.shape[0].value;
  text(ctx, `SHAPE ${shape}/${SHAPE.cap}`, 26, 37, 20, INK, 'left', 800);
  for (let i = 0; i < SHAPE.cap; i += 1) {
    ctx.fillStyle = i < shape ? GOLD : 'rgba(244,247,250,0.22)';
    ctx.fillRect(152 + i * 14, 22, 10, 16);
  }
}

export function drawStaminaPill(ctx, state) {
  plate(ctx, 236, 8, 188, 44);
  const stamina = Math.round(teamStamina(state.teams[0].players));
  text(ctx, `STAMINA ${stamina}`, 248, 29, 19, INK, 'left', 800);
  ctx.fillStyle = 'rgba(244,247,250,0.22)';
  ctx.fillRect(248, 37, 164, 7);
  ctx.fillStyle = stamina < 25 ? '#ff5d5d' : '#7be07b';
  ctx.fillRect(248, 37, 164 * (stamina / 100), 7);
}

export function drawLedger(ctx, state) {
  plate(ctx, 876, 8, 390, 44);
  const possession = possessionPercents(state);
  const moves = Object.keys(state.stats[0].moves).length;
  text(ctx, `POS ${possession[0]}% · SHOTS ${state.stats[0].shots}-${state.stats[1].shots} · MOVES ${moves}/${MOVES.length}`, 1071, 38, 20, INK, 'center', 800);
}

export function drawMoveBanner(ctx, state) {
  if (state.phase === 'goal') return;
  if (!state.banner || state.banner.untilTick <= state.tick) return;
  const move = moveById(state.banner.moveId);
  if (!move) return;
  plate(ctx, 360, 66, 560, 56, 'rgba(20,34,52,0.94)');
  text(ctx, `${move.name.toUpperCase()} — Shape +1`, 640, 104, 34, GOLD, 'center', 800);
}

export function drawScorerPlate(ctx, state) {
  if (state.phase !== 'goal' || !state.scorerPlate) return;
  plate(ctx, 350, 252, 580, 168, 'rgba(12,26,20,0.97)');
  text(ctx, 'GOAL!', 640, 330, 72, GOLD, 'center', 900);
  const plateInfo = state.scorerPlate;
  const move = plateInfo.moveId ? moveById(plateInfo.moveId) : null;
  const suffix = move ? ` · ${move.name}` : '';
  text(ctx, `${plateInfo.name} ${plateInfo.minute}'${suffix}`, 640, 374, 30, INK, 'center', 800);
  text(ctx, `${state.teams[0].club.short} ${state.score[0]}-${state.score[1]} ${state.teams[1].club.short}`, 640, 406, 24, '#b9c7d6', 'center');
}

export function drawHalftimePlate(ctx, state) {
  if (state.phase !== 'halftime') return;
  plate(ctx, 440, 286, 400, 130);
  text(ctx, 'HALF TIME', 640, 344, 44, INK, 'center', 900);
  text(ctx, `${state.teams[0].club.short} ${state.score[0]}-${state.score[1]} ${state.teams[1].club.short}`, 640, 388, 30, GOLD, 'center', 800);
}

export function drawFairnessStrip(ctx, state) {
  ctx.fillStyle = 'rgba(8,14,22,0.92)';
  ctx.fillRect(0, 664, VIEW.width, 56);
  text(ctx, 'FAIR PLAY · same stamina both teams · keeper reacts, never teleports · goals shown crossing the line · no offside — through passes always on', 640, 688, 16, INK, 'center');
  text(ctx, 'WASD move · J pass · Shift+J through · L shoot · Space press · Q switch · Shift sprint · P pause · M mute', 16, 712, 16, '#b9c7d6', 'left');
  text(ctx, `${state.pitch.name} · ${pitchEffectText(state.pitch)}`, 1264, 712, 16, GOLD, 'right');
}

export function drawMatchHud(ctx, state) {
  drawScoreboard(ctx, state);
  drawShapePill(ctx, state);
  drawStaminaPill(ctx, state);
  drawLedger(ctx, state);
  drawMoveBanner(ctx, state);
  drawScorerPlate(ctx, state);
  drawHalftimePlate(ctx, state);
  drawFairnessStrip(ctx, state);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,16,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  plate(ctx, 440, 300, 400, 120);
  text(ctx, 'PAUSED', 640, 354, 44, INK, 'center', 900);
  text(ctx, 'P or Enter to resume', 640, 392, 22, GOLD, 'center');
}

function drawPips(ctx, label, value, x, y) {
  text(ctx, label, x, y + 5, 14, '#b9c7d6', 'left');
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i < value ? GOLD : 'rgba(244,247,250,0.2)';
    ctx.beginPath();
    ctx.arc(x + 58 + i * 15, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function fitSize(ctx, value, maxWidth, size, weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const width = ctx.measureText(value).width;
  return width <= maxWidth ? size : Math.max(13, Math.floor(size * (maxWidth / width)));
}

function drawClubCell(ctx, club, x, y, w, h, isPlayer) {
  plate(ctx, x, y, w, h, isPlayer ? 'rgba(24,44,40,0.96)' : PLATE);
  if (isPlayer) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.stroke();
  }
  ctx.fillStyle = club.base;
  ctx.beginPath();
  ctx.arc(x + 34, y + 34, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = club.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, club.short, x + 34, y + 41, 15, club.accent, 'center', 900);
  if (isPlayer) text(ctx, 'YOU', x + 34, y + 74, 14, GOLD, 'center', 900);
  text(ctx, club.name, x + 66, y + 30, fitSize(ctx, club.name, w - 168, 23), INK, 'left', 800);
  text(ctx, pitchById(club.homePitch).name, x + 66, y + 52, 15, '#b9c7d6', 'left');
  drawPips(ctx, 'PACE', club.ratings.pace, x + 66, y + 74);
  drawPips(ctx, 'PRESS', club.ratings.press, x + 190, y + 74);
  drawPips(ctx, 'FINISH', club.ratings.finish, x + 66, y + 94);
  drawKitSwatch(ctx, club, x + w - 60, y + 14, 46, 36);
}

export function programmeButtons() {
  return [
    { id: 'play', x: 500, y: 596, w: 320, h: 72, label: 'PLAY — Enter' },
    { id: 'difficulty-0', x: 36, y: 606, w: 120, h: 48, label: DIFFICULTY[0].name },
    { id: 'difficulty-1', x: 164, y: 606, w: 120, h: 48, label: DIFFICULTY[1].name },
    { id: 'difficulty-2', x: 292, y: 606, w: 120, h: 48, label: DIFFICULTY[2].name },
  ];
}

export function drawProgramme(ctx, season, ui = {}) {
  ctx.fillStyle = '#101c2a';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#17324a';
  ctx.fillRect(0, 0, VIEW.width, 104);
  text(ctx, `TIDELINE LEAGUE — ${CLUBS.length} CLUBS`, 640, 62, 54, INK, 'center', 900);
  text(ctx, `90-second matches · ${MOVES.length} named moves · ${FEATS.length} feats · passes build Shape`, 640, 92, 21, GOLD, 'center');

  const cellW = 352;
  const cellH = 104;
  CLUBS.forEach((club, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    drawClubCell(ctx, club, 36 + col * (cellW + 10), 120 + row * (cellH + 10), cellW, cellH, index === season.playerClub);
  });

  plate(ctx, 770, 120, 474, 446);
  text(ctx, 'LEAGUE TABLE', 794, 154, 26, INK, 'left', 900);
  text(ctx, 'P  W  D  L   GD  PTS', 1220, 154, 16, '#b9c7d6', 'right');
  const table = seasonTable(season);
  table.forEach((row, index) => {
    const y = 188 + index * 34;
    if (row.clubIndex === season.playerClub) {
      ctx.fillStyle = 'rgba(255,217,77,0.16)';
      ctx.fillRect(782, y - 22, 450, 30);
    }
    text(ctx, `${index + 1}. ${row.club.short}`, 794, y, 20, INK, 'left', 800);
    text(ctx, `${row.p}  ${row.w}  ${row.d}  ${row.l}   ${row.gd >= 0 ? '+' : ''}${row.gd}  ${row.pts}`, 1220, y, 20, INK, 'right');
  });
  const feats = featCount(season.agg);
  text(ctx, `FEATS ${feats}/${FEATS.length}`, 794, 482, 24, GOLD, 'left', 900);
  ctx.fillStyle = 'rgba(244,247,250,0.2)';
  ctx.fillRect(794, 494, 426, 10);
  ctx.fillStyle = GOLD;
  ctx.fillRect(794, 494, 426 * (feats / FEATS.length), 10);
  const fixture = nextFixture(season);
  if (season.finished) {
    text(ctx, 'SEASON COMPLETE — new season on PLAY', 794, 540, 21, INK, 'left', 800);
  } else if (fixture) {
    const opponent = CLUBS[fixture.home === season.playerClub ? fixture.away : fixture.home];
    text(ctx, `NEXT: vs ${opponent.name} · Round ${fixture.round}`, 794, 540, 21, INK, 'left', 800);
  } else {
    const opponent = CLUBS[cupOpponent(season)];
    text(ctx, `CUP FINAL: vs ${opponent.name}`, 794, 540, 21, INK, 'left', 800);
  }

  const difficultyIndex = ui.difficultyIndex ?? season.difficultyIndex ?? 1;
  for (const button of programmeButtons()) {
    if (button.id === 'play') {
      plate(ctx, button.x, button.y, button.w, button.h, '#14532d');
      text(ctx, button.label, button.x + button.w / 2, button.y + 48, 34, INK, 'center', 900);
    } else {
      const active = button.id === `difficulty-${difficultyIndex}`;
      plate(ctx, button.x, button.y, button.w, button.h, active ? '#7a5b12' : PLATE);
      text(ctx, button.label, button.x + button.w / 2, button.y + 31, 19, active ? INK : '#b9c7d6', 'center', 800);
    }
  }
  text(ctx, '7 fixtures + cup final · keys 1-3 set difficulty', 1040, 626, 17, '#b9c7d6', 'center');
  text(ctx, 'WASD move · J pass · L shoot · Space press · Q switch', 1040, 652, 17, '#b9c7d6', 'center');
  text(ctx, 'FAIR PLAY · same stamina both teams · keeper reacts, never teleports · no offside — through passes always on', 640, 700, 16, INK, 'center');
}

export function fulltimeButtons(season) {
  let nextLabel = 'NEXT — Enter';
  if (season) {
    if (season.finished) nextLabel = 'NEW SEASON — Enter';
    else {
      const fixture = nextFixture(season);
      if (fixture) {
        const opponent = CLUBS[fixture.home === season.playerClub ? fixture.away : fixture.home];
        nextLabel = `NEXT: vs ${opponent.name} — Enter`;
      } else {
        nextLabel = `CUP FINAL: vs ${CLUBS[cupOpponent(season)].name} — Enter`;
      }
    }
  }
  return [
    { id: 'next', x: 300, y: 556, w: 400, h: 64, label: nextLabel },
    { id: 'rematch', x: 720, y: 556, w: 260, h: 64, label: 'REMATCH — R' },
  ];
}

export function drawFullTime(ctx, state, season, ui = {}) {
  ctx.fillStyle = 'rgba(6,10,16,0.74)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  plate(ctx, 190, 52, 900, 616, 'rgba(10,20,32,0.97)');
  text(ctx, 'FULL TIME', 640, 132, 64, INK, 'center', 900);
  const home = state.teams[0].club;
  const away = state.teams[1].club;
  text(ctx, `${home.name.toUpperCase()} ${state.score[0]}–${state.score[1]} ${away.name.toUpperCase()}`, 640, 190, 38, GOLD, 'center', 900);
  if (state.winner === 'shared') text(ctx, 'SHARED CUP — honours even after golden goal', 640, 226, 22, INK, 'center', 800);
  const scorerLine = state.scorers.map((scorer) => `${scorer.name} ${scorer.minute}'`).join(' · ') || 'No goals — a harbour stalemate';
  text(ctx, scorerLine, 640, 258, fitSize(ctx, scorerLine, 850, 21), '#dbe7f2', 'center');

  const possession = possessionPercents(state);
  const distinctMoves = Object.keys(state.stats[0].moves).length;
  const feats = season ? featCount(season.agg) : 0;
  const pills = [
    [`SHOTS ${state.stats[0].shots}`, 'on target ' + state.stats[0].onTarget],
    [`POSSESSION ${possession[0]}%`, 'of the ball'],
    [`MOVES ${distinctMoves}/${MOVES.length}`, 'named moves'],
    [`FEATS ${feats}/${FEATS.length}`, 'season feats'],
  ];
  pills.forEach(([main, sub], index) => {
    const x = 222 + index * 216;
    plate(ctx, x, 286, 200, 68, 'rgba(20,38,58,0.95)');
    text(ctx, main, x + 100, 322, fitSize(ctx, main, 176, 20, 900), INK, 'center', 900);
    text(ctx, sub, x + 100, 346, 15, '#b9c7d6', 'center');
  });

  if (season) {
    text(ctx, 'LEAGUE TABLE', 640, 392, 22, INK, 'center', 900);
    const table = seasonTable(season);
    table.forEach((row, index) => {
      const y = 422 + index * 17;
      const mine = row.clubIndex === season.playerClub;
      if (mine) {
        ctx.fillStyle = 'rgba(255,217,77,0.16)';
        ctx.fillRect(430, y - 14, 420, 19);
      }
      text(ctx, `${index + 1}. ${row.club.short}  P${row.p} W${row.w} D${row.d} L${row.l} GD${row.gd >= 0 ? '+' : ''}${row.gd} Pts ${row.pts}`, 640, y, 16, mine ? GOLD : '#dbe7f2', 'center', mine ? 800 : 600);
    });
  }

  for (const button of fulltimeButtons(season)) {
    plate(ctx, button.x, button.y, button.w, button.h, button.id === 'next' ? '#14532d' : PLATE);
    text(ctx, button.label, button.x + button.w / 2, button.y + 41, button.id === 'next' ? 21 : 24, INK, 'center', 900);
  }
}
