// input.js — keyboard stick, throttle keys and mouse steering.
// The flight model reads plain numbers from here; it never touches the DOM.

export class Controls {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0;       // -1..1 across the canvas
    this.mouseY = 0;       // -1..1 down the canvas
    this.mouseSeen = false;
    this.pressed = new Set();  // one-shot keys, cleared each frame by main
    this.clicked = false;

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
      this.mouseSeen = true;
    });
    canvas.addEventListener('mousedown', () => { this.clicked = true; });
  }

  // Roll command: A/D or arrow keys, blended with mouse position when used.
  rollCommand() {
    let v = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) v -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) v += 1;
    if (v === 0 && this.mouseSeen) v = clampUnit(this.mouseX * 1.35);
    return v;
  }

  // Pitch command: W / Up climbs, S / Down descends (arcade, not inverted).
  pitchCommand() {
    let v = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) v += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) v -= 1;
    if (v === 0 && this.mouseSeen) v = clampUnit(-this.mouseY * 1.25);
    return v;
  }

  // Throttle delta per second: Shift / + opens up, Ctrl / - closes down.
  throttleDelta() {
    let v = 0;
    if (this.keys.has('shift') || this.keys.has('+') || this.keys.has('=')) v += 0.55;
    if (this.keys.has('control') || this.keys.has('-') || this.keys.has('_')) v -= 0.55;
    if (this.keys.has(' ')) v += 1.4;  // spacebar: firewall it
    return v;
  }

  takePressed(key) {
    const hit = this.pressed.has(key);
    if (hit) this.pressed.delete(key);
    return hit;
  }

  takeClick() {
    const hit = this.clicked;
    this.clicked = false;
    return hit;
  }

  endFrame() {
    this.pressed.clear();
    this.clicked = false;
  }
}

function clampUnit(v) {
  return v < -1 ? -1 : v > 1 ? 1 : v;
}
