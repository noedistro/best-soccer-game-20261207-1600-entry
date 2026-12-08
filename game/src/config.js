// Match geometry, tuning constants and the entry title: every number the game shows lives here.
export const ENTRY_TITLE = 'TIDELINE DERBY v3: 11v11, 90-second matches, 12 named moves, 8 clubs, 6 pitches, 88 named players, 24 feats - wide one-touch triangles, 3-man quay trap, harbour arc over the dive, 4 erupting stands';

export const SYSTEMS = {
  arc: 'Harbour Arc',
  trap: 'Quay Trap',
  triangle: 'Tideline Triangle',
};

export const VIEW = { width: 1280, height: 720 };

export const PITCH = {
  x: 40, y: 88, w: 1200, h: 544, goalLineL: 64, goalLineR: 1216,
  mouthY0: 312, mouthY1: 408, mouthH: 96, centreX: 640, centreY: 360, circleR: 72,
  boxDepth: 150, boxHalfH: 150, sixDepth: 60, sixHalfH: 84, spotDist: 100, cornerR: 14,
};

export const MATCH = {
  playersPerTeam: 11, matchSeconds: 90, halfSeconds: 45, step: 1 / 60,
  maxFrameSeconds: 0.25, goalCelebrationTicks: 150, halftimeTicks: 120,
  restartTicks: 45, goldenCapTicks: 1800,
};

export const BALL = {
  radius: 9, friction: 0.55, maxSpeed: 950, gravity: 900,
  postRadius: 4, restSpeed: 4, controlRadius: 16, interceptRadius: 13,
};

export const STAMINA = {
  sprintDrain: 9, pressCost: 6, pressMinStamina: 15, jogRegen: 2.5,
  walkRegen: 4, possessionBonus: 1.5, soloDribbleDrain: 3,
  soloDribbleSeconds: 4, lowThreshold: 25, lowPaceFactor: 0.7, lowShotSigmaFactor: 1.8,
};

export const SHAPE = {
  cap: 5, sigmaByShape: [7.0, 7.0, 7.0, 4.5, 3.2, 2.2],
  curlMinShape: 3, curlMaxAccel: 160, streakPasses: 5,
};

export const PASS = {
  minSpeed: 400, maxSpeed: 660, leadFactor: 0.85, touchErrorSpeed: 520,
  loftDistance: 260, triangleSpeedScale: 1.18, triangleSpeedCap: 760,
};

export const ONE_TOUCH_MAX_HOLD = 0.6;

export const ARC = {
  apexCap: 50,
  arcTrailMax: 24,
};

export const TRAP = {
  roles: ['closer', 'locker', 'cover'], wideBand: 150, isolationDist: 170,
  minStamina: 40, poolRadius: 340, closerGap: 30, lockerT: 0.45, coverLane: 240,
};

export const TRIANGLE = {
  minSide: 90, maxSide: 430, minArea: 9000, minSpanX: 190, minSpanY: 130,
};

// Broadcast projection bands; the flat fallback shares them with a rectangle pitch.
export const PROJECTION = {
  enabled: true, farY: 150, nearY: 632,
  farLeft: 150, farRight: 1130, nearLeft: 24, nearRight: 1256,
  minScale: 0.85, maxScale: 1.6, flatScale: 1.06,
};

export const RENDER = {
  playerW: 32, playerH: 42, ballR: 13, ballZScale: 0.22,
  ballRise: 0.9, apexRingR: 16, gloveR: 12,
};

export const CROWD = {
  base: 0.08, decay: 0.992, labelMin: 0.7, anticipationCap: 0.49,
  postPulse: 0.3, postDecay: 0.95, trapPulse: 0.25, trapDecay: 0.97,
};

export const SHOT = {
  minSpeed: 520, chargeSpeed: 380, maxLift: 300, risingLift: 120, chargeSeconds: 0.7,
};

export const PRESS = { radius: 34, foulRadius: 18, foulChance: 0.5 };

export const KEEPER = {
  baseDelay: 0.28, speedDivisor: 4000, minDelay: 0.08, diveReach: 46,
  maxSpeed: 275, highReachZ: 22, homeOffset: 26,
};

export const DIFFICULTY = [
  { id: 'harbour', name: 'Harbour', pressScale: 1.0, keeperDelayScale: 1.15 },
  { id: 'league', name: 'League', pressScale: 1.15, keeperDelayScale: 1.0 },
  { id: 'floodlight', name: 'Floodlight', pressScale: 1.3, keeperDelayScale: 0.85 },
];


export const PLAYER_SPEED = { base: 148, perPace: 13, sprintScale: 1.42 };

export function clampFrameSeconds(dt) {
  if (!Number.isFinite(dt) || dt < 0) return 0;
  return Math.min(dt, MATCH.maxFrameSeconds);
}

export function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function attackGoalX(team) {
  return team === 0 ? PITCH.goalLineR : PITCH.goalLineL;
}

export function defendGoalX(team) {
  return team === 0 ? PITCH.goalLineL : PITCH.goalLineR;
}

export function attackDirection(team) {
  return team === 0 ? 1 : -1;
}
