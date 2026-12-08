// Team AI: formation anchors, pressing triggers, carrier choices and keeper positioning.
import { KEEPER, PITCH, PLAYER_SPEED, PRESS, TRAP, attackDirection, attackGoalX, clamp, defendGoalX, dist } from './config.js';
import { paceFactor } from './stamina.js';
import { triangleFor } from './moves.js';

export const PRESS_TRIGGER = 115;

export function formationAnchors(formation, team) {
  const lines = String(formation).split('-').map((part) => Number.parseInt(part, 10)).filter((n) => Number.isInteger(n) && n > 0);
  const dir = attackDirection(team);
  const ownGoalX = defendGoalX(team);
  const length = PITCH.goalLineR - PITCH.goalLineL;
  const anchors = [{ x: ownGoalX + dir * KEEPER.homeOffset, y: PITCH.centreY, role: 'GK' }];
  const roles = ['DF', 'MF', 'MF', 'FW'];
  lines.forEach((count, lineIndex) => {
    const fraction = lines.length === 1 ? 0.45 : 0.2 + (0.6 * lineIndex) / (lines.length - 1);
    const x = ownGoalX + dir * length * fraction;
    for (let i = 0; i < count; i += 1) {
      const spread = count === 1 ? 0.5 : 0.14 + (0.72 * i) / (count - 1);
      anchors.push({ x, y: PITCH.y + PITCH.h * spread, role: roles[Math.min(lineIndex, roles.length - 1)] });
    }
  });
  while (anchors.length < 11) anchors.push({ x: PITCH.centreX, y: PITCH.centreY, role: 'MF' });
  return anchors.slice(0, 11);
}

export function playerSpeed(player, sprint) {
  const base = PLAYER_SPEED.base + PLAYER_SPEED.perPace * (player.pace ?? 3);
  return base * paceFactor(player.stamina) * (sprint ? PLAYER_SPEED.sprintScale : 1);
}

export function anchorFor(state, player) {
  const ball = state.ball;
  const dir = attackDirection(player.team);
  const teamHasBall = ball.owner ? ball.owner.team === player.team : state.lastTouchTeam === player.team;
  const slideX = (ball.x - PITCH.centreX) * 0.09 + (teamHasBall ? dir * 26 : -dir * 12);
  const squeezeY = (ball.y - player.homeY) * 0.05;
  return {
    x: clamp(player.homeX + slideX, PITCH.x + 14, PITCH.x + PITCH.w - 14),
    y: clamp(player.homeY + squeezeY, PITCH.y + 14, PITCH.y + PITCH.h - 14),
  };
}

export function pressersFor(state, team) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === team) return [];
  const trigger = PRESS_TRIGGER * state.difficulty.pressScale;
  const sorted = state.teams[team].players
    .filter((player) => player.role !== 'GK')
    .map((player) => ({ player, distance: dist(player.x, player.y, carrier.x, carrier.y) }))
    .sort((a, b) => a.distance - b.distance);
  const pressers = [];
  if (sorted.length > 0 && sorted[0].distance <= trigger) pressers.push(sorted[0].player);
  if (state.difficultyIndex >= 1 && sorted.length > 1 && sorted[1].distance <= trigger * 1.5) pressers.push(sorted[1].player);
  return pressers;
}

function nearestTeammateDistance(state, player) {
  let best = Infinity;
  for (const mate of state.teams[player.team].players) {
    if (mate === player) continue;
    best = Math.min(best, dist(player.x, player.y, mate.x, mate.y));
  }
  return best;
}

export function inTrapZone(state, player) {
  if (Math.abs(player.y - PITCH.centreY) >= TRAP.wideBand) return true;
  return nearestTeammateDistance(state, player) > TRAP.isolationDist;
}

function trapCarrier(state, team) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team !== team) return inTrapZone(state, ball.owner) ? ball.owner : null;
  if (!ball.owner && ball.passFrom && ball.passFrom.team !== team && ball.passTarget && inTrapZone(state, ball.passTarget)) {
    return ball.passFrom;
  }
  return null;
}

export function pressTrapFor(state, team) {
  const carrier = trapCarrier(state, team);
  if (!carrier) return null;
  const pool = state.teams[team].players.filter(
    (player) => player.role !== 'GK' && dist(player.x, player.y, carrier.x, carrier.y) <= TRAP.poolRadius,
  );
  if (pool.length < 3) return null;
  const dir = attackDirection(team);
  const towardCentre = Math.sign(PITCH.centreY - carrier.y);
  const from = ballPassOrigin(state, carrier);
  const locker = { x: from.x + (carrier.x - from.x) * TRAP.lockerT, y: from.y + (carrier.y - from.y) * TRAP.lockerT };
  let coverSide = towardCentre;
  if (Math.abs(carrier.y - PITCH.centreY) < 20) coverSide = locker.y < PITCH.centreY ? 1 : -1;
  const targets = {
    closer: { x: carrier.x - dir * TRAP.closerGap, y: carrier.y + towardCentre * 16 },
    locker,
    cover: {
      x: carrier.x - dir * 60,
      y: clamp(carrier.y + coverSide * TRAP.coverLane, PITCH.y + 22, PITCH.y + PITCH.h - 22),
    },
  };
  const chosen = {};
  const used = new Set();
  for (const role of TRAP.roles) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of pool) {
      if (used.has(player)) continue;
      const distance = dist(player.x, player.y, targets[role].x, targets[role].y);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = player;
      }
    }
    chosen[role] = best;
    used.add(best);
  }
  const averageStamina = (chosen.closer.stamina + chosen.locker.stamina + chosen.cover.stamina) / 3;
  if (averageStamina < TRAP.minStamina) return null;
  return { closer: chosen.closer, locker: chosen.locker, cover: chosen.cover, targets, carrier };
}

function ballPassOrigin(state, carrier) {
  const ball = state.ball;
  if (ball.passFrom && ball.passFrom.team === carrier.team && ball.passFrom !== carrier) {
    return { x: ball.passFrom.x, y: ball.passFrom.y };
  }
  let best = { x: carrier.homeX, y: carrier.homeY };
  let bestDistance = Infinity;
  for (const mate of state.teams[carrier.team].players) {
    if (mate === carrier) continue;
    const distance = dist(mate.homeX, mate.homeY, carrier.x, carrier.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = { x: mate.homeX, y: mate.homeY };
    }
  }
  return best;
}

export function keeperDiveState(state, team) {
  if (state.phase === 'goal' && state.lastGoal && state.lastGoal.team !== team && state.lastGoal.beaten) return 'beaten';
  const ball = state.ball;
  if (ball.shot && ball.shot.team !== team) {
    return state.tick < (state.keeperReactTick[team] ?? 0) ? 'reacting' : 'diving';
  }
  return 'idle';
}

export function keeperReactionDelay(speed, difficulty) {
  return Math.max(KEEPER.minDelay, KEEPER.baseDelay - speed / KEEPER.speedDivisor) * difficulty.keeperDelayScale;
}


export function keeperTarget(state, team) {
  const goalX = defendGoalX(team);
  const dir = attackDirection(team);
  const ball = state.ball;
  let y;
  const towardGoal = team === 0 ? ball.vx < -40 : ball.vx > 40;
  if (ball.shot && ball.shot.team !== team && towardGoal) {
    const timeToLine = (goalX - ball.x) / ball.vx;
    y = clamp(ball.y + ball.vy * Math.max(0, timeToLine), PITCH.mouthY0 - 26, PITCH.mouthY1 + 26);
  } else {
    const proximity = clamp(1 - dist(ball.x, ball.y, goalX, PITCH.centreY) / 720, 0, 1);
    y = PITCH.centreY + (ball.y - PITCH.centreY) * (0.1 + 0.32 * proximity);
  }
  return { x: goalX + dir * KEEPER.homeOffset, y: clamp(y, PITCH.mouthY0 - 40, PITCH.mouthY1 + 40) };
}

export function keeperStep(state, keeper, dt) {
  const target = keeperTarget(state, keeper.team);
  const reacting = state.ball.shot && state.ball.shot.team !== keeper.team && state.tick < (state.keeperReactTick[keeper.team] ?? 0);
  const speed = KEEPER.maxSpeed * paceFactor(keeper.stamina) * (reacting ? 0.3 : 1);
  const dx = target.x - keeper.x;
  const dy = target.y - keeper.y;
  const distance = Math.hypot(dx, dy);
  const step = Math.min(distance, speed * dt);
  if (distance > 0) {
    keeper.x += (dx / distance) * step;
    keeper.y += (dy / distance) * step;
  }
  keeper.speedNow = dt > 0 ? step / dt : 0;
  keeper.facing = keeper.team === 0 ? 0 : Math.PI;
  return step;
}

function nearestOpponentDistance(state, team, x, y) {
  let best = Infinity;
  for (const opponent of state.teams[1 - team].players) {
    best = Math.min(best, dist(x, y, opponent.x, opponent.y));
  }
  return best;
}

function laneOpenness(state, team, fromX, fromY, toX, toY) {
  let best = Infinity;
  for (const opponent of state.teams[1 - team].players) {
    const vx = toX - fromX;
    const vy = toY - fromY;
    const lengthSq = vx * vx + vy * vy || 1;
    const t = clamp(((opponent.x - fromX) * vx + (opponent.y - fromY) * vy) / lengthSq, 0, 1);
    best = Math.min(best, dist(fromX + vx * t, fromY + vy * t, opponent.x, opponent.y));
  }
  return best;
}

export function bestPassTarget(state, passer) {
  const dir = attackDirection(passer.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.teams[passer.team].players) {
    if (mate === passer || mate.role === 'GK') continue;
    const forward = (mate.x - passer.x) * dir;
    const openness = nearestOpponentDistance(state, passer.team, mate.x, mate.y);
    const lane = laneOpenness(state, passer.team, passer.x, passer.y, mate.x, mate.y);
    const score = forward * 0.9 + openness * 0.6 + lane * 0.95 - dist(passer.x, passer.y, mate.x, mate.y) * 0.12 - (lane < 22 ? 90 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return { target: best, score: bestScore };
}

export function decidePlayer(state, player) {
  const ball = state.ball;
  const dir = attackDirection(player.team);
  const goalX = attackGoalX(player.team);
  const anchor = anchorFor(state, player);
  const intent = { tx: anchor.x, ty: anchor.y, sprint: false, action: null, charge: 0, aimX: goalX, aimY: PITCH.centreY, target: null };

  if (player.role === 'GK') return intent;

  if (ball.owner === player) {
    const goalDistance = dist(player.x, player.y, goalX, PITCH.centreY);
    const pressure = nearestOpponentDistance(state, player.team, player.x, player.y);
    const shapeValue = state.shape[player.team].value;
    const canShoot = (goalDistance < 345 && Math.abs(player.y - PITCH.centreY) < 300)
      || (goalDistance < 440 && shapeValue >= 3 && pressure > 62 && Math.abs(player.y - PITCH.centreY) < 240);
    if (canShoot && state.tick >= (player.decideTick ?? 0)) {
      const keeper = state.teams[1 - player.team].players[0];
      const corner = keeper.y <= PITCH.centreY ? PITCH.mouthY1 - 10 : PITCH.mouthY0 + 10;
      intent.action = 'shoot';
      intent.charge = clamp(0.5 + (345 - goalDistance) / 400, 0.35, 1);
      intent.aimX = goalX; intent.aimY = corner;
      return intent;
    }
    const triangle = triangleFor(state, player.team);
    if (triangle && triangle.players.includes(player) && state.tick >= (player.decideTick ?? 0)) {
      let vertex = null;
      let vertexScore = -Infinity;
      for (const mate of triangle.players) {
        if (mate === player) continue;
        const lane = laneOpenness(state, player.team, player.x, player.y, mate.x, mate.y);
        const forward = (mate.x - player.x) * dir;
        const rotation = ball.passFrom === mate ? -45 : 0;
        const score = lane * 1.1 + forward * 0.5 + rotation;
        if (score > vertexScore) {
          vertexScore = score;
          vertex = mate;
        }
      }
      if (vertex && (pressure < 130 || state.rng.next() < 0.3)) {
        intent.action = 'pass'; intent.target = vertex; intent.through = false;
        return intent;
      }
    }
    const { target, score } = bestPassTarget(state, player);
    const wantsPass = target && (pressure < 84 || score > 105 || state.rng.next() < 0.02);
    if (wantsPass && state.tick >= (player.decideTick ?? 0)) {
      intent.action = 'pass'; intent.target = target;
      intent.through = (target.x - player.x) * dir > 130 && laneOpenness(state, player.team, player.x, player.y, target.x, target.y) > 46;
      return intent;
    }
    let nearestOpponent = null;
    let nearestDistance = Infinity;
    for (const opponent of state.teams[1 - player.team].players) {
      const distance = dist(player.x, player.y, opponent.x, opponent.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestOpponent = opponent;
      }
    }
    intent.tx = goalX;
    const thirdLine = PITCH.goalLineL + ((PITCH.goalLineR - PITCH.goalLineL) * 2) / 3;
    const inFinalThird = player.team === 0 ? player.x > thirdLine : player.x < PITCH.goalLineR - ((PITCH.goalLineR - PITCH.goalLineL) * 2) / 3;
    const holdsWideLane = Math.abs(player.y - PITCH.centreY) >= TRAP.wideBand && pressure > 110 && !inFinalThird;
    intent.ty = holdsWideLane ? player.y : PITCH.centreY + clamp((player.y - PITCH.centreY) * 0.45, -120, 120);
    if (nearestOpponent && nearestDistance < 120) {
      intent.tx += (player.x - nearestOpponent.x) * 0.7;
      intent.ty += (player.y - nearestOpponent.y) * 0.7;
    }
    intent.sprint = pressure > 88;
    return intent;
  }

  if (ball.owner && ball.owner.team === player.team) {
    const triangle = triangleFor(state, player.team);
    if (triangle && triangle.players.includes(player)) {
      const receiver = triangle.players.find((mate) => mate !== ball.owner && mate !== player);
      if (receiver) {
        const support = wideSupportPoint(ball.owner, receiver, player);
        intent.tx = support.x;
        intent.ty = support.y;
      } else {
        intent.tx = player.x;
        intent.ty = player.y;
      }
      return intent;
    }
    if (player.role === 'FW') {
      intent.tx = clamp(anchor.x + dir * 70, PITCH.x + 14, PITCH.x + PITCH.w - 14);
    }
    return intent;
  }

  if (ball.owner && ball.owner.team !== player.team) {
    const trap = pressTrapFor(state, player.team);
    const trapIntent = trapRoleIntent(trap, player);
    if (trapIntent) return trapIntent;
    const pressers = pressersFor(state, player.team);
    if (pressers.includes(player)) {
      intent.tx = ball.owner.x;
      intent.ty = ball.owner.y;
      intent.sprint = true;
      intent.action = 'press';
      return intent;
    }
    const goalSideX = (ball.owner.x + defendGoalX(player.team)) / 2;
    const jockeyRank = state.teams[player.team].players
      .filter((mate) => mate.role !== 'GK' && !pressers.includes(mate))
      .map((mate) => dist(mate.x, mate.y, ball.owner.x, ball.owner.y))
      .filter((distance) => distance < dist(player.x, player.y, ball.owner.x, ball.owner.y)).length;
    if (jockeyRank < 2 && dist(player.x, player.y, ball.owner.x, ball.owner.y) < 230) {
      intent.tx = goalSideX;
      intent.ty = (ball.owner.y + PITCH.centreY) / 2;
    }
    return intent;
  }

  if (!ball.owner) {
    const trap = pressTrapFor(state, player.team);
    const trapIntent = trapRoleIntent(trap, player);
    if (trapIntent) return trapIntent;
    if (ball.passTarget === player) {
      const ballDistance = dist(player.x, player.y, ball.x, ball.y);
      if (ballDistance < 48) {
        intent.tx = ball.x;
        intent.ty = ball.y;
      } else if (ball.passAim) {
        intent.tx = ball.passAim.x;
        intent.ty = ball.passAim.y;
      } else {
        intent.tx = ball.x;
        intent.ty = ball.y;
      }
      intent.sprint = ballDistance > 30;
      return intent;
    }
    const teammates = state.teams[player.team].players.filter((mate) => mate.role !== 'GK');
    const nearest = teammates.reduce((best, mate) => (dist(mate.x, mate.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? mate : best), teammates[0]);
    if (nearest === player && ballSpeedBelow(state, 260)) {
      intent.tx = ball.x;
      intent.ty = ball.y;
      intent.sprint = true;
    }
    return intent;
  }

  return intent;
}

// The third vertex holds 130px+ off the carrier-receiver lane on its own side.
function wideSupportPoint(owner, receiver, player) {
  const vx = receiver.x - owner.x;
  const vy = receiver.y - owner.y;
  const length = Math.hypot(vx, vy) || 1;
  const t = clamp(((player.x - owner.x) * vx + (player.y - owner.y) * vy) / (length * length), 0, 1);
  const footX = owner.x + vx * t;
  const footY = owner.y + vy * t;
  const offX = player.x - footX;
  const offY = player.y - footY;
  const off = Math.hypot(offX, offY);
  if (off >= 130) return { x: player.x, y: player.y };
  let px = -vy / length;
  let py = vx / length;
  const side = off > 1 ? offX * px + offY * py : (player.y - PITCH.centreY) * py;
  if (side < 0) {
    px = -px;
    py = -py;
  }
  return {
    x: clamp(footX + px * 140, PITCH.x + 14, PITCH.x + PITCH.w - 14),
    y: clamp(footY + py * 140, PITCH.y + 14, PITCH.y + PITCH.h - 14),
  };
}

function trapRoleIntent(trap, player) {
  if (!trap) return null;
  for (const role of TRAP.roles) {
    if (trap[role] === player) {
      const target = trap.targets[role];
      return {
        tx: clamp(target.x, PITCH.x + 8, PITCH.x + PITCH.w - 8),
        ty: clamp(target.y, PITCH.y + 8, PITCH.y + PITCH.h - 8),
        sprint: true, action: role === 'cover' ? null : 'press', charge: 0,
        aimX: attackGoalX(player.team), aimY: PITCH.centreY, target: null,
      };
    }
  }
  return null;
}

function ballSpeedBelow(state, limit) { return Math.hypot(state.ball.vx, state.ball.vy) < limit; }
