// Harbour Arc shots: launch lift, stored apex, keeper-beaten verdicts and live ball telemetry.
import { BALL, KEEPER, SHOT, clamp } from './config.js';
import { ballSpeed } from './ball.js';
import { curlFor } from './moves.js';

export function apexOf(vz) {
  return vz > 0 ? (vz * vz) / (2 * BALL.gravity) : 0;
}

export function launchArcShot(ball, charge, shapeValue, aimOffset) {
  const power = clamp(charge, 0, 1);
  const vz = power * SHOT.maxLift;
  ball.vz = vz;
  ball.curlAccel = curlFor(shapeValue, clamp(aimOffset, -1, 1));
  return {
    vz,
    curlAccel: ball.curlAccel,
    apexPx: apexOf(vz),
    powerPct: clamp(Math.round((ballSpeed(ball) / BALL.maxSpeed) * 100), 0, 100),
  };
}

export function keeperBeaten(ball, keeper, tick, reactTick) {
  const distance = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
  const canSave = distance <= KEEPER.diveReach
    && Math.abs(ball.x - keeper.x) <= 34
    && ball.z <= KEEPER.highReachZ
    && tick >= reactTick;
  if (canSave) return { beaten: false, beatenBy: null };
  if (ball.z > KEEPER.highReachZ) return { beaten: true, beatenBy: 'height' };
  if (tick < reactTick) return { beaten: true, beatenBy: 'reaction' };
  return { beaten: true, beatenBy: 'reach' };
}

export function beatenPhrase(beatenBy) {
  if (beatenBy === 'height') return 'over the dive';
  if (beatenBy === 'reach') return 'beyond the glove';
  return null;
}

export function ballTelemetry(ball) {
  const speedPxS = ballSpeed(ball);
  return {
    speedPxS,
    apexPx: ball.shot?.apexPx ?? 0,
    powerPct: clamp(Math.round((speedPxS / BALL.maxSpeed) * 100), 0, 100),
    curlDir: Math.sign(ball.curlAccel || 0),
  };
}
