// Starlight Survey — the Veridia system: what is in it, where it is,
// and the rules that move it (collisions, scans, flares, fuel).

import { GAME, SHIP, WORLD } from './config.js';
import { angle, makeRng, pick, range, rangeInt } from './random.js';

const TAU = Math.PI * 2;

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A point at a safe distance from the origin and from the Waystation. */
function openSpot(rng, taken, minGap) {
  for (let tries = 0; tries < 200; tries++) {
    const x = range(rng, -WORLD.size / 2 + 260, WORLD.size / 2 - 260);
    const y = range(rng, -WORLD.size / 2 + 260, WORLD.size / 2 - 260);
    if (dist(x, y, 0, 0) < 420) continue;
    let ok = true;
    for (const p of taken) {
      if (dist(x, y, p.x, p.y) < minGap) {
        ok = false;
        break;
      }
    }
    if (ok) return { x, y };
  }
  return { x: range(rng, -900, 900), y: range(rng, -900, 900) };
}

/** Build a fresh world from a seed. Everything placed is deterministic. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const taken = [];

  // The Waystation mothership sits near the centre; the Kestrel starts beside it.
  const waystation = { x: 0, y: -160, radius: 54 };
  taken.push({ x: waystation.x, y: waystation.y });

  // Five planets give the system its landmarks; beacons orbit near them.
  const planets = [];
  const planetNames = ['Thessaly', 'Brume', 'Kestrel Deep', 'Ivo', 'Halcyon'];
  const planetHues = [200, 28, 150, 340, 95];
  for (let i = 0; i < 5; i++) {
    const spot = openSpot(rng, taken, 620);
    taken.push(spot);
    planets.push({
      x: spot.x,
      y: spot.y,
      radius: rangeInt(rng, 90, 170),
      hue: planetHues[i],
      name: planetNames[i],
      ring: rng() < 0.45,
      spin: range(rng, 0.02, 0.12) * (rng() < 0.5 ? -1 : 1),
    });
  }

  // Six survey beacons: one near each planet, one adrift in the belt.
  const beacons = [];
  for (let i = 0; i < GAME.beaconCount; i++) {
    let spot;
    if (i < planets.length) {
      const p = planets[i];
      const a = angle(rng);
      spot = { x: p.x + Math.cos(a) * (p.radius + range(rng, 190, 260)), y: p.y + Math.sin(a) * (p.radius + range(rng, 190, 260)) };
    } else {
      spot = openSpot(rng, taken, 500);
    }
    taken.push(spot);
    beacons.push({
      id: i + 1,
      x: spot.x,
      y: spot.y,
      radius: 22,
      scanned: false,
      scanProgress: 0,
      pulse: rng() * TAU,
    });
  }

  // The asteroid belt: a loose ring of drifting rocks.
  const asteroids = [];
  for (let i = 0; i < GAME.asteroidCount; i++) {
    const a = angle(rng);
    const r = range(rng, 700, 2350);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r * 0.82;
    asteroids.push({
      x,
      y,
      radius: rangeInt(rng, 14, 42),
      vx: range(rng, -14, 14),
      vy: range(rng, -14, 14),
      rot: angle(rng),
      rotSpeed: range(rng, -0.5, 0.5),
      bumps: Array.from({ length: 8 }, () => range(rng, 0.72, 1.18)),
    });
  }

  // Fuel cells drift free for the taking.
  const fuelCells = [];
  for (let i = 0; i < GAME.fuelCellCount; i++) {
    const spot = openSpot(rng, taken, 380);
    taken.push(spot);
    fuelCells.push({ x: spot.x, y: spot.y, radius: 14, taken: false, bob: rng() * TAU });
  }

  // Solar flare zones: circles that periodically erupt.
  const flares = [];
  for (let i = 0; i < GAME.flareCount; i++) {
    const spot = openSpot(rng, taken, 700);
    taken.push(spot);
    flares.push({
      x: spot.x,
      y: spot.y,
      radius: rangeInt(rng, 150, 210),
      period: range(rng, 7, 11),
      activeFor: 2.6,
      timer: range(rng, 1, 6),
      active: false,
    });
  }

  // The backdrop: stars and soft nebula blobs, fixed to the world.
  const stars = [];
  for (let i = 0; i < WORLD.starCount; i++) {
    stars.push({
      x: range(rng, -WORLD.size / 2, WORLD.size / 2),
      y: range(rng, -WORLD.size / 2, WORLD.size / 2),
      size: pick(rng, [1, 1, 1, 2, 2, 3]),
      twinkle: rng() * TAU,
    });
  }
  const nebulas = [];
  for (let i = 0; i < WORLD.nebulaCount; i++) {
    nebulas.push({
      x: range(rng, -WORLD.size / 2, WORLD.size / 2),
      y: range(rng, -WORLD.size / 2, WORLD.size / 2),
      radius: rangeInt(rng, 320, 640),
      color: pick(rng, ['#1b3a6b', '#3d1b5e', '#0e4a4a', '#5e2a1b']),
    });
  }

  return {
    seed,
    waystation,
    planets,
    beacons,
    asteroids,
    fuelCells,
    flares,
    stars,
    nebulas,
    time: 0,
  };
}

/** The ship's starting state, beside the Waystation. */
export function createShip(world) {
  return {
    x: world.waystation.x + 130,
    y: world.waystation.y + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    hitCooldown: 0,
    flareWarned: false,
  };
}

/** Move the world one step: asteroids drift, flares cycle, beacons pulse. */
export function updateWorld(world, dt) {
  world.time += dt;
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.rotSpeed * dt;
    const half = WORLD.size / 2;
    if (a.x < -half) a.x = half;
    if (a.x > half) a.x = -half;
    if (a.y < -half) a.y = half;
    if (a.y > half) a.y = -half;
  }
  for (const f of world.flares) {
    f.timer += dt;
    if (!f.active && f.timer >= f.period) {
      f.active = true;
      f.timer = 0;
    } else if (f.active && f.timer >= f.activeFor) {
      f.active = false;
      f.timer = 0;
    }
  }
  for (const b of world.beacons) b.pulse += dt * 2.4;
  for (const c of world.fuelCells) c.bob += dt * 1.8;
}

/** The nearest beacon that is not scanned yet, or null when all are done. */
export function nearestBeacon(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.beacons) {
    if (b.scanned) continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best === null ? null : { beacon: best, distance: bestD };
}

/** How many beacons are scanned. */
export function scannedCount(world) {
  return world.beacons.filter((b) => b.scanned).length;
}

/** True when every beacon is scanned. */
export function allScanned(world) {
  return scannedCount(world) === GAME.beaconCount;
}
