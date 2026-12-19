// world.js — the Amber Valley course: rings, peaks, bird flocks, runways.
// Everything here is deterministic from a seed, so a screenshot preset and a
// fresh sortie always fly over the same valley.

export const COURSE = {
  length: 11800,          // metres from departure threshold to far threshold
  homeRunway: { z0: -420, z1: 520, halfWidth: 17 },
  farRunway: { z0: 10400, z1: 11420, halfWidth: 17 },
  ceiling: 620,           // soft altitude cap in metres
  missionSeconds: 210,
};

// Small seeded PRNG (mulberry32): course layout must not depend on Math.random.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The river that threads the valley floor; x offset of its centre at depth z.
// It bends away from both runways — no airfield floods its own threshold.
export function riverCentre(z) {
  let centre = Math.sin(z * 0.00055) * 210 + Math.sin(z * 0.0016 + 1.7) * 70;
  const nearHome = clamp((850 - z) / 950, 0, 1);
  centre = lerp(centre, -330, nearHome * nearHome);
  const nearFar = clamp((z - 9300) / 700, 0, 1);
  centre = lerp(centre, 390, nearFar * nearFar);
  return centre;
}

// Field colour for one ground cell. Bands of crops, pasture and ploughed soil
// in a dawn palette; the same cell always gets the same colour.
const FIELD_PALETTE = [
  '#7fa653', '#93b25a', '#c9a94e', '#a8b95e',
  '#6d9a4e', '#d9b95c', '#8a6f43', '#7aa95f',
];
export function fieldColour(band, segment) {
  let h = (band * 374761393 + segment * 668265263) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return FIELD_PALETTE[h % FIELD_PALETTE.length];
}

// Twelve golden rings strung down the valley, wandering left/right and up/down
// so the pilot must bank and pitch, never just hold the stick still.
export function buildRings(seed = 20261219) {
  const rng = makeRng(seed);
  const rings = [];
  let x = 0;
  let y = 120;
  for (let i = 0; i < 12; i++) {
    const z = 1250 + i * 740;
    x = clamp(x + (rng() - 0.5) * 260, -170, 170);
    y = clamp(y + (rng() - 0.5) * 150, 55, 300);
    rings.push({ id: i + 1, x, y, z, radius: 26, state: 'waiting' });
  }
  return rings;
}

// Granite peaks flanking the course; a few lean into the valley as hazards.
export function buildPeaks(seed = 777) {
  const rng = makeRng(seed);
  const peaks = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 500 + i * 460 + rng() * 220;
    const lean = rng() < 0.22;
    peaks.push({
      x: side * (lean ? 310 + rng() * 80 : 450 + rng() * 280),
      z,
      height: 130 + rng() * 165,
      radius: 120 + rng() * 110,
      shade: rng(),
    });
  }
  return peaks;
}

// Migrating goose flocks crossing the valley at ring height.
export function buildFlocks(seed = 4242) {
  const rng = makeRng(seed);
  const flocks = [];
  for (let i = 0; i < 7; i++) {
    flocks.push({
      z: 1900 + i * 1250 + rng() * 500,
      y: 95 + rng() * 170,
      phase: rng() * Math.PI * 2,
      speed: 14 + rng() * 10,
      count: 5 + Math.floor(rng() * 4),
    });
  }
  return flocks;
}

// Lateral position of a flock's leader at time t (they sweep across the valley).
export function flockX(flock, t) {
  return Math.sin(t * 0.045 * (flock.speed / 16) + flock.phase) * 260;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
