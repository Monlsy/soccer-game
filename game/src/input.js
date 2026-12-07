// Harbor Cup — keyboard and mouse input.
// One clear job: turn raw DOM events into a single per-frame intent object
// (move direction, sprint, shoot, pass, aim point) plus button clicks.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, inside: false };
    this.clickQueue = []; // {x, y} canvas coords, consumed by the game
    this.keyQueue = []; // pressed codes, consumed by the game
    this.anyKey = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.keyQueue.push(e.code);
        this.anyKey = true;
      }
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clickQueue.push({
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      });
      this.anyKey = true;
    });
  }

  down(code) { return this.keys.has(code); }

  // Move vector from WASD or arrow keys, normalised.
  moveVector() {
    let x = 0, y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    }
    return { x: 0, y: 0 };
  }

  get sprint() {
    return this.down('ShiftLeft') || this.down('ShiftRight');
  }

  takeClicks() {
    const out = this.clickQueue;
    this.clickQueue = [];
    return out;
  }

  takeKeys() {
    const out = this.keyQueue;
    this.keyQueue = [];
    return out;
  }

  consumeAnyKey() {
    const v = this.anyKey;
    this.anyKey = false;
    return v;
  }
}
