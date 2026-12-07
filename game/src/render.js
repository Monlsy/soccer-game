// Harbor Cup — everything the eye sees, drawn on one canvas.
// One clear job: pitch, stands and crowd, players, ball, scoreboard, banners
// and the title / full-time screens. It never changes match state.

import {
  CANVAS_W, CANVAS_H, PITCH, GOAL_HALF, GOAL_DEPTH, POST_R,
  BALL_R, PLAYER_R, PHASE, HOME, AWAY, clamp,
} from './config.js';

const CROWD_COLORS = ['#f5f5f5', '#ffd54f', '#ff8a65', '#4fc3f7', '#aed581', '#f06292', '#fff176', '#b39ddb'];

function mulberry(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = this._buildCrowd();
    this.time = 0;
  }

  _buildCrowd() {
    const rand = mulberry(20261207);
    const dots = [];
    // Stands: top, bottom, left and right margins around the pitch.
    const zones = [
      { x0: PITCH.x - 60, y0: 8, x1: PITCH.x + PITCH.w + 60, y1: PITCH.y - 14 }, // top
      { x0: PITCH.x - 60, y0: PITCH.y + PITCH.h + 14, x1: PITCH.x + PITCH.w + 60, y1: CANVAS_H - 8 }, // bottom
      { x0: 8, y0: PITCH.y - 10, x1: PITCH.x - 14, y1: PITCH.y + PITCH.h + 10 }, // left
      { x0: PITCH.x + PITCH.w + 14, y0: PITCH.y - 10, x1: CANVAS_W - 8, y1: PITCH.y + PITCH.h + 10 }, // right
    ];
    for (const z of zones) {
      const count = Math.floor(((z.x1 - z.x0) * (z.y1 - z.y0)) / 260);
      for (let i = 0; i < count; i++) {
        dots.push({
          x: z.x0 + rand() * (z.x1 - z.x0),
          y: z.y0 + rand() * (z.y1 - z.y0),
          r: 2.2 + rand() * 2.4,
          c: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
          ph: rand() * Math.PI * 2,
          sp: 2 + rand() * 3,
        });
      }
    }
    return dots;
  }

  draw(match, nowMs) {
    const ctx = this.ctx;
    this.time = nowMs / 1000;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    this._drawStands(ctx);
    this._drawPitch(ctx);
    this._drawGoals(ctx);
    this._drawCrowd(ctx, match);
    this._drawPlayers(ctx, match);
    this._drawBall(ctx, match);
    this._drawHud(ctx, match);
    if (match.phase === PHASE.TITLE) this._drawTitle(ctx, match);
    if (match.phase === PHASE.KICKOFF) this._drawCenterFlash(ctx, 'KICK OFF', '#ffffff');
    if (match.phase === PHASE.GOAL) this._drawGoalBanner(ctx, match);
    if (match.phase === PHASE.FULLTIME) this._drawFulltime(ctx, match);
    if (match.paused && match.phase === PHASE.PLAY) this._drawCenterFlash(ctx, 'PAUSED — P TO RESUME', '#ffffff');
  }

  _drawStands(ctx) {
    ctx.fillStyle = '#1b2a4a';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // Stand tiers: darker bands with a light rail line.
    ctx.fillStyle = '#22355c';
    ctx.fillRect(0, 0, CANVAS_W, PITCH.y - 10);
    ctx.fillRect(0, PITCH.y + PITCH.h + 10, CANVAS_W, CANVAS_H - PITCH.y - PITCH.h - 10);
    ctx.fillRect(0, PITCH.y - 10, PITCH.x - 10, PITCH.h + 20);
    ctx.fillRect(PITCH.x + PITCH.w + 10, PITCH.y - 10, CANVAS_W - PITCH.x - PITCH.w - 10, PITCH.h + 20);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(PITCH.x - 12, PITCH.y - 12, PITCH.w + 24, PITCH.h + 24);
  }

  _drawCrowd(ctx, match) {
    const excite = match.crowdExcite;
    for (const d of this.crowd) {
      const jump = Math.abs(Math.sin(this.time * d.sp + d.ph)) * 7 * excite;
      ctx.fillStyle = d.c;
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawPitch(ctx) {
    // Mowing stripes.
    const stripeW = PITCH.w / 12;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2e9e4f' : '#279245';
      ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
    }
    // Border and markings.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const left of [true, false]) {
      const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
      const dir = left ? 1 : -1;
      ctx.strokeRect(left ? x0 : x0 - 150, PITCH.y + PITCH.h / 2 - 130, 150, 260);
      ctx.strokeRect(left ? x0 : x0 - 62, PITCH.y + PITCH.h / 2 - 78, 62, 156);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(x0 + dir * 104, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(x0, cy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  _drawGoals(ctx) {
    const cy = PITCH.y + PITCH.h / 2;
    for (const left of [true, false]) {
      const x0 = left ? PITCH.x : PITCH.x + PITCH.w;
      const dir = left ? -1 : 1;
      // Net: translucent white mesh box behind the line.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(left ? x0 - GOAL_DEPTH : x0, cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(left ? x0 - (GOAL_DEPTH * i) / 4 : x0 + (GOAL_DEPTH * i) / 4, cy - GOAL_HALF);
        ctx.lineTo(left ? x0 - (GOAL_DEPTH * i) / 4 : x0 + (GOAL_DEPTH * i) / 4, cy + GOAL_HALF);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i++) {
        const yy = cy - GOAL_HALF + (GOAL_HALF * 2 * i) / 6;
        ctx.beginPath();
        ctx.moveTo(left ? x0 - GOAL_DEPTH : x0, yy);
        ctx.lineTo(left ? x0 : x0 + GOAL_DEPTH, yy);
        ctx.stroke();
      }
      // Frame.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x0 + dir * GOAL_DEPTH, cy - GOAL_HALF);
      ctx.lineTo(x0, cy - GOAL_HALF);
      ctx.lineTo(x0, cy + GOAL_HALF);
      ctx.lineTo(x0 + dir * GOAL_DEPTH, cy + GOAL_HALF);
      ctx.stroke();
      // Posts.
      ctx.fillStyle = '#ffffff';
      for (const py of [cy - GOAL_HALF, cy + GOAL_HALF]) {
        ctx.beginPath();
        ctx.arc(x0, py, POST_R, 0, Math.PI * 2);
        ctx.fill();
      }
      void dir;
    }
  }

  _drawPlayers(ctx, match) {
    for (const p of match.players) {
      const team = p.team === 'home' ? HOME : AWAY;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 8, PLAYER_R, PLAYER_R * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      // Kit circle with trim ring.
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_R - 2), p.y + Math.sin(p.face) * (PLAYER_R - 2));
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 0.5);
      // Controlled-player ring + name tag.
      if (p === match.controlled && match.phase !== PHASE.TITLE) {
        const pulse = 3 + Math.sin(this.time * 5) * 1.5;
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 5 + pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - PLAYER_R - 16);
        ctx.lineTo(p.x - 6, p.y - PLAYER_R - 24);
        ctx.lineTo(p.x + 6, p.y - PLAYER_R - 24);
        ctx.closePath();
        ctx.fill();
      }
      // Stamina arc for the controlled player when it is low.
      if (p === match.controlled && p.stamina < 60 && match.phase === PHASE.PLAY) {
        ctx.strokeStyle = p.stamina < 25 ? '#ff5252' : '#ffd54f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 11, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
        ctx.stroke();
      }
    }
  }

  _drawBall(ctx, match) {
    const b = match.ball;
    const lift = b.z || 0;
    // Shadow shrinks as the ball rises.
    const shR = BALL_R * (1 - clamp(lift / 320, 0, 0.45));
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(b.x + 2, b.y + 6, shR, shR * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - lift;
    // Classic paneled ball.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(b.x, by, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x - 6, by - 4, 2, 0, Math.PI * 2);
    ctx.arc(b.x + 6, by - 4, 2, 0, Math.PI * 2);
    ctx.arc(b.x, by + 7, 2, 0, Math.PI * 2);
    ctx.fill();
    // Motion trail when it flies.
    const sp = b.speed();
    if (sp > 300) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x, by);
      ctx.lineTo(b.x - (b.vx / sp) * 26, by - (b.vy / sp) * 26);
      ctx.stroke();
    }
  }

  _drawHud(ctx, match) {
    // Scoreboard: dark pill, top centre.
    const w = 420, h = 52, x = (CANVAS_W - w) / 2, y = 14;
    ctx.fillStyle = 'rgba(10,16,32,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(HOME.short, x + 62, y + h / 2);
    ctx.fillText(AWAY.short, x + w - 62, y + h / 2);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${match.score.home}  –  ${match.score.away}`, x + w / 2, y + h / 2 + 1);
    // Clock under the score.
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(match.clockText(), x + w / 2, y + h + 16);
    // Team colour chips.
    ctx.fillStyle = HOME.kit;
    ctx.beginPath();
    ctx.arc(x + 28, y + h / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = AWAY.kit;
    ctx.beginPath();
    ctx.arc(x + w - 28, y + h / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    // Controls hint, bottom left.
    ctx.fillStyle = 'rgba(10,16,32,0.72)';
    ctx.beginPath();
    ctx.roundRect(14, CANVAS_H - 36, 560, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#e8eef7';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows move   •   SHIFT sprint   •   SPACE shoot   •   X or CLICK pass   •   P pause   •   M mute', 24, CANVAS_H - 23);
    // Shots tally, bottom right.
    ctx.fillStyle = 'rgba(10,16,32,0.72)';
    ctx.beginPath();
    ctx.roundRect(CANVAS_W - 214, CANVAS_H - 36, 200, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#e8eef7';
    ctx.textAlign = 'center';
    ctx.fillText(`Shots   HAR ${match.shots.home}  –  ${match.shots.away} DOC`, CANVAS_W - 114, CANVAS_H - 23);
  }

  _panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,14,30,0.82)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  _drawTitle(ctx, match) {
    ctx.fillStyle = 'rgba(6,10,22,0.45)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    this._panel(ctx, CANVAS_W / 2 - 330, 150, 660, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('★  HARBOR CUP  ★', CANVAS_W / 2, 200);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('5-A-SIDE SOCCER', CANVAS_W / 2, 262);
    ctx.fillStyle = '#cfe0f5';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Harbor City  vs  Dockside Rovers  —  2-minute match', CANVAS_W / 2, 306);
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('You control the gold-ringed Harbor City player. Pass, shoot, win.', CANVAS_W / 2, 340);
    ctx.fillText('First to the most goals when the clock hits 00:00 takes the cup.', CANVAS_W / 2, 366);
    const blink = Math.sin(this.time * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('PRESS ANY KEY OR CLICK TO KICK OFF', CANVAS_W / 2, 428);
    }
    ctx.fillStyle = '#9fb4d4';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('WASD move · SHIFT sprint · SPACE shoot · X / click pass · P pause', CANVAS_W / 2, 462);
  }

  _drawCenterFlash(ctx, text, color) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(text, CANVAS_W / 2, 120);
    ctx.fillStyle = color;
    ctx.fillText(text, CANVAS_W / 2, 120);
  }

  _drawGoalBanner(ctx, match) {
    const team = match.lastGoal === 'home' ? HOME : AWAY;
    const t = match.phaseT / 1000;
    const pop = t < 0.25 ? 0.6 + (t / 0.25) * 0.4 : 1;
    ctx.save();
    ctx.translate(CANVAS_W / 2, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText('GOAL!', 0, 0);
    ctx.fillStyle = '#ffd54f';
    ctx.fillText('GOAL!', 0, 0);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(`${team.name}  ${match.score.home} – ${match.score.away}`, 0, 52);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${team.name}  ${match.score.home} – ${match.score.away}`, 0, 52);
    ctx.restore();
    // Confetti burst.
    const rand = mulberry(99);
    for (let i = 0; i < 90; i++) {
      const a = rand() * Math.PI * 2;
      const r = 40 + rand() * 260 * Math.min(t, 1);
      const cx = CANVAS_W / 2 + Math.cos(a) * r;
      const cy = 300 + Math.sin(a) * r * 0.6 + t * 60;
      ctx.fillStyle = CROWD_COLORS[i % CROWD_COLORS.length];
      ctx.fillRect(cx, cy, 6, 4);
    }
  }

  _drawFulltime(ctx, match) {
    ctx.fillStyle = 'rgba(6,10,22,0.5)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    this._panel(ctx, CANVAS_W / 2 - 330, 150, 660, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS_W / 2, 200);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(match.resultText(), CANVAS_W / 2, 258);
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(`${HOME.name}  ${match.score.home} – ${match.score.away}  ${AWAY.name}`, CANVAS_W / 2, 318);
    ctx.fillStyle = '#cfe0f5';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`Shots: Harbor City ${match.shots.home}  ·  Dockside Rovers ${match.shots.away}`, CANVAS_W / 2, 356);
    const blink = Math.sin(this.time * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('PRESS ANY KEY OR CLICK FOR A REMATCH', CANVAS_W / 2, 424);
    }
  }
}
