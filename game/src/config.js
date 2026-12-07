// Harbor Cup — shared constants: pitch geometry, teams, rules, tuning.
// One clear job: every number the rest of the game agrees on lives here.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Playable pitch rectangle on the canvas (stands fill the margin around it).
export const PITCH = { x: 150, y: 96, w: 980, h: 528 };
export const GOAL_HALF = 52; // half the goal-mouth height
export const GOAL_DEPTH = 26; // how far the net sticks out past the line
export const POST_R = 5;

export const MATCH_SECONDS = 120; // 2:00 on the clock
export const GOAL_CELEBRATION_MS = 2600;
export const KICKOFF_PAUSE_MS = 900;

export const BALL_R = 9;
export const PLAYER_R = 15;
export const BALL_FRICTION = 0.986; // per 60fps frame
export const BALL_STOP = 12; // px/s below which the ball is dead
export const PLAYER_SPEED = 235; // px/s, jogging
export const SPRINT_MULT = 1.38;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 34; // per second of sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const SHOOT_POWER = 780;
export const PASS_POWER = 470;
export const DRIBBLE_PUSH = 300; // ball speed while carried
export const TACKLE_R = 26; // steal distance
export const CONTROL_R = 30; // pick-up distance

// Teams: original names, kits and home colours. Harbor City (you) attacks right.
export const HOME = {
  key: 'home',
  name: 'Harbor City',
  short: 'HAR',
  kit: '#1e88e5',
  kitDark: '#0d47a1',
  trim: '#ffffff',
  attackDir: 1, // +x
};
export const AWAY = {
  key: 'away',
  name: 'Dockside Rovers',
  short: 'DOC',
  kit: '#e53935',
  kitDark: '#7f0000',
  trim: '#ffe082',
  attackDir: -1,
};

// 5-a-side formations: [x, y] as fractions of the pitch from the team's own goal.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, num: 1 },
  { role: 'DF', x: 0.28, y: 0.24, num: 2 },
  { role: 'DF', x: 0.28, y: 0.76, num: 3 },
  { role: 'FW', x: 0.58, y: 0.30, num: 9 },
  { role: 'FW', x: 0.58, y: 0.70, num: 10 },
];

// Match flow states.
export const PHASE = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
