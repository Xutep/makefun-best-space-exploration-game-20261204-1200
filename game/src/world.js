// world.js — builds the Ember Reach sector from a seed: the home station,
// six chartable planets, three anomalies, two fuel caches and two asteroid
// belts. Everything is placed once, then never moves except the ship.

import { mulberry32, pickAngle, rangeRandom } from './random.js';

export const WORLD_SIZE = 6400;

// Rocks are kept this far clear of a planet's or anomaly's edge, so the
// whole scan zone around a world is rock-free.
export const SCAN_CLEAR = 380;

export const PLANET_DEFS = [
  { key: 'threnody', name: 'Threnody Prime', kind: 'Ocean World', color: '#3fa7d6', glow: '#7fd0f2', radius: 92, data: 120, blurb: 'Endless teal seas under a thin sky. Something sings below the waves.' },
  { key: 'cinderfall', name: 'Cinderfall', kind: 'Volcanic World', color: '#e05a2b', glow: '#ff9a5c', radius: 78, data: 140, blurb: 'Lava rivers braid the dark basalt plains. Heat blooms on every scan.' },
  { key: 'verdant', name: 'Verdant Hollow', kind: 'Jungle World', color: '#4faf5a', glow: '#8fe08a', radius: 84, data: 130, blurb: 'A green so dense it swallows radar. Canopy hides old stone circles.' },
  { key: 'glaciem', name: 'Glaciem', kind: 'Ice World', color: '#cfe8f5', glow: '#ffffff', radius: 70, data: 110, blurb: 'Frozen methane dunes and a buried ocean that never sees the sun.' },
  { key: 'rustvale', name: 'Rustvale', kind: 'Desert World', color: '#c96f3b', glow: '#e8a06a', radius: 88, data: 125, blurb: 'Rust-red dunes, wrecked landers, and wind that never stops moving.' },
  { key: 'aurelia', name: 'Aurelia', kind: 'Ringed Giant', color: '#e8c268', glow: '#ffe9a8', radius: 150, data: 180, blurb: 'A golden giant wearing a ring of ice and stone. Storms the size of moons.' },
];

export const ANOMALY_DEFS = [
  { key: 'whisper', name: 'The Whisper Signal', kind: 'Anomaly', color: '#c77dff', radius: 46, data: 200, blurb: 'A repeating signal in no known language. It answers when you scan it.' },
  { key: 'ark', name: 'Derelict Ark', kind: 'Anomaly', color: '#9fb4c7', radius: 52, data: 220, blurb: 'A generation ship, dark and drifting, its gardens still growing inside.' },
  { key: 'crystal', name: 'Crystal Field', kind: 'Anomaly', color: '#5cf2d6', radius: 48, data: 190, blurb: 'Crystals the size of towers, humming one shared note.' },
];

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const cx = WORLD_SIZE / 2;
  const cy = WORLD_SIZE / 2;

  const station = { name: 'Meridian Station', x: cx - 420, y: cy + 360, radius: 64 };

  const planets = PLANET_DEFS.map((def, i) => {
    const angle = (i / PLANET_DEFS.length) * Math.PI * 2 + rangeRandom(rng, -0.25, 0.25);
    const dist = rangeRandom(rng, 1250, 2650);
    return {
      ...def,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      charted: false,
      scanProgress: 0,
      ring: def.key === 'aurelia',
      moons: def.key === 'threnody' ? 1 : def.key === 'aurelia' ? 2 : 0,
      seedOffset: rng() * 1000,
    };
  });

  const anomalies = ANOMALY_DEFS.map((def, i) => {
    const angle = pickAngle(rng) + i * 2.1;
    const dist = rangeRandom(rng, 900, 2400);
    return {
      ...def,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      charted: false,
      scanProgress: 0,
      pulse: rng() * Math.PI * 2,
    };
  });

  const fuelCaches = [
    { name: 'Fuel Cache Alpha', x: cx + 1500, y: cy - 900, radius: 40, charges: 2 },
    { name: 'Fuel Cache Beta', x: cx - 1650, y: cy - 1250, radius: 40, charges: 2 },
  ];

  const belts = [];
  // Keep-out zones: no rock may sit inside a planet's scan zone, an
  // anomaly's scan zone, or near the station / a fuel cache, or scanning
  // a world would mean constant rock strikes knocking the ship away.
  const keepOut = [
    ...planets.map((p) => ({ x: p.x, y: p.y, r: p.radius + SCAN_CLEAR })),
    ...anomalies.map((a) => ({ x: a.x, y: a.y, r: a.radius + SCAN_CLEAR })),
    { x: station.x, y: station.y, r: 320 },
    ...fuelCaches.map((c) => ({ x: c.x, y: c.y, r: 220 })),
  ];
  for (let b = 0; b < 2; b++) {
    const beltAngle = pickAngle(rng);
    const beltDist = rangeRandom(rng, 700, 2100);
    const bx = cx + Math.cos(beltAngle) * beltDist;
    const by = cy + Math.sin(beltAngle) * beltDist;
    const rocks = [];
    const count = 90;
    for (let i = 0; i < count; i++) {
      const a = pickAngle(rng);
      const r = rangeRandom(rng, 180, 520);
      const rock = {
        x: bx + Math.cos(a) * r,
        y: by + Math.sin(a) * r,
        radius: rangeRandom(rng, 10, 30),
        spin: rangeRandom(rng, -0.6, 0.6),
        angle: pickAngle(rng),
      };
      const blocked = keepOut.some((zone) => Math.hypot(rock.x - zone.x, rock.y - zone.y) < zone.r + rock.radius);
      if (!blocked) rocks.push(rock);
    }
    belts.push({ x: bx, y: by, rocks });
  }

  // A few hundred background stars, in three parallax layers.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 160; i++) {
      stars.push({
        x: rng() * WORLD_SIZE,
        y: rng() * WORLD_SIZE,
        size: rangeRandom(rng, 0.6, 1.8 + layer * 0.7),
        layer,
        twinkle: rng() * Math.PI * 2,
      });
    }
  }

  // Soft nebula blobs for depth, drawn behind everything.
  const nebulae = [];
  const nebulaColors = ['#2a1b4d', '#123a4d', '#4d1b2a', '#1b3d2a'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng() * WORLD_SIZE,
      y: rng() * WORLD_SIZE,
      radius: rangeRandom(rng, 500, 1100),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  return { seed, station, planets, anomalies, fuelCaches, belts, stars, nebulae };
}

export function chartableSites(world) {
  return [...world.planets, ...world.anomalies];
}

export function countCharted(world) {
  return chartableSites(world).filter((s) => s.charted).length;
}

export function totalSites(world) {
  return chartableSites(world).length;
}
