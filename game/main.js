// main.js — Amber Runway sortie loop and flight model.
// Take off from runway 09 at dawn, thread twelve golden rings down the
// valley, mind the peaks, geese and fuel gauge, then land on runway 27.

import { COURSE, buildFlocks, buildPeaks, buildRings, clamp, flockX } from './world.js';
import { drawScene } from './render.js';
import { drawDebrief, drawHud, drawTitle, knots } from './hud.js';
import { Controls } from './input.js';
import { EngineAudio } from './audio.js';
import { applyShot, shotFromUrl } from './shots.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
document.getElementById('fallback')?.remove();
const controls = new Controls(canvas);
const audio = new EngineAudio();

function freshPlane() {
  return {
    x: 0, y: 2, z: -300, speed: 0, heading: 90,
    pitch: 0, roll: 0, throttle: 0, vy: 0, onGround: true, gearNote: 'AIRBORNE',
  };
}

function createState() {
  return {
    mode: 'title', // title | flying | debrief
    time: 0,
    plane: freshPlane(),
    rings: buildRings(),
    peaks: buildPeaks(),
    flocks: buildFlocks(),
    score: 0,
    ringsHit: 0,
    combo: 0,
    fuel: 100,
    hull: 100,
    timeLeft: COURSE.missionSeconds,
    message: '',
    messageSub: '',
    messageColour: '#ffd24d',
    messageT: 0,
    shake: 0,
    paused: false,
    result: null,
    best: 0,
    shot: null,
    landed: false,
    touchdown: null,
  };
}

const state = createState();
const shot = shotFromUrl();
if (shot) applyShot(state, shot);

function resetSortie() {
  const best = state.best;
  Object.assign(state, createState());
  state.best = best;
  state.mode = 'flying';
  state.plane.throttle = 0.38;
  say('RUNWAY 09 — CLEARED FOR TAKEOFF', 'Shift / Space for power · W to rotate at 55 kt', '#aef2ec');
}

function say(message, sub = '', colour = '#ffd24d') {
  state.message = message;
  state.messageSub = sub;
  state.messageColour = colour;
  state.messageT = 2.6;
}

function gradeFor(score, landed) {
  if (landed && score >= 9500) return 'S';
  if (score >= 8000) return 'A';
  if (score >= 6000) return 'B';
  if (score >= 3800) return 'C';
  if (score >= 1800) return 'D';
  return 'E';
}

function finishSortie(title, subtitle, colour, landed, landingBonus = 0) {
  if (state.mode === 'debrief') return;
  state.mode = 'debrief';
  state.landed = landed;
  if (landingBonus > 0) state.score += landingBonus;
  state.best = Math.max(state.best, state.score);
  state.result = {
    title,
    subtitle,
    colour,
    grade: gradeFor(state.score, landed),
    lines: [
      ['Golden rings', `${state.ringsHit} / ${state.rings.length}`],
      ['Landing bonus', landingBonus > 0 ? `+${landingBonus.toLocaleString('en-US')}` : '—'],
      ['Fuel remaining', `${Math.max(0, Math.round(state.fuel))}%`],
      ['Hull remaining', `${Math.max(0, Math.round(state.hull))}%`],
      ['Final score', state.score.toLocaleString('en-US')],
    ],
  };
  audio.update(0, 0, false);
}

function crash(reason) {
  state.hull = 0;
  state.shake = 1;
  audio.thud();
  finishSortie('CRASHED', reason, '#ff8a7a', false);
}

// ---- flight model -------------------------------------------------------

function updateFlying(dt) {
  const p = state.plane;
  const prevZ = p.z;
  state.timeLeft -= dt;

  // Throttle and fuel: full power is fast and thirsty.
  p.throttle = clamp(p.throttle + controls.throttleDelta() * dt, 0, 1);
  if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - dt * (0.16 + p.throttle * 0.5));
  const power = state.fuel > 0 ? p.throttle : 0;
  if (state.fuel === 0 && p.throttle > 0) {
    p.throttle = 0;
    say('ENGINE STARVED', 'Glide her in — runway 27 or bust', '#ff8a7a');
  }

  // Stick: roll and pitch chase the command, slower when the air is thin/slow.
  const authority = clamp(p.speed / 34, 0.35, 1);
  const rollTarget = controls.rollCommand() * 0.95;
  const pitchTarget = controls.pitchCommand() * 0.46;
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * 3.4 * authority);
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 2.7 * authority);

  // Airspeed: engine pulls toward a throttle speed, pitch trades speed/height.
  const cruise = 7 + power * 66;
  p.speed += (cruise - p.speed) * dt * (p.onGround ? 0.32 : 0.42);
  p.speed -= p.pitch * 10.5 * dt;
  p.speed = clamp(p.speed, 0, 84);
  if (p.onGround) p.speed = Math.max(0, p.speed - dt * (p.z > COURSE.farRunway.z0 ? 7 : 1.2));

  // Vertical: lift needs airspeed; slow flight sinks no matter the pitch.
  const lift = clamp((p.speed - 17) / 22, 0, 1);
  if (p.onGround) {
    p.vy = 0;
    p.y = 2;
    if (p.speed > 28 && controls.pitchCommand() > 0.25) {
      p.onGround = false;
      p.y = 3.6; // clear of the ground-contact check on the liftoff frame
      p.vy = 3.2;
      say('AIRBORNE', 'Ring 1 ahead — bank gently, watch the peaks', '#aef2ec');
      audio.chime(true);
    }
  } else {
    p.vy = Math.sin(p.pitch) * p.speed * 0.66 * lift - (1 - lift) * 9;
    p.y += p.vy * dt;
  }

  // Forward and lateral motion; heading is course 090 plus bank swing.
  p.z += p.speed * Math.cos(p.roll * 0.32) * dt;
  p.x += Math.sin(p.roll) * p.speed * 0.52 * dt;
  p.x = clamp(p.x, -560, 560);
  p.heading = 90 + p.roll * 44;
  if (p.y > COURSE.ceiling) { p.y = COURSE.ceiling; p.pitch = Math.min(p.pitch, 0); }
  p.gearNote = p.y < 55 ? 'GEAR DOWN' : 'AIRBORNE';

  checkRings(prevZ);
  checkHazards(prevZ);
  checkGroundContact();

  if (state.mode !== 'flying') return;
  if (state.timeLeft <= 0) {
    finishSortie('OUT OF TIME', 'The sun is up and the club wants its aeroplane back.', '#ffb84d', false);
  } else if (p.z > COURSE.length + 500) {
    finishSortie('OVERSHOT THE VALLEY', 'Runway 27 slid past below — no landing bonus this time.', '#ffb84d', false);
  }
  audio.update(p.throttle, knots(state), true);
}

function checkRings(prevZ) {
  const p = state.plane;
  for (const ring of state.rings) {
    if (ring.state !== 'waiting' || prevZ >= ring.z || p.z < ring.z) continue;
    const off = Math.hypot(p.x - ring.x, p.y - ring.y);
    if (off <= ring.radius + 7) {
      ring.state = 'hit';
      state.ringsHit += 1;
      state.combo += 1;
      const centreBonus = Math.round(clamp(1 - off / (ring.radius + 7), 0, 1) * 150);
      const points = 250 + state.combo * 50 + centreBonus;
      state.score += points;
      say(`RING ${ring.id}  +${points}`, off < 8 ? 'Dead centre — beautiful flying' : `Combo ×${state.combo}`);
      audio.chime(true);
    } else {
      ring.state = 'missed';
      state.combo = 0;
      say(`RING ${ring.id} MISSED`, 'Combo lost — the next hoop is already coming', '#ff8a7a');
      audio.chime(false);
    }
  }
}

function checkHazards(prevZ) {
  const p = state.plane;
  if (p.onGround) return;
  for (const peak of state.peaks) {
    const dz = Math.abs(p.z - peak.z);
    const dx = Math.abs(p.x - peak.x);
    if (dz < peak.radius * 0.5 && dx < peak.radius * 0.52 && p.y < peak.height * 0.86) {
      crash('Granite always wins. The valley keeps the wreck as a warning.');
      return;
    }
  }
  for (const flock of state.flocks) {
    if (flock.struck || prevZ >= flock.z || p.z < flock.z) continue;
    if (Math.abs(p.x - flockX(flock, state.time)) < 30 && Math.abs(p.y - flock.y) < 22) {
      flock.struck = true;
      state.hull -= 34;
      state.shake = 0.85;
      p.speed *= 0.84;
      audio.thud();
      if (state.hull <= 0) {
        crash('A goose through the windscreen ended the sortie.');
        return;
      }
      say('BIRD STRIKE!', `Hull ${Math.round(state.hull)}% — one more flock could finish her`, '#ff8a7a');
    }
  }
}

function onRunway(runway) {
  const p = state.plane;
  return Math.abs(p.x) <= runway.halfWidth + 3 && p.z >= runway.z0 && p.z <= runway.z1;
}

function checkGroundContact() {
  const p = state.plane;
  if (p.onGround || p.y > 2 || p.vy >= 0) return;
  p.y = 2;
  const gentle = p.vy > -8.5;
  const slowEnough = knots(state) < 92;
  if ((onRunway(COURSE.homeRunway) || onRunway(COURSE.farRunway)) && gentle && slowEnough) {
    p.onGround = true;
    p.pitch = 0;
    p.roll *= 0.3;
    if (onRunway(COURSE.farRunway)) {
      state.touchdown = {
        sink: Math.abs(p.vy),
        centre: Math.abs(p.x),
        speed: knots(state),
      };
      say('TOUCHDOWN ON 27', 'Braking… let her roll to a stop', '#aef2ec');
      audio.chime(true);
    } else {
      say('TOUCH AND GO', 'That was the home strip — the rings are still out there');
    }
    return;
  }
  if (onRunway(COURSE.farRunway) && !gentle) {
    crash('Arrived like a dropped piano. The undercarriage filed a complaint.');
  } else if (onRunway(COURSE.farRunway) && !slowEnough) {
    crash('Too fast over the threshold — she ran out of runway and ideas.');
  } else if (p.z > COURSE.farRunway.z0 - 700 && Math.abs(p.x) < 90) {
    crash('Short of the runway, into the approach lights and the mud.');
  } else {
    crash('The valley floor is not a runway, however flat it looks at dawn.');
  }
}

// Rolling to a stop on the far runway completes the sortie with its bonus.
function checkLandingComplete() {
  const p = state.plane;
  if (!p.onGround || !onRunway(COURSE.farRunway) || !state.touchdown) return;
  if (p.speed > 9) return;
  const t = state.touchdown;
  const bonus = Math.round(
    1200
    + clamp(1 - t.sink / 8.5, 0, 1) * 700
    + clamp(1 - t.centre / 17, 0, 1) * 450
    + clamp(1 - Math.abs(t.speed - 68) / 30, 0, 1) * 350
    + state.fuel * 6
    + state.hull * 4,
  );
  finishSortie(
    'LANDED AT DAWN',
    state.ringsHit === state.rings.length
      ? 'Every ring, then a landing the club will talk about all week.'
      : 'Home safe with the sunrise — the rings will wait for tomorrow.',
    '#7fd069',
    true,
    bonus,
  );
  audio.chime(true);
}

// ---- frame --------------------------------------------------------------

function update(dt) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.6);

  const startPressed = controls.takePressed('enter') || controls.takeClick();
  if (state.mode === 'title' && startPressed) {
    audio.start();
    resetSortie();
  } else if (state.mode === 'debrief' && startPressed) {
    audio.start();
    resetSortie();
  } else if (state.mode === 'flying') {
    if (controls.takePressed('p') || controls.takePressed('escape')) state.paused = !state.paused;
    if (!state.paused) {
      updateFlying(dt);
      checkLandingComplete();
    }
  }
  controls.endFrame();
}

function draw() {
  const { width, height } = canvas;
  ctx.save();
  if (state.shake > 0) {
    const s = state.shake * 9;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawScene(ctx, width, height, state);
  ctx.restore();
  if (state.mode === 'title') drawTitle(ctx, width, height, state);
  else drawHud(ctx, width, height, state);
  if (state.mode === 'debrief') drawDebrief(ctx, width, height, state);
  if (state.paused && state.mode === 'flying') {
    ctx.fillStyle = 'rgba(14,13,28,0.45)';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '800 44px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f7ecd2';
    ctx.fillText('PAUSED — P TO RESUME', width / 2, height / 2);
  }
}

if (shot) {
  // Screenshot preset: one frozen, deterministic frame.
  draw();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.033);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
