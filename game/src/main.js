// Harbor Cup — boot and the game loop.
// One clear job: wire canvas, input, sound, match and renderer together and
// run the frame loop. Also exposes a small debug handle the maker uses to
// play-test and take screenshots (window.__harbor).

import { CANVAS_W, CANVAS_H } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Match } from './match.js';
import { Renderer } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const input = new Input(canvas);
const sound = new SoundBank();
const match = new Match(sound);
const renderer = new Renderer(canvas);

const status = document.getElementById('status');
function announce(text) {
  if (status) status.textContent = text;
}

let last = performance.now();
let lastAnnouncedPhase = '';
function frame(now) {
  const dtMs = now - last;
  last = now;
  match.update(dtMs, input);
  renderer.draw(match, now);
  if (match.phase !== lastAnnouncedPhase) {
    lastAnnouncedPhase = match.phase;
    announce(`Harbor Cup: ${match.phase}. Harbor City ${match.score.home}, Dockside Rovers ${match.score.away}, ${match.clockText()} left.`);
  }
  requestAnimationFrame(frame);
}

// First gesture unlocks audio (browsers require it).
window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
window.addEventListener('keydown', () => sound.unlock(), { once: true });

requestAnimationFrame(frame);

// Debug handle: drives the real game state (never fakes a render) so the
// maker can play-test and screenshot each screen.
window.__harbor = {
  match,
  input,
  sound,
  start: () => match.startMatch(),
  // Put the ball in front of the away goal and let the engine score it.
  shootAtAwayGoal() {
    match.startMatch();
    match.phase = 'play';
    match.phaseT = 0;
    const b = match.ball;
    b.owner = null;
    b.x = 1000; b.y = 360;
    b.kick(0, 800, 200);
  },
  shootAtHomeGoal() {
    match.startMatch();
    match.phase = 'play';
    match.phaseT = 0;
    const b = match.ball;
    b.owner = null;
    b.x = 300; b.y = 360;
    b.kick(Math.PI, 800, 200);
  },
  setScore(home, away) { match.score.home = home; match.score.away = away; },
  setClock(seconds) { match.clock = seconds; },
  setPhase(phase) { match.phase = phase; match.phaseT = 0; },
  state() {
    return {
      phase: match.phase,
      score: { ...match.score },
      clock: match.clock,
      ball: { x: match.ball.x, y: match.ball.y, owner: match.ball.owner ? match.ball.owner.team : null },
      controlled: match.controlled ? match.controlled.num : null,
    };
  },
};
