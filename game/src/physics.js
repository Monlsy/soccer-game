// Harbor Cup — ball and player physics.
// One clear job: integrate motion, friction, walls, posts, tackles and goal
// detection. It knows nothing about AI or rendering.

import {
  PITCH, GOAL_HALF, GOAL_DEPTH, POST_R, BALL_R, PLAYER_R,
  BALL_FRICTION, BALL_STOP, TACKLE_R, CONTROL_R, clamp, dist,
} from './config.js';

export class Ball {
  constructor() { this.reset(); }
  reset() {
    this.x = PITCH.x + PITCH.w / 2;
    this.y = PITCH.y + PITCH.h / 2;
    this.vx = 0; this.vy = 0;
    this.z = 0;   // shot lift: visual height, decays back to 0
    this.vz = 0;
    this.owner = null; // player carrying the ball, or null when loose
    this.lastTouch = null;
  }
  speed() { return Math.hypot(this.vx, this.vy); }
  kick(angle, power, lift = 0) {
    this.vx = Math.cos(angle) * power;
    this.vy = Math.sin(angle) * power;
    this.vz = lift;
    this.owner = null;
  }
  update(dt) {
    if (this.owner) {
      // Carried: ride just ahead of the carrier.
      const p = this.owner;
      this.x = p.x + Math.cos(p.face) * (PLAYER_R + BALL_R - 2);
      this.y = p.y + Math.sin(p.face) * (PLAYER_R + BALL_R - 2);
      this.vx = 0; this.vy = 0;
      this.z = 0; this.vz = 0;
      return;
    }
    const f = Math.pow(BALL_FRICTION, dt * 60);
    this.vx *= f; this.vy *= f;
    if (this.speed() < BALL_STOP) { this.vx = 0; this.vy = 0; }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Lift arc.
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz * dt;
      this.vz -= 900 * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; }
    }
    this.bounceWalls();
  }
  bounceWalls() {
    const top = PITCH.y + BALL_R, bottom = PITCH.y + PITCH.h - BALL_R;
    const left = PITCH.x + BALL_R, right = PITCH.x + PITCH.w - BALL_R;
    if (this.y < top) { this.y = top; this.vy = Math.abs(this.vy) * 0.55; }
    if (this.y > bottom) { this.y = bottom; this.vy = -Math.abs(this.vy) * 0.55; }
    const inMouth = Math.abs(this.y - (PITCH.y + PITCH.h / 2)) < GOAL_HALF - BALL_R;
    if (!inMouth) {
      if (this.x < left) { this.x = left; this.vx = Math.abs(this.vx) * 0.55; }
      if (this.x > right) { this.x = right; this.vx = -Math.abs(this.vx) * 0.55; }
    } else {
      // Inside the mouth the ball may enter the net, but the netting stops it.
      const netL = PITCH.x - GOAL_DEPTH + BALL_R, netR = PITCH.x + PITCH.w + GOAL_DEPTH - BALL_R;
      if (this.x < netL) { this.x = netL; this.vx = Math.abs(this.vx) * 0.3; }
      if (this.x > netR) { this.x = netR; this.vx = -Math.abs(this.vx) * 0.3; }
    }
    // Posts: little circles at the mouth corners that bounce the ball.
    for (const px of [PITCH.x, PITCH.x + PITCH.w]) {
      for (const py of [PITCH.y + PITCH.h / 2 - GOAL_HALF, PITCH.y + PITCH.h / 2 + GOAL_HALF]) {
        const d = dist(this.x, this.y, px, py);
        const min = BALL_R + POST_R;
        if (d > 0 && d < min) {
          const nx = (this.x - px) / d, ny = (this.y - py) / d;
          this.x = px + nx * min; this.y = py + ny * min;
          const dot = this.vx * nx + this.vy * ny;
          if (dot < 0) {
            this.vx -= 2 * dot * nx; this.vy -= 2 * dot * ny;
            this.vx *= 0.7; this.vy *= 0.7;
          }
        }
      }
    }
  }
}

// Which team scores when the ball enters a net: the net on the left belongs
// to the home side (they defend it), so a ball in the left net is an away goal.
export function goalTeam(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  if (Math.abs(ball.y - cy) >= GOAL_HALF) return null;
  if (ball.x < PITCH.x - 2) return 'away';
  if (ball.x > PITCH.x + PITCH.w + 2) return 'home';
  return null;
}

export function makePlayer(team, spec, index) {
  // team is the HOME/AWAY object from config.js; .team stays the string key
  // (render and match compare it), .side carries the object (attackDir, kit).
  return {
    team: team.key, side: team, role: spec.role, num: spec.num, index,
    x: 0, y: 0, vx: 0, vy: 0,
    face: team.attackDir > 0 ? 0 : Math.PI,
    speed: 0,
    stamina: 100,
    home: { x: 0, y: 0 }, // formation anchor, set by match
    target: null, // {x, y} the AI is steering toward
    kickCooldown: 0,
  };
}

// Move a player toward (tx, ty) at up to `speed` px/s, with simple separation
// from other players so bodies never overlap.
export function movePlayer(p, tx, ty, speed, dt, others) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 4) {
    const sp = Math.min(speed, d / dt);
    p.vx = (dx / d) * sp;
    p.vy = (dy / d) * sp;
    p.face = Math.atan2(dy, dx);
  } else {
    p.vx *= 0.8; p.vy *= 0.8;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
  p.speed = Math.hypot(p.vx, p.vy);
  // Separation.
  for (const o of others) {
    if (o === p) continue;
    const dd = dist(p.x, p.y, o.x, o.y);
    const min = PLAYER_R * 2 - 2;
    if (dd > 0 && dd < min) {
      const nx = (p.x - o.x) / dd, ny = (p.y - o.y) / dd;
      const push = (min - dd) / 2;
      p.x += nx * push; p.y += ny * push;
      p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
      p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
    }
  }
}

// Pick-up: a loose ball is claimed by the closest player inside CONTROL_R.
// A fast-moving ball (a shot or a hard pass) cannot be caught out of the air.
export function tryPickup(ball, players) {
  if (ball.owner || ball.speed() > 380) return null;
  let best = null, bestD = CONTROL_R;
  for (const p of players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best;
  }
  return best;
}

// Tackle: an opponent close to the carrier steals the ball loose.
export function tryTackle(ball, players) {
  if (!ball.owner) return null;
  for (const p of players) {
    if (p.team === ball.owner.team) continue;
    if (p.kickCooldown > 0) continue;
    if (dist(p.x, p.y, ball.x, ball.y) < TACKLE_R) {
      p.kickCooldown = 0.7;
      ball.owner = null;
      const a = Math.atan2(ball.y - p.y, ball.x - p.x);
      ball.kick(a, 160 + Math.random() * 80);
      ball.lastTouch = p;
      return p;
    }
  }
  return null;
}
