// Harbor Cup — team AI: teammates hold a shape, opponents press, keepers guard.
// One clear job: given the match state, decide where each non-controlled
// player runs and when the AI carrier shoots or passes.

import {
  PITCH, PLAYER_SPEED, SPRINT_MULT, SHOOT_POWER, PASS_POWER,
  clamp, dist, angleTo,
} from './config.js';
import { movePlayer } from './physics.js';

function formationSpot(p, ball) {
  // Shift the whole shape toward the ball: the team leans up when attacking.
  const lean = (ball.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2); // -1..1
  const dir = p.side.attackDir;
  const fx = p.home.x + lean * 0.16 * dir;
  const fy = p.home.y + lean * 0.04;
  return {
    x: PITCH.x + clamp(fx, 0.05, 0.95) * PITCH.w,
    y: PITCH.y + clamp(fy, 0.08, 0.92) * PITCH.h,
  };
}

function nearestTeammateTo(p, players, tx, ty) {
  let best = null, bestD = Infinity;
  for (const q of players) {
    if (q.team !== p.team || q === p) continue;
    const d = dist(q.x, q.y, tx, ty);
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

function nearestOpponent(p, players) {
  let best = null, bestD = Infinity;
  for (const q of players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) { bestD = d; best = q; }
  }
  return best;
}

// Where the keeper stands: on the line between the ball and the goal centre,
// pulled out when the ball is close.
function keeperSpot(p, ball) {
  const goalX = p.side.attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  const dBall = dist(ball.x, ball.y, goalX, cy);
  const out = clamp(90 - dBall * 0.22, 12, 70);
  const t = clamp((ball.y - cy) / 320, -1, 1);
  return { x: goalX + (p.side.attackDir > 0 ? out : -out), y: cy + t * 46 };
}

export function updateAI(match, dt) {
  const { ball, players } = match;
  const carrier = ball.owner;
  const ballLoose = !carrier && ball.speed() < 200;

  for (const p of players) {
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p === match.controlled) continue; // the human drives this one

    const myGoalX = p.side.attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
    const oppGoalX = p.side.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
    const cy = PITCH.y + PITCH.h / 2;
    let tx, ty, speed = PLAYER_SPEED * 0.92;

    if (p.role === 'GK') {
      const spot = keeperSpot(p, ball);
      tx = spot.x; ty = spot.y;
      // Rush a loose ball rolling into the box.
      if (ballLoose && dist(ball.x, ball.y, myGoalX, cy) < 190) {
        tx = ball.x; ty = ball.y; speed = PLAYER_SPEED * 1.05;
      }
      // Dive at a fast shot heading for the goal.
      if (!carrier && ball.speed() > 480) {
        const headingHome = (p.side.attackDir > 0 && ball.vx < 0) || (p.side.attackDir < 0 && ball.vx > 0);
        if (headingHome && Math.abs(ball.y - cy) < 130) {
          tx = ball.x; ty = ball.y; speed = PLAYER_SPEED * SPRINT_MULT;
        }
      }
    } else if (carrier && carrier.team === p.team) {
      // Attacking shape: spread out, one runner ahead of the carrier.
      const spot = formationSpot(p, ball);
      tx = spot.x; ty = spot.y;
      if (p.role === 'FW') {
        tx = clamp(ball.x + p.side.attackDir * 170, PITCH.x + 40, PITCH.x + PITCH.w - 40);
        ty = clamp(ball.y + (p.home.y > 0.5 ? 90 : -90), PITCH.y + 40, PITCH.y + PITCH.h - 40);
      }
      // The AI carrier dribbles at goal and shoots or passes when it makes sense.
      if (p === carrier) {
        const dGoal = dist(p.x, p.y, oppGoalX, cy);
        const opp = nearestOpponent(p, players);
        const pressured = opp && dist(p.x, p.y, opp.x, opp.y) < 70;
        if (dGoal < 250 || (pressured && dGoal < 420)) {
          const aim = angleTo(p.x, p.y, oppGoalX, cy + (Math.random() - 0.5) * 60);
          ball.kick(aim, SHOOT_POWER * (0.85 + Math.random() * 0.2), 260);
          ball.lastTouch = p;
          match.events.push({ type: 'shot', team: p.team, power: 1 });
          match.onKick(0.9);
        } else if (pressured) {
          const mate = nearestTeammateTo(p, players, oppGoalX, cy);
          if (mate) {
            const aim = angleTo(p.x, p.y, mate.x, mate.y);
            ball.kick(aim, PASS_POWER, 0);
            ball.lastTouch = p;
            match.events.push({ type: 'pass', team: p.team });
            match.onKick(0.5);
          }
        }
        tx = oppGoalX; ty = cy + (p.y - cy) * 0.3;
        speed = PLAYER_SPEED * 0.95;
      }
    } else if (carrier) {
      // Defending: the two nearest press, the rest fall back to shape.
      const d = dist(p.x, p.y, carrier.x, carrier.y);
      const rank = players
        .filter((q) => q.team === p.team && q.role !== 'GK' && q !== match.controlled)
        .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y))
        .indexOf(p);
      if (rank === 0 || rank === 1) {
        tx = carrier.x; ty = carrier.y;
        speed = PLAYER_SPEED * (rank === 0 ? 1.06 : 1.0);
      } else {
        const spot = formationSpot(p, ball);
        tx = spot.x; ty = spot.y;
      }
      void d;
    } else {
      // Loose ball: the nearest outfielder of each team chases, rest hold shape.
      const chasers = players
        .filter((q) => q.team === p.team && q.role !== 'GK' && q !== match.controlled)
        .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      if (chasers[0] === p) {
        tx = ball.x; ty = ball.y; speed = PLAYER_SPEED * 1.05;
      } else {
        const spot = formationSpot(p, ball);
        tx = spot.x; ty = spot.y;
      }
    }

    movePlayer(p, tx, ty, speed, dt, players);
  }

  // The carrier's ball rides with them (ball.update does the carrying).
}
