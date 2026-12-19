// render.js — pseudo-3D chase view over Amber Valley at dawn.
// A pinhole projection turns world metres into screen pixels; the world is
// drawn far-to-near (sky, fields, river, runways, peaks, rings, birds) and
// the aircraft last, banked against a horizon that tilts the other way.

import { COURSE, fieldColour, flockX, riverCentre, clamp } from './world.js';

const FOCAL = 780; // pixels; larger = narrower, calmer view

export function makeCamera(state, width, height) {
  const p = state.plane;
  return {
    x: p.x * 0.84,
    y: p.y + 8,
    z: p.z - 30,
    horizon: height * 0.405 + p.pitch * 150,
    cx: width / 2,
    width,
    height,
  };
}

// Project a world point; returns null when it is behind the camera.
export function project(cam, wx, wy, wz) {
  const dz = wz - cam.z;
  if (dz < 4) return null;
  const scale = FOCAL / dz;
  return {
    x: cam.cx + (wx - cam.x) * scale,
    y: cam.horizon + (cam.y - wy) * scale,
    scale,
    dz,
  };
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function mix(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

// Dawn haze: distant things melt toward peach.
function haze(hex, dz) {
  return mix(hex, '#f2c99b', clamp((dz - 500) / 3400, 0, 0.78));
}

function drawSky(ctx, cam, state) {
  const { width: W, height: H } = cam;
  const grad = ctx.createLinearGradient(0, 0, 0, cam.horizon + 130);
  grad.addColorStop(0, '#2e4a7d');
  grad.addColorStop(0.42, '#7d7fb0');
  grad.addColorStop(0.72, '#e8907c');
  grad.addColorStop(1, '#f7c873');
  ctx.fillStyle = grad;
  ctx.fillRect(-W * 0.3, -H * 0.3, W * 1.6, cam.horizon + 130 + H * 0.3);

  // Low sun, slightly left of the course line, with a soft halo.
  const sunX = W * 0.63 - state.plane.x * 0.22;
  const sunY = cam.horizon - 74;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,236,180,0.95)');
  halo.addColorStop(0.25, 'rgba(255,196,110,0.55)');
  halo.addColorStop(1, 'rgba(255,180,100,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3c4';
  ctx.fill();

  drawClouds(ctx, cam, state);
  drawFarRidge(ctx, cam, state);
}

function drawClouds(ctx, cam, state) {
  const { width: W } = cam;
  ctx.save();
  for (let i = 0; i < 15; i++) {
    const seed = i * 137.5;
    const drift = (state.time * 3 + seed * 7) % (W + 420);
    const x = ((seed * 53 - state.plane.x * (0.12 + (i % 4) * 0.05) + drift * 0.14) % (W + 420)) - 210;
    const y = 34 + ((i * 61) % 190) + state.plane.pitch * 60;
    const s = 0.42 + (i % 5) * 0.16;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,214,190,0.55)' : 'rgba(244,238,255,0.5)';
    for (const [dx, dy, rx, ry] of [[0, 0, 62, 20], [-42, 7, 40, 15], [44, 6, 46, 16], [2, -15, 40, 18], [-18, -9, 34, 14]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * s, y + dy * s, rx * s, ry * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Two silhouette ridges on the horizon so the valley feels enclosed.
function drawFarRidge(ctx, cam, state) {
  const { width: W } = cam;
  const layers = [
    { base: cam.horizon + 6, amp: 74, colour: 'rgba(96,84,128,0.75)', off: state.plane.x * 0.05 },
    { base: cam.horizon + 16, amp: 48, colour: 'rgba(74,84,102,0.85)', off: state.plane.x * 0.1 + 300 },
  ];
  for (const layer of layers) {
    ctx.beginPath();
    ctx.moveTo(-W * 0.3, layer.base + 90);
    for (let x = -W * 0.3; x <= W * 1.3; x += 46) {
      const n = Math.sin((x + layer.off) * 0.006) * 0.6 + Math.sin((x + layer.off) * 0.017 + 2) * 0.4;
      ctx.lineTo(x, layer.base - Math.abs(n) * layer.amp);
    }
    ctx.lineTo(W * 1.3, layer.base + 90);
    ctx.closePath();
    ctx.fillStyle = layer.colour;
    ctx.fill();
  }
}

// Ground strips at growing depth intervals: near detail, far economy.
const STRIP_EDGES = [-60, -10, 45, 110, 190, 290, 420, 590, 810, 1100, 1480, 1980, 2650, 3550];

function drawGround(ctx, cam, state) {
  const p = state.plane;
  // Base wash below the horizon so rotated corners never show void.
  ctx.fillStyle = '#7d9a52';
  ctx.fillRect(-cam.width * 0.4, cam.horizon, cam.width * 1.8, cam.height);
  for (let s = STRIP_EDGES.length - 2; s >= 0; s--) {
    const zNear = Math.max(p.z + STRIP_EDGES[s], cam.z + 7);
    const zFar = p.z + STRIP_EDGES[s + 1];
    if (zFar <= zNear) continue;
    const segIndex = Math.floor(((zNear + zFar) / 2) / 190);
    for (let band = -13; band < 13; band++) {
      const x0 = band * 95;
      const x1 = x0 + 95;
      const corners = [
        project(cam, x0, 0, zFar), project(cam, x1, 0, zFar),
        project(cam, x1, 0, zNear), project(cam, x0, 0, zNear),
      ];
      if (corners.some((c) => !c)) continue;
      let colour = fieldColour(band + 40, segIndex);
      if (Math.abs(band) >= 6) colour = band % 2 === 0 ? '#4e7d45' : '#59854b'; // forested valley walls
      poly(ctx, corners, haze(colour, STRIP_EDGES[s + 1]));
    }
  }
  drawRiver(ctx, cam, state);
  drawTrees(ctx, cam, state);
}

function drawRiver(ctx, cam, state) {
  const p = state.plane;
  for (let s = STRIP_EDGES.length - 2; s >= 0; s--) {
    const zNear = Math.max(p.z + STRIP_EDGES[s], cam.z + 7);
    const zFar = p.z + STRIP_EDGES[s + 1];
    if (zFar <= zNear) continue;
    const half = 22;
    const corners = [
      project(cam, riverCentre(zFar) - half, 0.4, zFar),
      project(cam, riverCentre(zFar) + half, 0.4, zFar),
      project(cam, riverCentre(zNear) + half, 0.4, zNear),
      project(cam, riverCentre(zNear) - half, 0.4, zNear),
    ];
    if (corners.some((c) => !c)) continue;
    poly(ctx, corners, haze(s % 2 ? '#4a8ab5' : '#3f7fae', STRIP_EDGES[s + 1]));
    // Sun-glitter centre line.
    const a = project(cam, riverCentre(zFar), 0.6, zFar);
    const b = project(cam, riverCentre(zNear), 0.6, zNear);
    if (a && b) {
      ctx.strokeStyle = 'rgba(255,220,160,0.35)';
      ctx.lineWidth = Math.max(1, a.scale * 2.4);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

// Deterministic pine trees scattered on the field grid, skipping river/runway.
function drawTrees(ctx, cam, state) {
  const p = state.plane;
  const baseSeg = Math.floor(p.z / 120);
  const trees = [];
  for (let seg = baseSeg + 14; seg >= baseSeg - 1; seg--) {
    for (let band = -7; band <= 7; band++) {
      let h = (band * 2654435761 + seg * 40503) >>> 0;
      h ^= h >> 15;
      if (h % 100 > 46) continue;
      const x = band * 95 + ((h >> 4) % 70) - 35;
      const z = seg * 120 + ((h >> 9) % 90);
      if (Math.abs(x - riverCentre(z)) < 42) continue;
      if (Math.abs(x) < 46 && z < COURSE.homeRunway.z1 + 80) continue;
      if (Math.abs(x) < 46 && z > COURSE.farRunway.z0 - 80) continue;
      const pt = project(cam, x, 0, z);
      if (pt && pt.dz < 1900) trees.push({ pt, size: 9 + (h % 7) });
    }
  }
  trees.sort((a, b) => b.pt.dz - a.pt.dz);
  for (const { pt, size } of trees) {
    const hPx = Math.min(size * pt.scale, 48);
    if (hPx < 3) continue;
    ctx.fillStyle = haze('#2f5d33', pt.dz);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y - hPx);
    ctx.lineTo(pt.x - hPx * 0.34, pt.y);
    ctx.lineTo(pt.x + hPx * 0.34, pt.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(60,40,24,0.8)';
    ctx.fillRect(pt.x - Math.max(0.6, pt.scale * 0.5), pt.y - hPx * 0.16, Math.max(1.2, pt.scale), hPx * 0.16);
  }
}

function drawRunway(ctx, cam, runway, label) {
  // Clip the near end at the camera so a runway under the plane still draws.
  const z0 = Math.max(runway.z0, cam.z + 7);
  const z1 = runway.z1;
  if (z1 <= z0) return;
  const hw = runway.halfWidth;
  const corners = [
    project(cam, -hw, 0.5, z1), project(cam, hw, 0.5, z1),
    project(cam, hw, 0.5, z0), project(cam, -hw, 0.5, z0),
  ];
  if (corners.some((c) => !c)) return;
  poly(ctx, corners, '#363b47');
  // Edge lines and amber edge lights.
  for (const side of [-1, 1]) {
    const a = project(cam, side * hw, 0.7, z0);
    const b = project(cam, side * hw, 0.7, z1);
    ctx.strokeStyle = 'rgba(245,245,240,0.9)';
    ctx.lineWidth = Math.max(1, (a?.scale ?? 1) * 0.7);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    for (let z = Math.max(z0 + 30, cam.z + 70); z < z1; z += 90) {
      const pt = project(cam, side * (hw + 4), 1.2, z);
      if (!pt) continue;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, clamp(pt.scale * 1.1, 1.2, 5), 0, Math.PI * 2);
      ctx.fillStyle = '#ffb84d';
      ctx.fill();
    }
  }
  // Centreline dashes (never the ones already under/behind the camera).
  ctx.fillStyle = 'rgba(250,250,246,0.92)';
  for (let z = Math.max(z0, cam.z + 130); z < z1 - 40; z += 92) {
    const dash = [
      project(cam, -0.8, 0.7, z + 34), project(cam, 0.8, 0.7, z + 34),
      project(cam, 0.8, 0.7, z), project(cam, -0.8, 0.7, z),
    ];
    if (dash.some((c) => !c)) continue;
    poly(ctx, dash, 'rgba(250,250,246,0.92)');
  }
  // Threshold piano keys, only while the real threshold is still ahead.
  for (let i = -3; runway.z0 > cam.z + 20 && i <= 3; i++) {
    if (i === 0) continue;
    const key = [
      project(cam, i * 4.4 - 1.5, 0.7, z0 + 62), project(cam, i * 4.4 + 1.5, 0.7, z0 + 62),
      project(cam, i * 4.4 + 1.5, 0.7, z0 + 14), project(cam, i * 4.4 - 1.5, 0.7, z0 + 14),
    ];
    if (key.some((c) => !c)) continue;
    poly(ctx, key, 'rgba(250,250,246,0.95)');
  }
  // Runway designator, laid flat-ish at the threshold.
  const anchor = runway.z0 > cam.z + 20 ? project(cam, 0, 0.8, runway.z0 + 128) : null;
  if (anchor && anchor.scale > 0.35) {
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.scale(1, 0.42);
    ctx.font = `700 ${Math.round(anchor.scale * 26)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(250,250,246,0.9)';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
}

function drawPeaks(ctx, cam, state) {
  const sorted = [...state.peaks].sort((a, b) => b.z - a.z);
  for (const peak of sorted) {
    const dz = peak.z - cam.z;
    if (dz < 90 || dz > 4200) continue;
    const apex = project(cam, peak.x, peak.height, peak.z);
    const left = project(cam, peak.x - peak.radius, 0, peak.z);
    const right = project(cam, peak.x + peak.radius, 0, peak.z);
    const foot = project(cam, peak.x + peak.radius * 0.18, 0, peak.z);
    if (!apex || !left || !right || !foot) continue;
    poly(ctx, [apex, foot, left], haze('#5d6a7d', dz));
    poly(ctx, [apex, right, foot], haze(peak.shade > 0.5 ? '#7d8aa0' : '#6d7c92', dz));
    // A mid facet and a forested skirt keep peaks from reading as pyramids.
    const midL = { x: apex.x + (left.x - apex.x) * 0.55, y: apex.y + (left.y - apex.y) * 0.55 };
    const midR = { x: apex.x + (right.x - apex.x) * 0.55, y: apex.y + (right.y - apex.y) * 0.55 };
    const midF = { x: apex.x + (foot.x - apex.x) * 0.62, y: apex.y + (foot.y - apex.y) * 0.62 };
    poly(ctx, [midL, midF, foot, left], haze('#4e6b4a', dz));
    poly(ctx, [midF, midR, right, foot], haze('#5d7d52', dz));
    ctx.strokeStyle = 'rgba(40,48,64,0.35)';
    ctx.lineWidth = Math.max(1, apex.scale * 0.8);
    ctx.beginPath();
    ctx.moveTo(apex.x, apex.y);
    ctx.lineTo(midF.x, midF.y);
    ctx.stroke();
    // Snow cap.
    const capL = { x: apex.x + (left.x - apex.x) * 0.24, y: apex.y + (left.y - apex.y) * 0.24 };
    const capR = { x: apex.x + (right.x - apex.x) * 0.24, y: apex.y + (right.y - apex.y) * 0.24 };
    const capM = { x: apex.x + (foot.x - apex.x) * 0.3, y: apex.y + (foot.y - apex.y) * 0.3 };
    poly(ctx, [apex, capR, capM, capL], haze('#f4f6fb', dz));
  }
}

function drawRings(ctx, cam, state) {
  const next = state.rings.find((r) => r.state === 'waiting');
  const sorted = [...state.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    const pt = project(cam, ring.x, ring.y, ring.z);
    if (!pt || pt.dz > 3600) continue;
    const r = ring.radius * pt.scale;
    if (r < 2) continue;
    const isNext = next && ring.id === next.id;
    const pulse = isNext ? 1 + Math.sin(state.time * 4.2) * 0.045 : 1;
    const colours = {
      waiting: isNext ? '#ffd24d' : 'rgba(255,190,80,0.75)',
      hit: 'rgba(110,230,150,0.85)',
      missed: 'rgba(200,90,80,0.55)',
    };
    // Faint glass disc so the hoop reads as a target, not just an outline.
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * pulse, 0, Math.PI * 2);
    ctx.fillStyle = ring.state === 'hit' ? 'rgba(110,230,150,0.13)' : 'rgba(255,210,90,0.10)';
    ctx.fill();
    ctx.lineWidth = clamp(pt.scale * 2.6, 2, 15);
    ctx.strokeStyle = colours[ring.state];
    ctx.shadowColor = isNext ? 'rgba(255,190,60,0.9)' : 'transparent';
    ctx.shadowBlur = isNext ? 22 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Inner rim light.
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r * pulse * 0.9, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(1, pt.scale * 0.7);
    ctx.strokeStyle = 'rgba(255,246,214,0.8)';
    ctx.stroke();
    // Orbiting sparkles on the next ring draw the eye.
    if (isNext) {
      for (let i = 0; i < 8; i++) {
        const a = state.time * 1.6 + (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.arc(pt.x + Math.cos(a) * r * pulse, pt.y + Math.sin(a) * r * pulse, clamp(pt.scale * 1.3, 1.5, 5), 0, Math.PI * 2);
        ctx.fillStyle = '#fff2bf';
        ctx.fill();
      }
      if (r > 26) {
        ctx.font = `700 ${Math.round(clamp(r * 0.42, 13, 30))}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,244,205,0.95)';
        ctx.fillText(String(ring.id), pt.x, pt.y - r * pulse - 12);
      }
    }
  }
}

function drawBirds(ctx, cam, state) {
  for (const flock of state.flocks) {
    const leaderX = flockX(flock, state.time);
    for (let i = 0; i < flock.count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const rank = Math.ceil(i / 2);
      const pt = project(cam, leaderX + side * rank * 7, flock.y + rank * 1.6, flock.z + rank * 9);
      if (!pt || pt.dz > 2600) continue;
      const s = clamp(pt.scale * 3.4, 1.6, 17);
      const flap = Math.sin(state.time * 9 + i * 1.3) * s * 0.55;
      ctx.strokeStyle = 'rgba(38,34,48,0.9)';
      ctx.lineWidth = clamp(pt.scale * 0.8, 1, 3.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x - s, pt.y - flap);
      ctx.quadraticCurveTo(pt.x - s * 0.35, pt.y + s * 0.22, pt.x, pt.y);
      ctx.quadraticCurveTo(pt.x + s * 0.35, pt.y + s * 0.22, pt.x + s, pt.y - flap);
      ctx.stroke();
    }
  }
}

function drawPlaneShadow(ctx, cam, state) {
  const p = state.plane;
  const pt = project(cam, p.x, 0.6, p.z + 14);
  if (!pt) return;
  const fade = clamp(1 - p.y / 340, 0.06, 0.42);
  ctx.beginPath();
  ctx.ellipse(pt.x, pt.y, clamp(pt.scale * 15, 4, 130), clamp(pt.scale * 3.4, 1.5, 30), 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(20,26,18,${fade})`;
  ctx.fill();
}

// The aircraft, seen from behind and slightly above: prop disc at the nose,
// broad amber-tipped wing, cream fuselage, tall fin, tailplane nearest us.
export function drawAircraft(ctx, cx, cy, state) {
  const p = state.plane;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.roll * 0.52);
  const gearDown = p.y < 55 || p.onGround;

  // Propeller blur disc around the distant nose.
  ctx.save();
  ctx.translate(0, -104);
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,36,44,0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(50,44,52,0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = state.time * 34 + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 78, Math.sin(a) * 78);
    ctx.strokeStyle = 'rgba(60,50,46,0.5)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // Main wing with dihedral, amber tips and roundels.
  const wing = (mirror) => {
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(mirror * 238, -52);
    ctx.lineTo(mirror * 244, -30);
    ctx.lineTo(mirror * 120, 16);
    ctx.lineTo(0, 24);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -52, 0, 24);
    g.addColorStop(0, '#f6ead2');
    g.addColorStop(1, '#d9c49c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,50,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Amber tip band.
    ctx.beginPath();
    ctx.moveTo(mirror * 196, -47);
    ctx.lineTo(mirror * 238, -52);
    ctx.lineTo(mirror * 244, -30);
    ctx.lineTo(mirror * 196, -4);
    ctx.closePath();
    ctx.fillStyle = '#e8892b';
    ctx.fill();
    // Teal cheatline + aileron hinge.
    ctx.beginPath();
    ctx.moveTo(mirror * 30, 8);
    ctx.lineTo(mirror * 196, -8);
    ctx.strokeStyle = '#1f7a78';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mirror * 120, 16);
    ctx.lineTo(mirror * 210, -16);
    ctx.strokeStyle = 'rgba(90,70,50,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Roundel.
    ctx.beginPath(); ctx.arc(mirror * 152, -22, 17, 0, Math.PI * 2);
    ctx.fillStyle = '#1f7a78'; ctx.fill();
    ctx.beginPath(); ctx.arc(mirror * 152, -22, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#f6ead2'; ctx.fill();
    ctx.beginPath(); ctx.arc(mirror * 152, -22, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#e8892b'; ctx.fill();
  };
  wing(-1);
  wing(1);

  // Landing gear legs and wheels (down when low and slow).
  if (gearDown) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#4a4238';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 74, 12);
      ctx.lineTo(side * 88, 66);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(side * 90, 78, 13, 19, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#26242a';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(side * 90, 78, 5.5, 8, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#cbb98f';
      ctx.fill();
    }
  }

  // Fuselage: narrow at the cowling, deep at the tail nearest the camera.
  ctx.beginPath();
  ctx.moveTo(-17, -118);
  ctx.quadraticCurveTo(-30, -60, -27, 6);
  ctx.quadraticCurveTo(-25, 52, -15, 74);
  ctx.lineTo(15, 74);
  ctx.quadraticCurveTo(25, 52, 27, 6);
  ctx.quadraticCurveTo(30, -60, 17, -118);
  ctx.quadraticCurveTo(0, -130, -17, -118);
  ctx.closePath();
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#cdbb96');
  body.addColorStop(0.45, '#f8eed6');
  body.addColorStop(1, '#bfa87f');
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cowling ring + spinner.
  ctx.beginPath();
  ctx.ellipse(0, -112, 19, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1f7a78';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -116, 7, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#e8892b';
  ctx.fill();
  // Canopy bubble with a dawn glint.
  ctx.beginPath();
  ctx.ellipse(0, -52, 19, 34, 0, 0, Math.PI * 2);
  const glass = ctx.createLinearGradient(-18, -84, 18, -20);
  glass.addColorStop(0, '#9fd4e8');
  glass.addColorStop(0.5, '#2c5f7c');
  glass.addColorStop(1, '#17394f');
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-7, -68, 6, 15, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  // Spine stripe running to the fin.
  ctx.beginPath();
  ctx.moveTo(-6, -18);
  ctx.lineTo(6, -18);
  ctx.lineTo(4, 70);
  ctx.lineTo(-4, 70);
  ctx.closePath();
  ctx.fillStyle = '#1f7a78';
  ctx.fill();

  // Tailplane (nearest, widest at the back) and tall fin with amber flash.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.lineTo(side * 102, 30);
    ctx.lineTo(side * 106, 48);
    ctx.lineTo(side * 40, 70);
    ctx.lineTo(0, 72);
    ctx.closePath();
    ctx.fillStyle = '#efe0c2';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,50,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 78, 34);
    ctx.lineTo(side * 102, 30);
    ctx.lineTo(side * 106, 48);
    ctx.lineTo(side * 78, 58);
    ctx.closePath();
    ctx.fillStyle = '#e8892b';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-7, 72);
  ctx.quadraticCurveTo(-10, 6, -4, -26);
  ctx.quadraticCurveTo(2, -44, 10, -30);
  ctx.quadraticCurveTo(14, 10, 9, 72);
  ctx.closePath();
  ctx.fillStyle = '#1f7a78';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-5, -8);
  ctx.quadraticCurveTo(2, -40, 10, -28);
  ctx.quadraticCurveTo(12, -6, 11, 8);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fillStyle = '#e8892b';
  ctx.fill();

  // Navigation lights: red port, green starboard, white tail strobe.
  const blink = Math.sin(state.time * 6) > 0.55;
  const lamp = (x, y, colour, r) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = colour; ctx.fill();
  };
  lamp(-242, -40, '#ff4b4b', 5);
  lamp(242, -40, '#3ddc74', 5);
  if (blink) lamp(0, 74, '#ffffff', 6);

  ctx.restore();
}

// Full frame: sky, tilted world, aircraft, speed streaks.
export function drawScene(ctx, width, height, state) {
  const cam = makeCamera(state, width, height);
  drawSky(ctx, cam, state);

  ctx.save();
  ctx.translate(width / 2, height * 0.62);
  ctx.rotate(-state.plane.roll * 0.46);
  ctx.translate(-width / 2, -height * 0.62);
  drawGround(ctx, cam, state);
  drawRunway(ctx, cam, COURSE.homeRunway, '09');
  drawRunway(ctx, cam, COURSE.farRunway, '27');
  drawPeaks(ctx, cam, state);
  drawPlaneShadow(ctx, cam, state);
  drawRings(ctx, cam, state);
  drawBirds(ctx, cam, state);
  ctx.restore();

  // Horizon haze band softens the ground/sky seam.
  const hazeGrad = ctx.createLinearGradient(0, cam.horizon - 26, 0, cam.horizon + 74);
  hazeGrad.addColorStop(0, 'rgba(247,200,140,0)');
  hazeGrad.addColorStop(0.5, 'rgba(247,200,140,0.28)');
  hazeGrad.addColorStop(1, 'rgba(247,200,140,0)');
  ctx.fillStyle = hazeGrad;
  ctx.fillRect(0, cam.horizon - 26, width, 100);

  // On the title screen the aircraft sits higher, clear of the briefing card.
  const planeY = state.mode === 'title'
    ? height * 0.575
    : height * 0.665 - state.plane.pitch * 46;
  drawAircraft(ctx, width / 2, planeY, state);
}
