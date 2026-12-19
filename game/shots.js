// shots.js — deterministic screenshot presets (?shot=title|flight|rings|landing).
// Each preset pins the clock, the aircraft pose and the HUD numbers, so the
// maker's screenshots are real renders of the game at known moments.

export const SHOT_NAMES = ['title', 'flight', 'rings', 'landing'];

export function shotFromUrl() {
  const name = new URLSearchParams(window.location.search).get('shot');
  return SHOT_NAMES.includes(name) ? name : null;
}

function markRings(state, hitCount, missedId = null) {
  state.rings.forEach((ring, i) => {
    ring.state = i < hitCount ? 'hit' : ring.id === missedId ? 'missed' : 'waiting';
  });
  state.ringsHit = hitCount;
}

export function applyShot(state, name) {
  const p = state.plane;
  state.shot = name;
  state.shake = 0;
  state.messageT = 2;

  if (name === 'title') {
    state.mode = 'title';
    state.time = 1.35;
    Object.assign(p, {
      x: 0, y: 2, z: -478, speed: 0, heading: 90,
      pitch: 0, roll: 0, throttle: 0, vy: 0, onGround: true,
    });
    markRings(state, 0);
    state.score = 0; state.combo = 0; state.fuel = 100; state.hull = 100;
    state.timeLeft = 210; state.message = ''; state.messageSub = '';
  }

  if (name === 'flight') {
    // Cover shot: banked climb over the river, ring 4 dead ahead, gauges lit.
    const ring = state.rings[3];
    state.mode = 'flying';
    state.time = 42.6;
    Object.assign(p, {
      x: ring.x - 48, y: ring.y + 14, z: ring.z - 365, speed: 61,
      heading: 104, pitch: 0.13, roll: 0.4, throttle: 0.78, vy: 6.4, onGround: false,
    });
    markRings(state, 3);
    state.score = 2450; state.combo = 3; state.fuel = 74; state.hull = 100;
    state.timeLeft = 168;
    state.message = 'RING 3  +450';
    state.messageSub = 'Combo ×3 — ring 4 ahead, keep the bank on';
    state.messageColour = '#ffd24d';
  }

  if (name === 'rings') {
    // Threading the needle: opposite bank, ring 6 filling the windscreen.
    const ring = state.rings[5];
    state.mode = 'flying';
    state.time = 77.2;
    Object.assign(p, {
      x: ring.x + 64, y: ring.y + 8, z: ring.z - 250, speed: 57,
      heading: 74, pitch: -0.05, roll: -0.46, throttle: 0.66, vy: -2.8, onGround: false,
    });
    markRings(state, 5);
    state.score = 4900; state.combo = 5; state.fuel = 55; state.hull = 86;
    state.timeLeft = 121;
    state.message = 'RING 5  +550';
    state.messageSub = 'Five straight — geese crossing left, peaks right';
    state.messageColour = '#ffd24d';
  }

  if (name === 'landing') {
    // Short final for runway 27: gear down, threshold lights, PAPI country.
    state.mode = 'flying';
    state.time = 151.8;
    Object.assign(p, {
      x: 7, y: 30, z: 10260, speed: 37,
      heading: 92, pitch: -0.055, roll: 0.07, throttle: 0.3, vy: -3.1, onGround: false,
    });
    markRings(state, 10, 11);
    state.rings[11].state = 'hit';
    state.ringsHit = 11;
    state.score = 8450; state.combo = 2; state.fuel = 29; state.hull = 86;
    state.timeLeft = 58;
    state.message = 'RUNWAY 27 IN SIGHT';
    state.messageSub = 'Gear down · 72 kt · sink gentle for the landing bonus';
    state.messageColour = '#aef2ec';
  }
  return state;
}
