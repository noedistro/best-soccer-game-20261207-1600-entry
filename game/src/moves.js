// The 12 named moves and the Shape meter: shaping a move is detected, named and rewarded.
import { PITCH, SHAPE, TRIANGLE, clamp, dist } from './config.js';

export const MOVES = [
  { id: 'tide-switch', name: 'Tide Switch', desc: 'Switch play flank to flank in three passes or fewer' },
  { id: 'one-two', name: 'Harbour One-Two', desc: 'Pass and take the return within 1.2 seconds' },
  { id: 'lantern-cross', name: 'Lantern Cross', desc: 'Wide final-third pass swung into the box' },
  { id: 'gullwatch-counter', name: 'Gullwatch Counter', desc: 'Regain the ball and shoot within six seconds' },
  { id: 'iron-press', name: 'Iron Press', desc: 'Win the ball by pressing in the opponent third' },
  { id: 'brinepool-triangle', name: 'Brinepool Triangle', desc: 'Three players, three passes, no long dribble' },
  { id: 'kettle-turn', name: 'Kettle Turn', desc: 'Receive under pressure, turn, pass forward' },
  { id: 'fenwick-wall', name: 'Fenwick Wall', desc: 'Five passes without losing the ball' },
  { id: 'pierhead-header', name: 'Pierhead Header', desc: 'Headed goal from a cross' },
  { id: 'saltmarsh-slide', name: 'Saltmarsh Slide', desc: 'Win the ball with a sprinting slide tackle' },
  { id: 'last-light-lob', name: 'Last-Light Lob', desc: 'Rising shot scored over the keeper' },
  { id: 'full-tide-surge', name: 'Full-Tide Surge', desc: 'Goal within ten seconds of kickoff' },
];

const ONE_TWO_TICKS = 72, COUNTER_TICKS = 360, HEADER_TICKS = 24, SURGE_TICKS = 600;

export function createShape() { return { value: 0 }; }

export function addShape(shape, amount = 1) { shape.value = clamp(shape.value + amount, 0, SHAPE.cap); }

export function turnoverShape(shape) { shape.value = Math.floor(shape.value / 2); }

export function shotSigmaDeg(shapeValue) {
  const index = clamp(Math.round(shapeValue), 0, SHAPE.cap);
  return SHAPE.sigmaByShape[index];
}

export function curlFor(shapeValue, aimOffset) {
  if (shapeValue < SHAPE.curlMinShape) return 0;
  return clamp(aimOffset, -1, 1) * SHAPE.curlMaxAccel;
}

export function createMoveTracker() {
  return {
    possessionTeam: null,
    chain: [],
    streak: 0,
    chainStartSide: null,
    chainStartIndex: 0,
    lastRegain: null,
    kickoffTick: 0,
    fired: new Set(),
  };
}

function sideOf(y) {
  if (y < PITCH.centreY - 40) return 'left';
  if (y > PITCH.centreY + 40) return 'right';
  return null;
}

function inOpponentThird(team, x) {
  const third = (PITCH.goalLineR - PITCH.goalLineL) / 3;
  return team === 0 ? x > PITCH.goalLineL + third * 2 : x < PITCH.goalLineR - third * 2;
}

function resetChain(tracker) {
  tracker.chain = [];
  tracker.streak = 0;
  tracker.chainStartSide = null;
  tracker.chainStartIndex = 0;
}

export function detectMoves(tracker, event) {
  const completed = [];
  const fire = (id) => {
    const key = `${event.tick}:${id}`;
    if (tracker.fired.has(key)) return;
    tracker.fired.add(key);
    if (tracker.fired.size > 400) tracker.fired.clear();
    completed.push(id);
  };

  if (event.type === 'kickoff') {
    tracker.kickoffTick = event.tick;
    resetChain(tracker);
    tracker.possessionTeam = null;
    return completed;
  }

  if (event.type === 'turnover') {
    resetChain(tracker);
    tracker.possessionTeam = 1 - event.team;
    return completed;
  }

  if (event.type === 'regain') {
    tracker.lastRegain = { team: event.team, tick: event.tick };
    tracker.possessionTeam = event.team;
    resetChain(tracker);
    if (event.byPress && inOpponentThird(event.team, event.x)) fire('iron-press');
    return completed;
  }

  if (event.type === 'tackle') {
    if (event.won && event.sprinting) fire('saltmarsh-slide');
    return completed;
  }

  if (event.type === 'shot') {
    if (tracker.lastRegain && tracker.lastRegain.team === event.team && event.tick - tracker.lastRegain.tick <= COUNTER_TICKS) {
      fire('gullwatch-counter');
    }
    return completed;
  }

  if (event.type === 'goal') {
    if (event.afterCrossTicks !== null && event.afterCrossTicks !== undefined && event.afterCrossTicks <= HEADER_TICKS && event.z >= 12) {
      fire('pierhead-header');
    }
    if (event.rising && (event.beatenBy === 'height' || event.beatenBy === 'reach')) fire('last-light-lob');
    const kickoffTick = event.kickoffTick ?? tracker.kickoffTick;
    if (event.tick - kickoffTick <= SURGE_TICKS) fire('full-tide-surge');
    return completed;
  }

  if (event.type === 'pass') {
    if (tracker.possessionTeam !== event.team) {
      resetChain(tracker);
      tracker.possessionTeam = event.team;
    }
    const previous = tracker.chain[tracker.chain.length - 1];

    if (previous && previous.from === event.to && previous.to === event.from && event.tick - previous.tick <= ONE_TWO_TICKS) {
      fire('one-two');
    }
    if (event.wide && event.intoBox) fire('lantern-cross');
    if (event.pressured && event.forward && event.holdSeconds <= 1.5) fire('kettle-turn');

    tracker.chain.push(event);
    tracker.streak += 1;

    const toSide = sideOf(event.toY);
    if (tracker.chainStartSide === null) {
      tracker.chainStartSide = sideOf(event.fromY) ?? toSide;
      tracker.chainStartIndex = tracker.chain.length - 1;
    }
    if (toSide && tracker.chainStartSide && toSide !== tracker.chainStartSide) {
      const passesUsed = tracker.chain.length - tracker.chainStartIndex;
      if (passesUsed <= 3) fire('tide-switch');
      tracker.chainStartSide = toSide;
      tracker.chainStartIndex = tracker.chain.length - 1;
    }

    if (tracker.chain.length >= 3) {
      const last3 = tracker.chain.slice(-3);
      const players = new Set();
      for (const item of last3) {
        players.add(item.from);
        players.add(item.to);
      }
      if (players.size === 3 && last3.every((item) => item.holdSeconds <= 2)) fire('brinepool-triangle');
    }

    if (tracker.streak >= SHAPE.streakPasses) {
      fire('fenwick-wall');
      tracker.streak = 0;
    }
    return completed;
  }

  return completed;
}

function triangleArea(a, b, c) {
  return Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
}

function validTriangle(a, b, c) {
  const sides = [dist(a.x, a.y, b.x, b.y), dist(b.x, b.y, c.x, c.y), dist(a.x, a.y, c.x, c.y)];
  if (sides.some((side) => side < TRIANGLE.minSide || side > TRIANGLE.maxSide)) return null;
  const area = triangleArea(a, b, c);
  if (area < TRIANGLE.minArea) return null;
  const spanX = Math.max(a.x, b.x, c.x) - Math.min(a.x, b.x, c.x);
  const spanY = Math.max(a.y, b.y, c.y) - Math.min(a.y, b.y, c.y);
  if (spanX < TRIANGLE.minSpanX && spanY < TRIANGLE.minSpanY) return null;
  return { players: [a, b, c], area, spanX, spanY };
}

export function triangleFor(state, team) {
  const ball = state.ball;
  const mates = state.teams[team].players.filter((player) => player.role !== 'GK');
  let best = null;
  const consider = (a, b, c) => {
    if ([a, b, c].some((player) => Math.abs(player.x - ball.x) > TRIANGLE.maxSide)) return;
    const candidate = validTriangle(a, b, c);
    if (candidate && (!best || candidate.area > best.area)) best = candidate;
  };
  if (!ball.owner && ball.passFrom && ball.passTarget && ball.passFrom.team === team && ball.passTarget.team === team) {
    for (const third of mates) {
      if (third === ball.passFrom || third === ball.passTarget) continue;
      consider(ball.passFrom, ball.passTarget, third);
    }
    return best;
  }
  if (ball.owner && ball.owner.team === team) {
    for (const second of mates) {
      if (second === ball.owner) continue;
      for (const third of mates) {
        if (third === ball.owner || third === second) continue;
        consider(ball.owner, second, third);
      }
    }
    return best;
  }
  return null;
}

export function chainMatchesTriangle(tracker, triangle) {
  if (!triangle || tracker.chain.length < 2) return false;
  const lastPasses = tracker.chain.slice(-3);
  const chainPlayers = new Set();
  for (const item of lastPasses) {
    chainPlayers.add(item.from);
    chainPlayers.add(item.to);
  }
  if (chainPlayers.size !== 3) return false;
  return triangle.players.every((player) => chainPlayers.has(player.index));
}

export function moveById(id) {
  return MOVES.find((move) => move.id === id) ?? null;
}
