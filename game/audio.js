// audio.js — tiny WebAudio engine hum and event chimes, all synthesised.
// Nothing loads from the network; the context starts on the first user gesture.

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.osc = null;
    this.gain = null;
    this.windGain = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    // Propeller drone: two detuned saws through a low-pass, pitch follows RPM.
    this.osc = this.ctx.createOscillator();
    this.osc.type = 'sawtooth';
    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    this.gain = this.ctx.createGain();
    this.gain.gain.value = 0.0;
    this.osc.connect(filter); sub.connect(filter);
    filter.connect(this.gain); this.gain.connect(this.ctx.destination);
    this.osc.start(); sub.start();
    this.sub = sub;
    // Wind: filtered noise whose level follows airspeed.
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(bp); bp.connect(this.windGain); this.windGain.connect(this.ctx.destination);
    noise.start();
  }

  update(throttle, speedKnots, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 42 + throttle * 95;
    this.osc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.sub.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.gain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, t, 0.15);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.05, speedKnots / 3200) : 0, t, 0.2);
  }

  chime(good) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = good ? [880, 1318] : [330, 247];
    notes.forEach((freq, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.34);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.4);
    });
  }

  thud() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.45);
  }
}
