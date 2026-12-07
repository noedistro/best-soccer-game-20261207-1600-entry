// Ball physics: travel, friction, rising shots, posts, goals and out-of-bounds calls.
import { ARC, BALL, PITCH } from './config.js';

export const BALL_EVENT = {
  GOAL_LEFT: 1,
  GOAL_RIGHT: 2,
  POST: 4,
  OUT_SIDE: 8,
  OUT_BACK: 16,
  BOUNCE_BOARD: 32,
};

export function createBall() {
  return {
    x: PITCH.centreX, y: PITCH.centreY,
    vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, passTarget: null, passFrom: null,
    lastTouchTeam: 0, lastTouchPlayer: null,
    shot: null, curlAccel: 0, looseTicks: 0,
    arcTrail: [],
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function launchBall(ball, vx, vy, vz = 0) {
  const speed = Math.hypot(vx, vy);
  const scale = speed > BALL.maxSpeed ? BALL.maxSpeed / speed : 1;
  ball.vx = vx * scale;
  ball.vy = vy * scale;
  ball.vz = vz;
  ball.owner = null;
  ball.looseTicks = 0;
}

export function isGoal(ball) {
  if (ball.y < PITCH.mouthY0 || ball.y > PITCH.mouthY1) return null;
  if (ball.x - BALL.radius >= PITCH.goalLineR) return 'right';
  if (ball.x + BALL.radius <= PITCH.goalLineL) return 'left';
  return null;
}

export function shadowOffset(ball) {
  return ball.z * 0.35;
}

function postPoints() {
  return [
    { x: PITCH.goalLineL, y: PITCH.mouthY0 },
    { x: PITCH.goalLineL, y: PITCH.mouthY1 },
    { x: PITCH.goalLineR, y: PITCH.mouthY0 },
    { x: PITCH.goalLineR, y: PITCH.mouthY1 },
  ];
}

export function stepBall(ball, dt, pitch) {
  let events = 0;
  if (ball.owner) {
    ball.arcTrail.length = 0;
    return events;
  }
  ball.looseTicks += 1;

  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= BALL.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  if (ball.curlAccel !== 0) {
    const speed = ballSpeed(ball);
    if (speed > 1) {
      const px = -ball.vy / speed;
      const py = ball.vx / speed;
      ball.vx += px * ball.curlAccel * dt;
      ball.vy += py * ball.curlAccel * dt;
    }
  }

  const decay = Math.max(0, 1 - BALL.friction * (pitch?.frictionScale ?? 1) * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  if (ballSpeed(ball) < BALL.restSpeed && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  ball.arcTrail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.arcTrail.length > ARC.arcTrailMax) ball.arcTrail.shift();

  for (const post of postPoints()) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const reach = BALL.radius + BALL.postRadius;
    const distance = Math.hypot(dx, dy);
    if (distance < reach && distance > 0 && ball.z < 40) {
      const nx = dx / distance;
      const ny = dy / distance;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * nx) * 0.72;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.72;
        ball.x = post.x + nx * reach;
        ball.y = post.y + ny * reach;
        events |= BALL_EVENT.POST;
      }
    }
  }

  const goal = isGoal(ball);
  if (goal === 'right') events |= BALL_EVENT.GOAL_RIGHT;
  if (goal === 'left') events |= BALL_EVENT.GOAL_LEFT;
  if (goal) return events;

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  if (ball.y < top + BALL.radius || ball.y > bottom - BALL.radius) {
    if (pitch?.boards) {
      ball.y = ball.y < top + BALL.radius ? top + BALL.radius : bottom - BALL.radius;
      ball.vy = -ball.vy * 0.78;
      events |= BALL_EVENT.BOUNCE_BOARD;
    } else if (ball.y < top || ball.y > bottom) {
      events |= BALL_EVENT.OUT_SIDE;
    }
  }

  if (ball.x < PITCH.goalLineL - BALL.radius || ball.x > PITCH.goalLineR + BALL.radius) {
    if (ball.y < PITCH.mouthY0 || ball.y > PITCH.mouthY1) events |= BALL_EVENT.OUT_BACK;
  }

  return events;
}
