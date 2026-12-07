// Match engine: kickoffs, passes, shots, presses, restarts, stats and the 90-second clock.
import { BALL, DIFFICULTY, KEEPER, MATCH, PASS, PITCH, PRESS, SHOT, attackDirection, attackGoalX, clamp, defendGoalX, dist } from './config.js';
import { BALL_EVENT, ballSpeed, isGoal, launchBall, stepBall } from './ball.js';
import { CLUBS, clubByIndex } from './clubs.js';
import { pitchByIndex } from './pitches.js';
import { createRandom } from './random.js';
import { applyPressCost, canPress, shotSigmaFactor, stepStamina } from './stamina.js';
import { addShape, createMoveTracker, createShape, detectMoves, shotSigmaDeg, triangleFor, turnoverShape } from './moves.js';
import { decidePlayer, formationAnchors, keeperReactionDelay, keeperStep, playerSpeed, pressTrapFor } from './ai.js';
import { keeperBeaten, launchArcShot } from './arcshot.js';
import { createCrowdZones, stepCrowdZones } from './crowd.js';

export const MATCH_JOB = 'kickoffs, passes, shots, presses, restarts, stats and the 90-second clock';

export function createMatch(opts = {}) {
  const homeClub = clubByIndex(opts.homeIndex ?? 0);
  const awayClub = clubByIndex(opts.awayIndex ?? 1);
  const difficultyIndex = clamp(opts.difficultyIndex ?? 1, 0, DIFFICULTY.length - 1);
  const state = {
    tick: 0,
    time: 0,
    phase: 'play',
    phaseTimer: 0,
    score: [0, 0],
    teams: [],
    ball: null,
    controlled: 9,
    shape: [createShape(), createShape()],
    tracker: createMoveTracker(),
    stats: [freshStats(), freshStats()],
    scorers: [],
    eventLog: [],
    banner: null,
    scorerPlate: null,
    lastGoal: null,
    crowdZones: createCrowdZones(),
    lastPostTick: null,
    lastPostSide: null,
    lastTrapWin: null,
    kickoffTick: 0,
    holderSinceTick: 0,
    lastTouchTeam: 0,
    halftimeDone: false,
    cup: Boolean(opts.cup),
    golden: { active: false, capTick: 0 },
    winner: null,
    restart: null,
    keeperReactTick: [0, 0],
    crossInfo: null,
    difficultyIndex,
    difficulty: DIFFICULTY[difficultyIndex],
    pitch: pitchByIndex(opts.pitchIndex ?? 0),
    rng: opts.rng ?? createRandom(opts.seed ?? 1),
    seed: opts.seed ?? 1,
    tickEvents: [],
  };

  [homeClub, awayClub].forEach((club, team) => {
    const anchors = formationAnchors(club.formation, team);
    const players = anchors.map((anchor, index) => ({
      team,
      index,
      role: anchor.role,
      name: club.players[index],
      x: anchor.x,
      y: anchor.y,
      homeX: anchor.x,
      homeY: anchor.y,
      facing: team === 0 ? 0 : Math.PI,
      stamina: 100,
      pace: club.ratings.pace,
      sprinting: false,
      decideTick: 0,
      pressCooldown: 0,
      stunTicks: 0,
    }));
    state.teams.push({ club, players });
  });

  state.ball = {
    x: PITCH.centreX, y: PITCH.centreY, vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, passTarget: null, passFrom: null, passMeta: null,
    lastTouchTeam: 0, lastTouchPlayer: null, shot: null, curlAccel: 0, looseTicks: 0, arcTrail: [], passAim: null,
  };
  placeKickoff(state, 0);
  return state;
}

export function chargeFromHold(seconds) {
  return clamp(seconds / SHOT.chargeSeconds, 0, 1);
}

export function minuteOf(state) {
  return Math.min(MATCH.matchSeconds, Math.floor(state.time));
}

export function clockText(state) {
  if (state.golden.active) return "90+ · next goal wins · 30s cap · 90s = 90'";
  return `${minuteOf(state)}' · 90s = 90'`;
}

export function possessionPercents(state) {
  const total = state.stats[0].possessionTicks + state.stats[1].possessionTicks;
  if (total === 0) return [50, 50];
  const home = Math.round((100 * state.stats[0].possessionTicks) / total);
  return [home, 100 - home];
}

function freshStats() {
  return { shots: 0, onTarget: 0, passes: 0, passesDone: 0, tackles: 0, fouls: 0, trapWins: 0, shotLog: [], moves: {}, movesCount: 0, possessionTicks: 0 };
}

function logEvent(state, text) {
  state.eventLog.push(`t${state.tick} ${text}`);
  state.tickEvents.push(text);
}

export function placeKickoff(state, team) {
  for (const side of state.teams) {
    for (const player of side.players) {
      player.x = player.homeX;
      player.y = player.homeY;
      if (player.team === 0) player.x = Math.min(player.x, PITCH.centreX - 12);
      else player.x = Math.max(player.x, PITCH.centreX + 12);
      player.facing = player.team === 0 ? 0 : Math.PI;
      player.stunTicks = 0;
    }
  }
  const taker = state.teams[team].players[9];
  taker.x = PITCH.centreX - attackDirection(team) * 14;
  taker.y = PITCH.centreY;
  const ball = state.ball;
  ball.x = PITCH.centreX;
  ball.y = PITCH.centreY;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.owner = taker;
  ball.passTarget = null;
  ball.passMeta = null;
  ball.shot = null;
  ball.curlAccel = 0;
  ball.arcTrail.length = 0;
  ball.lastTouchTeam = team;
  ball.lastTouchPlayer = taker;
  state.lastTouchTeam = team;
  state.holderSinceTick = state.tick;
  state.kickoffTick = state.tick;
  state.crossInfo = null;
  if (team === 0) state.controlled = taker.index;
  detectMoves(state.tracker, { type: 'kickoff', tick: state.tick });
  state.phase = 'play';
  logEvent(state, `kickoff team${team}`);
}

function applyMoves(state, team, moveIds) {
  for (const id of moveIds) {
    addShape(state.shape[team], 1);
    state.stats[team].moves[id] = (state.stats[team].moves[id] ?? 0) + 1;
    state.stats[team].movesCount += 1;
    state.banner = { moveId: id, team, untilTick: state.tick + 170 };
    logEvent(state, `move team${team} ${id}`);
  }
}

function gainControl(state, player, how) {
  const ball = state.ball;
  const previousTeam = ball.lastTouchTeam;
  const trapWin = how === 'press' && pressTrapFor(state, player.team) !== null;
  ball.owner = player;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.curlAccel = 0;
  ball.passTarget = null;
  ball.passMeta = null;
  ball.shot = null;
  ball.lastTouchTeam = player.team;
  ball.lastTouchPlayer = player;
  state.lastTouchTeam = player.team;
  state.holderSinceTick = state.tick;
  player.decideTick = state.tick + 18;
  player.facing = player.team === 0 ? 0 : Math.PI;
  if (player.team === 0) state.controlled = player.index;
  if (previousTeam !== player.team && how !== 'kickoff') {
    turnoverShape(state.shape[previousTeam]);
    detectMoves(state.tracker, { type: 'turnover', team: previousTeam, tick: state.tick });
    const moves = detectMoves(state.tracker, { type: 'regain', team: player.team, tick: state.tick, x: player.x, byPress: how === 'press', sprinting: player.sprinting });
    applyMoves(state, player.team, moves);
    logEvent(state, `regain team${player.team} ${how}`);
  }
  if (trapWin) {
    state.stats[player.team].trapWins += 1;
    state.lastTrapWin = { team: player.team, tick: state.tick };
    logEvent(state, `trap-win team${player.team}`);
  }
}

export function executePass(state, passer, target, opts = {}) {
  const ball = state.ball;
  if (ball.owner !== passer || !target) return false;
  const dir = attackDirection(passer.team);
  const targetX = opts.through ? target.x + dir * 72 : target.x;
  const targetY = target.y;
  const distance = dist(passer.x, passer.y, targetX, targetY);
  const baseSpeed = clamp(360 + distance * 0.62, PASS.minSpeed, PASS.maxSpeed);
  const triangle = triangleFor(state, passer.team);
  const inTriangle = Boolean(triangle && triangle.players.includes(passer) && triangle.players.includes(target));
  const speed = inTriangle ? clamp(baseSpeed * PASS.triangleSpeedScale, PASS.minSpeed, PASS.triangleSpeedCap) : baseSpeed;
  const flightTime = distance / speed;
  const leadX = targetX + (target.vx ?? 0) * flightTime * PASS.leadFactor;
  const leadY = targetY + (target.vy ?? 0) * flightTime * PASS.leadFactor;
  const angle = Math.atan2(leadY - passer.y, leadX - passer.x);
  const finalThirdX = passer.team === 0 ? PITCH.goalLineL + ((PITCH.goalLineR - PITCH.goalLineL) * 2) / 3 : PITCH.goalLineR - ((PITCH.goalLineR - PITCH.goalLineL) * 2) / 3;
  const inFinalThird = passer.team === 0 ? passer.x > finalThirdX : passer.x < finalThirdX;
  const wide = Math.abs(passer.y - PITCH.centreY) > 150 && inFinalThird;
  const boxX = attackGoalX(passer.team);
  const intoBox = Math.abs(leadX - boxX) < PITCH.boxDepth && Math.abs(leadY - PITCH.centreY) < PITCH.boxHalfH;
  const lofted = distance > PASS.loftDistance || (wide && intoBox);
  const vz = lofted ? 0.5 * 900 * flightTime : 0;
  ball.x = passer.x + Math.cos(angle) * 13;
  ball.y = passer.y + Math.sin(angle) * 13;
  launchBall(ball, Math.cos(angle) * speed, Math.sin(angle) * speed, vz);
  ball.passTarget = target;
  ball.passFrom = passer;
  ball.passAim = { x: leadX, y: leadY };
  ball.passMeta = {
    from: passer.index,
    releaseTick: state.tick,
    wide,
    intoBox,
    holdSeconds: (state.tick - state.holderSinceTick) / 60,
    speed,
    inTriangle,
    through: Boolean(opts.through),
  };
  ball.shot = null;
  ball.curlAccel = 0;
  state.stats[passer.team].passes += 1;
  passer.decideTick = state.tick + 10;
  logEvent(state, `pass team${passer.team} ${passer.index}->${target.index}`);
  return true;
}

export function executeShot(state, shooter, charge, aimX, aimY) {
  const ball = state.ball;
  if (ball.owner !== shooter) return false;
  const power = clamp(charge, 0, 1);
  const baseAngle = Math.atan2(aimY - shooter.y, aimX - shooter.x);
  const sigma = (shotSigmaDeg(state.shape[shooter.team].value) * Math.PI) / 180 * shotSigmaFactor(shooter.stamina);
  const angle = baseAngle + state.rng.gauss() * sigma;
  const speed = SHOT.minSpeed + power * SHOT.chargeSpeed;
  ball.x = shooter.x + Math.cos(baseAngle) * 13;
  ball.y = shooter.y + Math.sin(baseAngle) * 13;
  launchBall(ball, Math.cos(angle) * speed, Math.sin(angle) * speed, 0);
  const arc = launchArcShot(ball, power, state.shape[shooter.team].value, clamp((aimY - shooter.y) / 200, -1, 1));
  const afterCrossTicks = state.crossInfo && state.crossInfo.team === shooter.team ? state.tick - state.crossInfo.tick : null;
  ball.shot = {
    team: shooter.team,
    shooter,
    rising: arc.vz >= SHOT.risingLift,
    tick: state.tick,
    onTargetCounted: false,
    afterCrossTicks,
    zAtShot: ball.z,
    apexPx: arc.apexPx,
    powerPct: arc.powerPct,
    fromX: ball.x,
    fromY: ball.y,
  };
  ball.passTarget = null;
  ball.passMeta = null;
  state.stats[shooter.team].shots += 1;
  const defending = 1 - shooter.team;
  state.keeperReactTick[defending] = state.tick + Math.round(keeperReactionDelay(speed, state.difficulty) * 60);
  const moves = detectMoves(state.tracker, { type: 'shot', team: shooter.team, tick: state.tick, rising: ball.shot.rising, z: ball.z, afterCrossTicks });
  applyMoves(state, shooter.team, moves);
  shooter.decideTick = state.tick + 14;
  logEvent(state, `shot team${shooter.team} ${shooter.name} charge${power.toFixed(2)}`);
  return true;
}

function countOnTarget(state, shot) {
  if (shot && !shot.onTargetCounted) {
    shot.onTargetCounted = true;
    state.stats[shot.team].onTarget += 1;
  }
}

function resolveShot(state, outcome) {
  const shot = state.ball.shot;
  if (!shot) return;
  const onTarget = outcome === 'goal' || outcome === 'save' || shot.onTargetCounted;
  state.stats[shot.team].shotLog.push({ x: shot.fromX, y: shot.fromY, onTarget, goal: outcome === 'goal' });
}

function registerGoal(state, team) {
  const ball = state.ball;
  const shot = ball.shot;
  const scorer = shot?.shooter ?? ball.lastTouchPlayer ?? state.teams[team].players[10];
  state.score[team] += 1;
  countOnTarget(state, shot);
  if (shot) {
    resolveShot(state, 'goal');
  } else {
    state.stats[team].shots += 1;
    state.stats[team].onTarget += 1;
    state.stats[team].shotLog.push({ x: ball.x, y: ball.y, onTarget: true, goal: true });
  }
  const keeper = state.teams[1 - team].players[0];
  const beatenInfo = keeperBeaten(ball, keeper, state.tick, state.keeperReactTick[1 - team] ?? 0);
  const minute = minuteOf(state);
  state.scorers.push({ name: scorer.name, team, minute });
  const moves = detectMoves(state.tracker, {
    type: 'goal', team, tick: state.tick,
    rising: Boolean(shot?.rising), z: ball.z,
    beatenBy: beatenInfo.beatenBy,
    afterCrossTicks: shot?.afterCrossTicks ?? null,
    kickoffTick: state.kickoffTick,
  });
  applyMoves(state, team, moves);
  state.lastGoal = {
    team, scorerName: scorer.name, minute, rising: Boolean(shot?.rising), z: ball.z, tick: state.tick, moveIds: moves,
    beaten: beatenInfo.beaten, beatenBy: beatenInfo.beatenBy,
    apexPx: shot?.apexPx ?? 0, powerPct: shot?.powerPct ?? 0, fromX: shot?.fromX ?? ball.x, fromY: shot?.fromY ?? ball.y,
  };
  state.scorerPlate = {
    name: scorer.name, team, minute, moveId: moves[0] ?? null, untilTick: state.tick + 240,
    beatenBy: beatenInfo.beatenBy, apexPx: shot?.apexPx ?? 0, powerPct: shot?.powerPct ?? 0,
  };
  ball.owner = null;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.x = team === 0 ? PITCH.goalLineR + 8 : PITCH.goalLineL - 8;
  ball.shot = null;
  state.phase = 'goal';
  state.phaseTimer = MATCH.goalCelebrationTicks;
  logEvent(state, `goal team${team} ${scorer.name} ${minute}'`);
}

function startRestart(state, kind, team, x, y) {
  state.restart = { kind, team, x: clamp(x, PITCH.x + 10, PITCH.x + PITCH.w - 10), y: clamp(y, PITCH.y + 10, PITCH.y + PITCH.h - 10), timer: MATCH.restartTicks };
  state.phase = 'restart';
  const ball = state.ball;
  ball.owner = null;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.shot = null;
  ball.passTarget = null;
  ball.passMeta = null;
  ball.x = state.restart.x;
  ball.y = state.restart.y;
  logEvent(state, `restart ${kind} team${team}`);
}

function resolvePress(state, presser) {
  const ball = state.ball;
  const carrier = ball.owner;
  if (!carrier || carrier.team === presser.team || state.phase !== 'play') return;
  if (presser.pressCooldown > 0) return;
  const distance = dist(presser.x, presser.y, carrier.x, carrier.y);
  if (distance > PRESS.radius) return;
  const ballAheadX = carrier.x + Math.cos(carrier.facing) * 13;
  const ballAheadY = carrier.y + Math.sin(carrier.facing) * 13;
  if (isGoal({ x: ballAheadX, y: ballAheadY })) return;
  presser.pressCooldown = 28;
  applyPressCost(presser);
  const facingX = Math.cos(carrier.facing);
  const facingY = Math.sin(carrier.facing);
  const toCarrierX = (carrier.x - presser.x) / (distance || 1);
  const toCarrierY = (carrier.y - presser.y) / (distance || 1);
  const fromBehind = toCarrierX * facingX + toCarrierY * facingY > 0.55;
  if (fromBehind && distance <= PRESS.foulRadius && state.rng.next() < PRESS.foulChance) {
    state.stats[presser.team].fouls += 1;
    logEvent(state, `foul team${presser.team} ${presser.name}`);
    startRestart(state, 'free-kick', carrier.team, carrier.x, carrier.y);
    return;
  }
  if (canPress(presser) && state.rng.next() < 0.55) {
    state.stats[presser.team].tackles += 1;
    const moves = detectMoves(state.tracker, { type: 'tackle', team: presser.team, tick: state.tick, sprinting: presser.sprinting, won: true });
    applyMoves(state, presser.team, moves);
    logEvent(state, `tackle team${presser.team} ${presser.name}`);
    gainControl(state, presser, 'press');
  } else {
    presser.stunTicks = 18;
  }
}

function handleBallEvents(state) {
  const ball = state.ball;
  if (ball.owner) return;
  const events = stepBall(ball, MATCH.step, state.pitch);

  if (events & BALL_EVENT.POST) {
    countOnTarget(state, ball.shot);
    state.lastPostTick = state.tick;
    state.lastPostSide = ball.x > PITCH.centreX ? 'right' : 'left';
    logEvent(state, 'post');
  }

  if (ball.shot) {
    const defending = 1 - ball.shot.team;
    const keeper = state.teams[defending].players[0];
    const keeperDistance = dist(ball.x, ball.y, keeper.x, keeper.y);
    if (keeperDistance <= KEEPER.diveReach && Math.abs(ball.x - keeper.x) <= 34 && ball.z <= KEEPER.highReachZ && state.tick >= (state.keeperReactTick[defending] ?? 0)) {
      countOnTarget(state, ball.shot);
      resolveShot(state, 'save');
      ball.vx = -ball.vx * 0.3 + state.rng.range(-30, 30);
      ball.vy = (ball.y - keeper.y) * 7 + state.rng.range(-50, 50);
      ball.vz = 130;
      ball.z = Math.max(ball.z, 4);
      ball.shot = null;
      ball.curlAccel = 0;
      ball.lastTouchTeam = defending;
      ball.lastTouchPlayer = keeper;
      state.lastTouchTeam = defending;
      logEvent(state, `save team${defending}`);
      return;
    }
    for (const defender of state.teams[defending].players) {
      if (defender.role === 'GK') continue;
      if (dist(ball.x, ball.y, defender.x, defender.y) <= BALL.interceptRadius && ball.z < 18 && ball.looseTicks > 3) {
        resolveShot(state, 'block');
        ball.vx = -ball.vx * 0.25 + state.rng.range(-40, 40);
        ball.vy = state.rng.range(-160, 160);
        ball.shot = null;
        ball.curlAccel = 0;
        ball.lastTouchTeam = defending;
        ball.lastTouchPlayer = defender;
        state.lastTouchTeam = defending;
        logEvent(state, `block team${defending}`);
        return;
      }
    }
  }

  if (events & BALL_EVENT.GOAL_RIGHT) {
    registerGoal(state, 0);
    return;
  }
  if (events & BALL_EVENT.GOAL_LEFT) {
    registerGoal(state, 1);
    return;
  }
  if (events & BALL_EVENT.OUT_SIDE) {
    resolveShot(state, 'out');
    const team = 1 - ball.lastTouchTeam;
    startRestart(state, 'throw-in', team, ball.x, ball.y < PITCH.centreY ? PITCH.y + 8 : PITCH.y + PITCH.h - 8);
    return;
  }
  if (events & BALL_EVENT.OUT_BACK) {
    resolveShot(state, 'out');
    const rightGoal = ball.x > PITCH.goalLineR;
    const defending = rightGoal ? 1 : 0;
    const attacking = 1 - defending;
    if (ball.lastTouchTeam === defending) {
      const cornerY = ball.y < PITCH.centreY ? PITCH.y + 10 : PITCH.y + PITCH.h - 10;
      startRestart(state, 'corner', attacking, rightGoal ? PITCH.goalLineR - 8 : PITCH.goalLineL + 8, cornerY);
    } else {
      startRestart(state, 'goal-kick', defending, defendGoalX(defending) + attackDirection(defending) * 54, PITCH.centreY);
    }
    return;
  }

  if (ball.shot) {
    if (ballSpeed(ball) < 90 && ball.z === 0 && ball.looseTicks > 30) {
      resolveShot(state, 'dead');
      ball.shot = null;
      ball.curlAccel = 0;
    } else {
      return;
    }
  }

  const target = ball.passTarget;
  if (target && dist(ball.x, ball.y, target.x, target.y) <= BALL.controlRadius + 5 && ball.z < 30) {
    const meta = ball.passMeta;
    if (meta && meta.speed > PASS.touchErrorSpeed && state.rng.next() < 0.16) {
      ball.vx += state.rng.range(-90, 90);
      ball.vy += state.rng.range(-90, 90);
      ball.passTarget = null;
      logEvent(state, 'heavy-touch');
      return;
    }
    state.stats[target.team].passesDone += 1;
    const pressured = state.teams[1 - target.team].players.some((opponent) => dist(opponent.x, opponent.y, target.x, target.y) < 46);
    const forward = meta ? (target.x - ball.passFrom.x) * attackDirection(target.team) > 24 : false;
    if (meta?.wide && meta?.intoBox) state.crossInfo = { team: target.team, tick: state.tick };
    const passEvent = {
      type: 'pass', team: target.team, from: meta?.from ?? ball.passFrom?.index ?? -1, to: target.index,
      tick: state.tick, fromX: ball.passFrom?.x ?? ball.x, fromY: ball.passFrom?.y ?? ball.y,
      toX: target.x, toY: target.y, wide: Boolean(meta?.wide), intoBox: Boolean(meta?.intoBox),
      pressured, forward, holdSeconds: meta?.holdSeconds ?? 0,
    };
    const fromPlayer = ball.passFrom;
    gainControl(state, target, 'pass');
    ball.lastTouchPlayer = target;
    if (fromPlayer) ball.passFrom = fromPlayer;
    const moves = detectMoves(state.tracker, passEvent);
    applyMoves(state, target.team, moves);
    return;
  }

  if (ball.passFrom && ball.looseTicks > 9 && ballSpeed(ball) < 545) {
    for (const opponent of state.teams[1 - ball.passFrom.team].players) {
      if (dist(ball.x, ball.y, opponent.x, opponent.y) <= 11 && ball.z < 22) {
        logEvent(state, `intercept team${opponent.team}`);
        gainControl(state, opponent, 'intercept');
        return;
      }
    }
  }

  if (ballSpeed(ball) < 90) {
    let nearest = null;
    let nearestDistance = Infinity;
    for (const side of state.teams) {
      for (const player of side.players) {
        const distance = dist(ball.x, ball.y, player.x, player.y);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = player;
        }
      }
    }
    if (nearest && nearestDistance <= BALL.controlRadius) {
      gainControl(state, nearest, nearest.team === ball.lastTouchTeam ? 'pickup' : 'regain');
    }
  }
}

function movePlayer(state, player, intent, dt) {
  if (player.stunTicks > 0) {
    player.stunTicks -= 1;
    player.sprinting = false;
    return;
  }
  const dx = intent.tx - player.x;
  const dy = intent.ty - player.y;
  const distance = Math.hypot(dx, dy);
  const speed = playerSpeed(player, intent.sprint);
  const step = Math.min(distance, speed * dt);
  player.vx = distance > 0 ? (dx / distance) * (step / dt) : 0;
  player.vy = distance > 0 ? (dy / distance) * (step / dt) : 0;
  if (distance > 1) {
    player.x += (dx / distance) * step;
    player.y += (dy / distance) * step;
    player.facing = Math.atan2(dy, dx);
    player.sprinting = Boolean(intent.sprint) && step > speed * dt * 0.5;
  } else {
    player.sprinting = false;
  }
  player.x = clamp(player.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
  player.y = clamp(player.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
}

function applyInputIntent(state, player, input, dt) {
  const moveX = clamp(input.moveX ?? 0, -1, 1);
  const moveY = clamp(input.moveY ?? 0, -1, 1);
  const length = Math.hypot(moveX, moveY);
  const sprint = Boolean(input.sprint) && length > 0.1;
  if (length > 0.05) {
    const speed = playerSpeed(player, sprint);
    player.x += (moveX / length) * Math.min(length, 1) * speed * dt;
    player.y += (moveY / length) * Math.min(length, 1) * speed * dt;
    player.facing = Math.atan2(moveY, moveX);
    player.sprinting = sprint;
    player.x = clamp(player.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
    player.y = clamp(player.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
  } else {
    player.sprinting = false;
  }
  if (input.switchTo !== null && input.switchTo !== undefined) {
    const next = state.teams[0].players[input.switchTo];
    if (next && next.role !== 'GK') state.controlled = next.index;
  }
  const ball = state.ball;
  if (ball.owner === player) {
    if (input.pass) {
      const aimX = input.aimX ?? player.x + attackDirection(0) * 160;
      const aimY = input.aimY ?? player.y;
      let best = null;
      let bestDistance = Infinity;
      for (const mate of state.teams[0].players) {
        if (mate === player || mate.role === 'GK') continue;
        const distance = dist(mate.x, mate.y, aimX, aimY);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = mate;
        }
      }
      if (best) executePass(state, player, best, { through: input.pass === 'through' });
    } else if (input.shootCharge !== null && input.shootCharge !== undefined) {
      executeShot(state, player, input.shootCharge, input.aimX ?? attackGoalX(0), input.aimY ?? PITCH.centreY);
    }
  } else if (input.press) {
    resolvePress(state, player);
  }
}

function finishMatch(state) {
  state.phase = 'fulltime';
  if (state.cup && state.score[0] === state.score[1]) state.winner = 'shared';
  else state.winner = state.score[0] === state.score[1] ? null : state.score[0] > state.score[1] ? 0 : 1;
  logEvent(state, `fulltime ${state.score[0]}-${state.score[1]}`);
}

export function stepMatch(state, input) {
  state.tickEvents = [];
  if (state.phase === 'fulltime') return state.tickEvents;
  state.tick += 1;
  const dt = MATCH.step;
  stepCrowdZones(state);

  if (state.phase === 'goal') {
    state.phaseTimer -= 1;
    if (state.phaseTimer <= 0) {
      if (state.golden.active) finishMatch(state);
      else if (state.time >= MATCH.matchSeconds) finishMatch(state);
      else placeKickoff(state, 1 - (state.lastGoal?.team ?? 0));
    }
    return state.tickEvents;
  }

  if (state.phase === 'halftime') {
    state.phaseTimer -= 1;
    if (state.phaseTimer <= 0) placeKickoff(state, 1);
    return state.tickEvents;
  }

  if (state.phase === 'restart') {
    const restart = state.restart;
    restart.timer -= 1;
    let taker = null;
    let takerDistance = Infinity;
    for (const player of state.teams[restart.team].players) {
      const distance = dist(player.x, player.y, restart.x, restart.y);
      if (distance < takerDistance) {
        takerDistance = distance;
        taker = player;
      }
    }
    if (taker) movePlayer(state, taker, { tx: restart.x, ty: restart.y, sprint: true }, dt);
    if (restart.timer <= 0 && takerDistance < 26) {
      taker.x = restart.x;
      taker.y = restart.y;
      gainControl(state, taker, 'restart');
      state.phase = 'play';
      state.restart = null;
    } else if (restart.timer < -240 && taker) {
      taker.x = restart.x;
      taker.y = restart.y;
      gainControl(state, taker, 'restart');
      state.phase = 'play';
      state.restart = null;
    }
    return state.tickEvents;
  }

  const goalBefore = state.score[0] + state.score[1];
  handleBallEvents(state);
  const goalThisTick = state.score[0] + state.score[1] > goalBefore;
  if (state.phase !== 'play') return state.tickEvents;

  const controlled = state.teams[0].players[state.controlled];
  for (const side of state.teams) {
    for (const player of side.players) {
      if (player.pressCooldown > 0) player.pressCooldown -= 1;
      if (player.role === 'GK') {
        keeperStep(state, player, dt);
        continue;
      }
      if (player === controlled && input) {
        applyInputIntent(state, player, input, dt);
        continue;
      }
      const intent = decidePlayer(state, player);
      if (intent.action === 'pass' && intent.target) executePass(state, player, intent.target, { through: intent.through });
      else if (intent.action === 'shoot') executeShot(state, player, intent.charge, intent.aimX, intent.aimY);
      movePlayer(state, player, intent, dt);
      if (intent.action === 'press' && !goalThisTick) resolvePress(state, player);
    }
  }

  const ball = state.ball;
  if (ball.owner) {
    ball.x = ball.owner.x + Math.cos(ball.owner.facing) * 13;
    ball.y = ball.owner.y + Math.sin(ball.owner.facing) * 13;
    ball.z = 0;
    ball.arcTrail.length = 0;
    const dribbledGoal = isGoal(ball);
    if (dribbledGoal) {
      registerGoal(state, ball.owner.team);
      return state.tickEvents;
    }
  }

  for (const side of state.teams) {
    const teamHasBall = state.lastTouchTeam === side.players[0].team;
    for (const player of side.players) {
      const moving = Math.hypot(player.vx ?? 0, player.vy ?? 0) > 12 || player === controlled;
      const mode = player.sprinting ? 'sprint' : moving ? 'jog' : 'walk';
      const soloDribble = ball.owner === player && state.tick - state.holderSinceTick > 240;
      stepStamina(player, { mode, teamHasBall, soloDribble, surfaceScale: state.pitch.staminaScale, team: player.team }, dt);
    }
  }

  state.time += dt;
  state.stats[state.lastTouchTeam].possessionTicks += 1;

  if (state.golden.active) {
    if (state.tick >= state.golden.capTick) finishMatch(state);
    return state.tickEvents;
  }
  if (!state.halftimeDone && state.time >= MATCH.halfSeconds) {
    state.halftimeDone = true;
    state.phase = 'halftime';
    state.phaseTimer = MATCH.halftimeTicks;
    logEvent(state, 'halftime');
    return state.tickEvents;
  }
  if (state.time >= MATCH.matchSeconds) {
    if (state.cup && state.score[0] === state.score[1]) {
      state.golden.active = true;
      state.golden.capTick = state.tick + MATCH.goldenCapTicks;
      placeKickoff(state, 1);
      logEvent(state, 'golden-goal');
    } else {
      finishMatch(state);
    }
  }
  return state.tickEvents;
}

export { CLUBS };
