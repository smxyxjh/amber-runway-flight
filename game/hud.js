// hud.js — lit instruments, mission readouts and the title / debrief panels.
// Everything is drawn on the same canvas as the world, so a screenshot shows
// exactly what the pilot sees: altitude, speed and heading always on screen.

import { clamp } from './world.js';

const INK = '#f7ecd2';
const DIM = 'rgba(247,236,210,0.72)';
const AMBER = '#ffb84d';
const TEAL = '#39c2b8';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(18,20,34,0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,184,77,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = INK, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function knots(state) {
  return state.plane.speed * 1.944;
}

// One round brass-rimmed gauge with ticks, needle and a digital window.
function gauge(ctx, cx, cy, r, label, value, min, max, unit, redFrom = null) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#10131f';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#b98a45';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,220,170,0.25)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  for (let i = 0; i <= 10; i++) {
    const a = a0 + (a1 - a0) * (i / 10);
    const inner = i % 5 === 0 ? r - 17 : r - 12;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
    ctx.strokeStyle = redFrom !== null && min + (max - min) * (i / 10) >= redFrom ? '#ff6b5e' : DIM;
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.4;
    ctx.stroke();
  }
  if (redFrom !== null) {
    ctx.beginPath();
    ctx.arc(cx, cy, r - 10, a0 + (a1 - a0) * ((redFrom - min) / (max - min)), a1);
    ctx.strokeStyle = 'rgba(255,107,94,0.85)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  const frac = clamp((value - min) / (max - min), 0, 1);
  const na = a0 + (a1 - a0) * frac;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * 9, cy - Math.sin(na) * 9);
  ctx.lineTo(cx + Math.cos(na) * (r - 14), cy + Math.sin(na) * (r - 14));
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#e8dcc0';
  ctx.fill();

  text(ctx, label, cx, cy - r * 0.44, 12.5, DIM, 'center', 700);
  // Digital window under the hub.
  ctx.beginPath();
  ctx.roundRect(cx - 30, cy + r * 0.34, 60, 21, 5);
  ctx.fillStyle = 'rgba(57,194,184,0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(57,194,184,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, `${Math.round(value)}${unit}`, cx, cy + r * 0.34 + 11, 14.5, '#aef2ec', 'center', 800);
}

// Artificial horizon: sky/ground ball that rolls and pitches with the plane.
function horizonBall(ctx, cx, cy, r, state) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-state.plane.roll * 0.9);
  const pitchPx = state.plane.pitch * r * 0.85;
  ctx.fillStyle = '#3d6ea5';
  ctx.fillRect(-r, -r, r * 2, r + pitchPx);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.fillStyle = '#f7ecd2';
  ctx.fillRect(-r, pitchPx - 1.2, r * 2, 2.4);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#b98a45';
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.52, cy); ctx.lineTo(cx - r * 0.16, cy); ctx.lineTo(cx - r * 0.16, cy + 6);
  ctx.moveTo(cx + r * 0.52, cy); ctx.lineTo(cx + r * 0.16, cy); ctx.lineTo(cx + r * 0.16, cy + 6);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fillStyle = AMBER; ctx.fill();
}

// Compass ribbon across the top centre, heading in the middle window.
function compassRibbon(ctx, width, state) {
  const cx = width / 2;
  const hdg = ((state.plane.heading % 360) + 360) % 360;
  panel(ctx, cx - 190, 16, 380, 46, 10);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 182, 20, 364, 38, 8);
  ctx.clip();
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -75; d <= 75; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (d - (hdg - Math.round(hdg / 5) * 5)) * 2.35;
    const major = deg % 45 === 0;
    ctx.fillStyle = major ? AMBER : DIM;
    ctx.fillRect(x - 1, major ? 27 : 33, 2, major ? 13 : 8);
    if (major) text(ctx, names[deg], x, 50, 13, AMBER, 'center', 800);
    else if (deg % 30 === 0) text(ctx, String(deg / 10).padStart(2, '0'), x, 50, 10.5, DIM, 'center', 600);
  }
  ctx.restore();
  // Heading bug + digital readout.
  ctx.beginPath();
  ctx.moveTo(cx - 8, 16); ctx.lineTo(cx + 8, 16); ctx.lineTo(cx, 27);
  ctx.closePath();
  ctx.fillStyle = '#ff6b5e';
  ctx.fill();
  text(ctx, `HDG ${String(Math.round(hdg)).padStart(3, '0')}°`, cx, 74, 14, INK, 'center', 800);
}

function bar(ctx, x, y, w, h, frac, colour, label, valueText) {
  text(ctx, label, x, y - 9, 11.5, DIM, 'left', 700);
  text(ctx, valueText, x + w, y - 9, 12, INK, 'right', 800);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  if (frac > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

export function drawHud(ctx, width, height, state) {
  const p = state.plane;
  compassRibbon(ctx, width, state);

  // Mission card, top left.
  panel(ctx, 18, 16, 236, 104, 12);
  text(ctx, 'DAWN RING RUN', 34, 36, 13, AMBER, 'left', 800);
  text(ctx, `SCORE  ${state.score.toLocaleString('en-US')}`, 34, 62, 21, INK, 'left', 800);
  const next = state.rings.find((r) => r.state === 'waiting');
  text(ctx, `RINGS  ${state.ringsHit} / ${state.rings.length}`, 34, 88, 15, DIM, 'left', 700);
  if (state.combo > 1) text(ctx, `COMBO ×${state.combo}`, 150, 88, 15, TEAL, 'left', 800);
  if (next) {
    const dist = Math.max(0, Math.round(next.z - p.z));
    text(ctx, `NEXT RING ${next.id} · ${dist} m`, 34, 108, 12.5, DIM, 'left', 600);
  } else {
    text(ctx, 'ALL RINGS FLOWN — LAND!', 34, 108, 12.5, TEAL, 'left', 700);
  }

  // Fuel / hull / clock card, top right.
  panel(ctx, width - 254, 16, 236, 104, 12);
  const fuelColour = state.fuel < 22 ? '#ff6b5e' : state.fuel < 45 ? AMBER : TEAL;
  bar(ctx, width - 238, 48, 204, 11, state.fuel / 100, fuelColour, 'FUEL', `${Math.round(state.fuel)}%`);
  bar(ctx, width - 238, 80, 204, 11, state.hull / 100, state.hull < 40 ? '#ff6b5e' : '#7fd069', 'HULL', `${Math.round(state.hull)}%`);
  const mm = Math.floor(Math.max(0, state.timeLeft) / 60);
  const ss = Math.floor(Math.max(0, state.timeLeft) % 60);
  text(ctx, `TIME  ${mm}:${String(ss).padStart(2, '0')}`, width - 238, 106, 14, state.timeLeft < 30 ? '#ff6b5e' : DIM, 'left', 700);
  text(ctx, p.onGround ? 'ON GROUND' : p.gearNote ?? 'AIRBORNE', width - 34, 106, 12, DIM, 'right', 700);

  drawNextRingArrow(ctx, width, state);
  drawWarnings(ctx, width, state);
  drawInstrumentPanel(ctx, width, height, state);
  drawMessage(ctx, width, state);
}

// Guidance chevron toward the next ring, offset by its bearing from the nose.
function drawNextRingArrow(ctx, width, state) {
  const next = state.rings.find((r) => r.state === 'waiting');
  if (!next || state.mode !== 'flying') return;
  const dx = clamp((next.x - state.plane.x) / 130, -1, 1);
  const dy = clamp((state.plane.y - next.y) / 130, -1, 1);
  const x = width / 2 + dx * 150;
  const y = 128 + dy * 46;
  const angle = Math.atan2(dy, dx === 0 ? 0.001 : dx);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.abs(dx) < 0.12 && Math.abs(dy) < 0.12 ? -Math.PI / 2 : angle);
  ctx.beginPath();
  ctx.moveTo(17, 0); ctx.lineTo(-9, -10); ctx.lineTo(-3, 0); ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,210,77,0.92)';
  ctx.fill();
  ctx.restore();
  text(ctx, `RING ${next.id}`, x, y + 26, 11.5, 'rgba(255,236,190,0.9)', 'center', 800);
}

function drawWarnings(ctx, width, state) {
  const p = state.plane;
  const warnings = [];
  if (state.mode === 'flying' && !p.onGround && knots(state) < 52 && p.y > 12) warnings.push('STALL — NOSE DOWN');
  if (state.fuel < 18 && state.mode === 'flying') warnings.push('LOW FUEL');
  if (state.mode === 'flying' && !p.onGround && p.y < 34 && p.vy < -7) warnings.push('PULL UP');
  warnings.forEach((w, i) => {
    if (Math.sin(state.time * 7) > -0.25) {
      panel(ctx, width / 2 - 118, 168 + i * 38, 236, 32, 8);
      text(ctx, `⚠ ${w}`, width / 2, 184 + i * 38, 15, '#ff8a7a', 'center', 800);
    }
  });
}

// Bottom instrument coaming: airspeed, attitude, altimeter, vertical speed,
// plus a throttle quadrant on the right end of the panel.
function drawInstrumentPanel(ctx, width, height, state) {
  const p = state.plane;
  const panelW = 640;
  const x = (width - panelW) / 2;
  const y = height - 158;
  ctx.beginPath();
  ctx.roundRect(x, y, panelW, 146, 20);
  const g = ctx.createLinearGradient(0, y, 0, y + 146);
  g.addColorStop(0, 'rgba(34,30,44,0.92)');
  g.addColorStop(1, 'rgba(14,15,26,0.95)');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(185,138,69,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const cy = y + 76;
  gauge(ctx, x + 92, cy, 57, 'SPEED kt', knots(state), 0, 180, '', 150);
  horizonBall(ctx, x + 232, cy, 52, state);
  gauge(ctx, x + 372, cy, 57, 'ALT m', Math.max(0, p.y), 0, 600, '');
  gauge(ctx, x + 492, cy, 47, 'V/S m/s', clamp(p.vy, -20, 20), -20, 20, '');

  // Throttle quadrant.
  const tx = x + panelW - 52;
  text(ctx, 'THR', tx + 12, y + 24, 11.5, DIM, 'center', 700);
  ctx.beginPath();
  ctx.roundRect(tx, y + 36, 24, 88, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  const fillH = 88 * clamp(p.throttle, 0, 1);
  ctx.beginPath();
  ctx.roundRect(tx, y + 36 + 88 - fillH, 24, fillH, 8);
  ctx.fillStyle = p.throttle > 0.92 ? '#ff6b5e' : AMBER;
  ctx.fill();
  text(ctx, `${Math.round(p.throttle * 100)}%`, tx + 12, y + 136, 12.5, INK, 'center', 800);

  // Alt / speed / heading strip under the gauges for at-a-glance reading.
  text(
    ctx,
    `ALT ${Math.round(Math.max(0, p.y))} m    SPD ${Math.round(knots(state))} kt    HDG ${String(Math.round(((p.heading % 360) + 360) % 360)).padStart(3, '0')}°`,
    width / 2, y - 15, 15, 'rgba(247,236,210,0.92)', 'center', 800,
  );
}

// Centre-screen event callouts: "RING 4 +300", "BIRD STRIKE!", and friends.
function drawMessage(ctx, width, state) {
  if (!state.message || state.messageT <= 0) return;
  const alpha = clamp(state.messageT / 0.5, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '800 40px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(20,16,30,0.75)';
  ctx.strokeText(state.message, width / 2, 200);
  ctx.fillStyle = state.messageColour ?? '#ffd24d';
  ctx.fillText(state.message, width / 2, 200);
  if (state.messageSub) text(ctx, state.messageSub, width / 2, 236, 17, INK, 'center', 700);
  ctx.restore();
}

export function drawTitle(ctx, width, height, state) {
  ctx.fillStyle = 'rgba(16,14,30,0.34)';
  ctx.fillRect(0, 0, width, height);
  const cx = width / 2;
  text(ctx, '✈  AMBER VALLEY FLYING CLUB  ✈', cx, 92, 16, AMBER, 'center', 800);
  ctx.font = '900 86px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(24,16,36,0.8)';
  ctx.strokeText('AMBER RUNWAY', cx, 158);
  const g = ctx.createLinearGradient(0, 118, 0, 198);
  g.addColorStop(0, '#ffe9b0');
  g.addColorStop(0.55, '#ffb84d');
  g.addColorStop(1, '#e8732b');
  ctx.fillStyle = g;
  ctx.fillText('AMBER RUNWAY', cx, 158);
  text(ctx, '黎明跑道 · Dawn Ring Run — twelve golden rings, one sunrise, land before the fuel does', cx, 216, 18, INK, 'center', 600);

  panel(ctx, cx - 330, 516, 660, 176, 16);
  const lines = [
    ['MISSION', 'Take off, thread all 12 rings down the valley, dodge peaks and goose flocks,'],
    ['', 'then land on the far runway (27) for the big bonus.'],
    ['STICK', 'W A S D / arrows pitch & bank · mouse steers · Shift/Ctrl or +/− throttle · Space = full power'],
    ['LANDING', 'Slow below 85 kt, sink gently onto runway 27. Hard arrivals bend the aeroplane.'],
  ];
  lines.forEach(([head, body], i) => {
    if (head) text(ctx, head, cx - 306, 548 + i * 38, 13.5, AMBER, 'left', 800);
    text(ctx, body, cx - 218, 548 + i * 38, 15, INK, 'left', 600);
  });
  const pulse = 0.72 + Math.sin(state.time * 3.4) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, '▶  CLICK OR PRESS ENTER TO START ENGINE', cx, 728, 21, '#ffd24d', 'center', 800);
  ctx.restore();
  if (state.best > 0) text(ctx, `BEST SCORE  ${state.best.toLocaleString('en-US')}`, cx, 758, 14, DIM, 'center', 700);
}

export function drawDebrief(ctx, width, height, state) {
  const r = state.result;
  if (!r) return;
  ctx.fillStyle = 'rgba(14,13,28,0.52)';
  ctx.fillRect(0, 0, width, height);
  const cx = width / 2;
  panel(ctx, cx - 310, 128, 620, 508, 20);
  text(ctx, r.title, cx, 190, 42, r.colour, 'center', 900);
  text(ctx, r.subtitle, cx, 234, 17, DIM, 'center', 600);
  // Grade medallion.
  ctx.beginPath();
  ctx.arc(cx, 326, 52, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,184,77,0.16)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = AMBER;
  ctx.stroke();
  text(ctx, r.grade, cx, 328, 58, '#ffd24d', 'center', 900);
  text(ctx, 'PILOT GRADE', cx, 398, 12, DIM, 'center', 700);
  r.lines.forEach((line, i) => {
    text(ctx, line[0], cx - 250, 440 + i * 32, 16, DIM, 'left', 600);
    text(ctx, line[1], cx + 250, 440 + i * 32, 16, INK, 'right', 800);
  });
  const pulse = 0.72 + Math.sin(state.time * 3.4) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, '▶  CLICK OR PRESS ENTER TO FLY AGAIN', cx, 606, 19, '#ffd24d', 'center', 800);
  ctx.restore();
}
