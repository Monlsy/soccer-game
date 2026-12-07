// Harbor Cup — the match itself: phases, clock, score, control switching,
// shooting, passing, stamina and goal handling.
// One clear job: own the rules; rendering and AI read from it, never the reverse.

import {
  PITCH, MATCH_SECONDS, GOAL_CELEBRATION_MS, KICKOFF_PAUSE_MS,
  PHASE, HOME, AWAY, FORMATION, PLAYER_SPEED, SPRINT_MULT,
  STAMINA_MAX, STAMINA_DRAIN, STAMINA_REGEN, SHOOT_POWER, PASS_POWER,
  CONTROL_R, clamp, dist, angleTo,
} from './config.js';
import { Ball, makePlayer, movePlayer, tryPickup, tryTackle, goalTeam } from './physics.js';
import { updateAI } from './ai.js';

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.ball = new Ball();
    this.players = [];
    for (const spec of FORMATION) this.players.push(makePlayer(HOME, spec, this.players.length));
    for (const spec of FORMATION) this.players.push(makePlayer(AWAY, spec, this.players.length));
    this.events = []; // {type, team, ...} — render reads these for banners/sound
    this.phase = PHASE.TITLE;
    this.phaseT = 0; // ms in the current phase
    this.clock = MATCH_SECONDS;
    this.score = { home: 0, away: 0 };
    this.controlled = null;
    this.lastGoal = null; // 'home' | 'away' | null
    this.goalScorer = null;
    this.shots = { home: 0, away: 0 };
    this.crowdExcite = 0.25;
    this.paused = false;
    this.kickoffTeam = 'home';
    this.resetPositions('home');
  }

  onKick(power) { this.sound.kick(power); }

  resetPositions(kickoffTeam) {
    this.kickoffTeam = kickoffTeam;
    for (const p of this.players) {
      const spec = FORMATION[p.index % FORMATION.length];
      const dir = p.team === 'home' ? 1 : -1;
      // Formation x is measured from the team's own goal; flip for away.
      const fx = p.team === 'home' ? spec.x : 1 - spec.x;
      p.home = { x: PITCH.x + fx * PITCH.w, y: PITCH.y + spec.y * PITCH.h };
      p.x = p.home.x; p.y = p.home.y;
      p.vx = 0; p.vy = 0;
      p.face = p.team === 'home' ? 0 : Math.PI;
      p.stamina = STAMINA_MAX;
      p.kickCooldown = 0;
      void dir;
    }
    this.ball.reset();
    // Kickoff: the ball sits at centre with the kickoff team's nearest forward.
    const fw = this.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    if (fw) { fw.x = PITCH.x + PITCH.w / 2 - (kickoffTeam === 'home' ? 26 : -26); fw.y = PITCH.y + PITCH.h / 2; }
    this.controlled = this.players.find((p) => p.team === 'home' && p.role === 'FW');
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.shots = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.lastGoal = null;
    this.goalScorer = null;
    this.crowdExcite = 0.25;
    this.resetPositions('home');
    this.phase = PHASE.KICKOFF;
    this.phaseT = 0;
    this.sound.unlock();
    this.sound.whistle(1);
  }

  switchControl() {
    // Control the home outfielder nearest the ball (never the keeper).
    let best = null, bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 'home' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && best !== this.controlled) this.controlled = best;
  }

  shoot() {
    const p = this.controlled;
    if (!p || this.ball.owner !== p) return false;
    const oppGoalX = p.side.attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
    const cy = PITCH.y + PITCH.h / 2;
    const aim = angleTo(p.x, p.y, oppGoalX, cy + (Math.random() - 0.5) * 44);
    this.ball.kick(aim, SHOOT_POWER, 300);
    this.ball.lastTouch = p;
    this.shots.home++;
    this.events.push({ type: 'shot', team: 'home', power: 1 });
    this.onKick(1);
    return true;
  }

  passToward(tx, ty) {
    const p = this.controlled;
    if (!p || this.ball.owner !== p) return false;
    // Best teammate in the direction of (tx, ty): ahead of the carrier.
    const aim = angleTo(p.x, p.y, tx, ty);
    let best = null, bestScore = -Infinity;
    for (const q of this.players) {
      if (q.team !== p.team || q === p) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < 30 || d > 520) continue;
      const a = angleTo(p.x, p.y, q.x, q.y);
      const alignment = Math.cos(a - aim);
      if (alignment < 0.2) continue;
      const score = alignment * 2 - d / 520;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (!best) return false;
    const a = angleTo(p.x, p.y, best.x, best.y);
    this.ball.kick(a, PASS_POWER, 0);
    this.ball.lastTouch = p;
    this.events.push({ type: 'pass', team: 'home' });
    this.sound.pass();
    return true;
  }

  handleGoal(team) {
    this.score[team]++;
    this.lastGoal = team;
    this.goalScorer = this.ball.lastTouch;
    this.phase = PHASE.GOAL;
    this.phaseT = 0;
    this.crowdExcite = 1;
    this.sound.goalHorn();
    this.events.push({ type: 'goal', team });
  }

  update(dtMs, input) {
    const dt = Math.min(dtMs / 1000, 0.05);
    this.phaseT += dtMs;
    this.crowdExcite = Math.max(0.25, this.crowdExcite - dt * 0.12);

    // Keys that work in every phase — read once, shared by the phases below.
    const pressed = input.takeKeys();
    for (const code of pressed) {
      if (code === 'KeyM') this.sound.toggleMute();
      if (code === 'KeyP' && (this.phase === PHASE.PLAY || this.phase === PHASE.KICKOFF)) {
        this.paused = !this.paused;
      }
      if (code === 'KeyR' && (this.phase === PHASE.PLAY || this.phase === PHASE.FULLTIME || this.phase === PHASE.GOAL)) {
        this.startMatch();
        return;
      }
    }

    if (this.phase === PHASE.TITLE) {
      // Idle attract mode: the ball drifts, players hold shape.
      this.ball.update(dt);
      if (input.consumeAnyKey() || input.takeClicks().length > 0) this.startMatch();
      return;
    }

    if (this.phase === PHASE.FULLTIME) {
      this.ball.update(dt);
      if (input.consumeAnyKey() || input.takeClicks().length > 0) this.startMatch();
      return;
    }

    if (this.paused) return;

    if (this.phase === PHASE.KICKOFF) {
      if (this.phaseT >= KICKOFF_PAUSE_MS) {
        this.phase = PHASE.PLAY;
        this.phaseT = 0;
      }
      return;
    }

    if (this.phase === PHASE.GOAL) {
      this.ball.update(dt);
      if (this.phaseT >= GOAL_CELEBRATION_MS) {
        this.resetPositions(this.lastGoal === 'home' ? 'away' : 'home');
        this.phase = PHASE.KICKOFF;
        this.phaseT = 0;
      }
      return;
    }

    // ---- PLAY ----
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.phase = PHASE.FULLTIME;
      this.phaseT = 0;
      this.ball.owner = null;
      this.sound.whistle(3);
      this.events.push({ type: 'fulltime' });
      // Drain stale input: a key pressed during play must not instantly
      // trigger the rematch the full-time screen offers.
      input.consumeAnyKey();
      input.takeClicks();
      return;
    }

    // Human control.
    const ctrl = this.controlled;
    if (ctrl) {
      const mv = input.moveVector();
      const wantSprint = input.sprint && ctrl.stamina > 5 && (mv.x !== 0 || mv.y !== 0);
      const speed = PLAYER_SPEED * (wantSprint ? SPRINT_MULT : 1);
      if (wantSprint) ctrl.stamina = Math.max(0, ctrl.stamina - STAMINA_DRAIN * dt);
      else ctrl.stamina = Math.min(STAMINA_MAX, ctrl.stamina + STAMINA_REGEN * dt);
      if (mv.x !== 0 || mv.y !== 0) {
        const tx = ctrl.x + mv.x * 60, ty = ctrl.y + mv.y * 60;
        movePlayer(ctrl, tx, ty, speed, dt, this.players);
        ctrl.face = Math.atan2(mv.y, mv.x);
      } else {
        ctrl.vx *= 0.85; ctrl.vy *= 0.85;
        ctrl.speed = Math.hypot(ctrl.vx, ctrl.vy);
      }
      for (const code of pressed) {
        if (code === 'Space') this.shoot();
        if (code === 'KeyX') this.passToward(this.ball.x + ctrl.side.attackDir * 200, this.ball.y);
      }
      for (const c of input.takeClicks()) this.passToward(c.x, c.y);
    }

    updateAI(this, dt);
    this.ball.update(dt);
    tryPickup(this.ball, this.players);
    tryTackle(this.ball, this.players);

    // Auto-switch control to the home player nearest the ball.
    if (!this.ball.owner || this.ball.owner.team !== 'home') this.switchControl();
    else if (this.ball.owner.team === 'home') this.controlled = this.ball.owner;

    const scorer = goalTeam(this.ball);
    if (scorer) this.handleGoal(scorer);
  }

  clockText() {
    const s = Math.max(0, Math.ceil(this.clock));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  resultText() {
    if (this.score.home > this.score.away) return 'HARBOR CITY WIN!';
    if (this.score.away > this.score.home) return 'DOCKSIDE ROVERS WIN';
    return "IT'S A DRAW";
  }
}
