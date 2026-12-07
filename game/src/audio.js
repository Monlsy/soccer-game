// Harbor Cup — all sound is synthesised with WebAudio: no audio files, no network.
// One clear job: whistle, kick thump, post clang, crowd cheer and the goal horn.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  // Must be called from a user gesture at least once; safe to call any time.
  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.ctx.suspend().catch(() => {});
    if (!this.muted && this.ctx) this.ctx.resume().catch(() => {});
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, lowpass) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  kick(power = 1) {
    this._tone(140, 0.09, 'sine', 0.35 * power, 55);
    this._noise(0.05, 0.12 * power, 900);
  }

  pass() { this._tone(220, 0.07, 'triangle', 0.18, 160); }

  post() { this._tone(1180, 0.28, 'square', 0.10, 900); }

  bounce() { this._tone(90, 0.05, 'sine', 0.10, 60); }

  whistle(times = 1) {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < times; i++) {
      setTimeout(() => this._tone(2350, 0.28, 'square', 0.07, 2100), i * 340);
    }
  }

  // A swell of crowd noise that fades over ~2.5 s.
  cheer() {
    this._noise(2.4, 0.5, 1400);
    this._tone(523, 0.5, 'sine', 0.05, 784);
  }

  goalHorn() {
    this._tone(196, 0.7, 'sawtooth', 0.12, 196);
    this._tone(294, 0.7, 'sawtooth', 0.10, 294);
    this.cheer();
  }
}
