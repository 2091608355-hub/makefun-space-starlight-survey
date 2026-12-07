// Starlight Survey — the game itself: loop, states, physics, scanning,
// collisions, fuel, the HUD and the screenshot scenes.
//
// States: title -> playing <-> paused -> won | lost.
// Win: scan all 6 beacons, then dock at the Waystation.
// Lose: hull reaches 0, or fuel reaches 0 away from home.

import { GAME, SHIP, VIEW, WORLD } from './config.js';
import { createInput, bindInput, clearPressed, thrustDirection } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, createShip, updateWorld, nearestBeacon, scannedCount, allScanned, dist } from './world.js';
import { render, compassTarget } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const hud = document.getElementById('hud');
const fuelFill = document.getElementById('fuel-fill');
const hullFill = document.getElementById('hull-fill');
const fuelNum = document.getElementById('fuel-num');
const hullNum = document.getElementById('hull-num');
const speedNum = document.getElementById('speed-num');
const surveyNum = document.getElementById('survey-num');
const scoreNum = document.getElementById('score-num');
const nextNum = document.getElementById('next-num');
const compassArrow = document.getElementById('compass-arrow');
const compassText = document.getElementById('compass-text');
const toastEl = document.getElementById('toast');
const overlayTitle = document.getElementById('overlay-title');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');
const endTitle = document.getElementById('end-title');
const endText = document.getElementById('end-text');
const endScore = document.getElementById('end-score');
const endTime = document.getElementById('end-time');

const input = createInput();
bindInput(input, canvas);
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const sceneParam = params.get('scene');
const seedParam = Number(params.get('seed') || 20261204);

let world = createWorld(seedParam);
let ship = createShip(world);
let state = 'title'; // title | playing | paused | won | lost
let cam = { x: ship.x, y: ship.y };
let score = 0;
let elapsed = 0;
let loseReason = '';
let lastDamage = '';
let toastTimer = null;
let scanTickTimer = 0;
let flareWarnTimer = 0;

function showToast(text, ms = 2600) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

function showOverlay(which) {
  overlayTitle.classList.toggle('hidden', which !== 'title');
  overlayPause.classList.toggle('hidden', which !== 'paused');
  overlayEnd.classList.toggle('hidden', which !== 'end');
  hud.classList.toggle('hidden', which === 'title');
}

function startGame() {
  audio.resume();
  audio.startDrone();
  state = 'playing';
  showOverlay(null);
}

function endGame(won, reason) {
  state = won ? 'won' : 'lost';
  loseReason = reason;
  audio.stopDrone();
  if (won) {
    const fuelBonus = Math.round(ship.fuel) * 5;
    const hullBonus = Math.round(ship.hull) * 2;
    score += GAME.winScoreDock + fuelBonus + hullBonus;
    endTitle.textContent = 'SURVEY COMPLETE';
    endText.textContent = `All six beacons charted and the data is home. The Veridia system is on the map — because the Kestrel flew it. Docking bonus ${GAME.winScoreDock}, fuel bonus ${fuelBonus}, hull bonus ${hullBonus}.`;
    audio.docked();
  } else {
    endTitle.textContent = 'THE KESTREL IS LOST';
    endText.textContent = reason;
    audio.lost();
  }
  endScore.textContent = `Score ${score}`;
  endTime.textContent = `Time ${formatTime(elapsed)}`;
  showOverlay('end');
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function damageHull(amount, source) {
  if (state !== 'playing' || ship.hitCooldown > 0) return;
  ship.hull -= amount;
  ship.hitCooldown = GAME.asteroidHitCooldown;
  lastDamage = source;
  audio.impact();
  if (ship.hull <= 0) {
    ship.hull = 0;
    const reason =
      source === 'flare'
        ? 'A solar flare caught the Kestrel in the open. The hull gave out under the storm.'
        : 'The belt took the Kestrel. One rock too many — the hull gave out.';
    endGame(false, reason);
  }
}

function updatePlaying(dt) {
  elapsed += dt;
  updateWorld(world, dt);
  if (ship.hitCooldown > 0) ship.hitCooldown -= dt;

  // --- steering: keys first, autopilot waypoint second.
  const dir = thrustDirection(input);
  let thrusting = false;
  if (dir !== null) {
    input.waypoint = null;
    ship.vx += dir.x * SHIP.thrust * dt;
    ship.vy += dir.y * SHIP.thrust * dt;
    ship.angle = Math.atan2(dir.y, dir.x);
    thrusting = true;
  } else if (input.waypoint !== null) {
    const dx = input.waypoint.x - ship.x;
    const dy = input.waypoint.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) {
      input.waypoint = null;
    } else {
      const speed = Math.hypot(ship.vx, ship.vy);
      const want = Math.min(SHIP.maxSpeed * 0.7, d * 0.9);
      if (speed < want) {
        ship.vx += (dx / d) * SHIP.thrust * 0.7 * dt;
        ship.vy += (dy / d) * SHIP.thrust * 0.7 * dt;
        ship.angle = Math.atan2(dy, dx);
        thrusting = true;
      }
    }
  }
  if (input.mouse.clicked) {
    input.waypoint = { x: input.mouse.worldX, y: input.mouse.worldY };
    audio.waypoint();
  }

  // --- drag, speed cap, fuel.
  const dragF = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  if (thrusting) {
    ship.fuel -= SHIP.fuelBurn * dt;
    if (ship.fuel <= 0) {
      ship.fuel = 0;
      if (dist(ship.x, ship.y, world.waystation.x, world.waystation.y) <= SHIP.dockRange && allScanned(world)) {
        endGame(true, '');
        return;
      }
      endGame(false, 'Out of fuel, adrift between the stars. The Kestrel never made it home.');
      return;
    }
  }
  ship.thrusting = thrusting;
  if (!thrusting && speed > 20) ship.angle = Math.atan2(ship.vy, ship.vx);

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const half = WORLD.size / 2;
  ship.x = Math.max(-half + 40, Math.min(half - 40, ship.x));
  ship.y = Math.max(-half + 40, Math.min(half - 40, ship.y));

  // --- beacon scanning: hold near one and it charges; Space doubles it.
  const near = nearestBeacon(world, ship.x, ship.y);
  if (near !== null && near.distance <= SHIP.scanRange) {
    const b = near.beacon;
    const moving = Math.hypot(ship.vx, ship.vy);
    let rate = (moving < 120 ? 1 : 0.35) / SHIP.scanTime;
    if (input.held.scan) rate *= 2;
    b.scanProgress += rate * dt;
    scanTickTimer -= dt;
    if (scanTickTimer <= 0) {
      audio.scanTick();
      scanTickTimer = 0.22;
    }
    if (b.scanProgress >= 1) {
      b.scanned = true;
      b.scanProgress = 0;
      score += GAME.winScorePerBeacon;
      audio.scanDone();
      const left = GAME.beaconCount - scannedCount(world);
      showToast(left > 0 ? `Beacon ${b.id} charted — ${left} to go` : 'All beacons charted — bring it home to the Waystation');
    }
  } else {
    for (const b of world.beacons) {
      if (!b.scanned && b.scanProgress > 0) b.scanProgress = Math.max(0, b.scanProgress - dt * 0.5);
    }
  }

  // --- asteroid collisions.
  for (const a of world.asteroids) {
    if (dist(ship.x, ship.y, a.x, a.y) < a.radius + SHIP.radius - 4) {
      // Push the ship out of the rock and bounce it away.
      const dx = ship.x - a.x;
      const dy = ship.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const push = a.radius + SHIP.radius - d + 2;
      ship.x += (dx / d) * push;
      ship.y += (dy / d) * push;
      ship.vx = (dx / d) * 120 + a.vx;
      ship.vy = (dy / d) * 120 + a.vy;
      damageHull(GAME.asteroidHitDamage, 'asteroid');
      if (state !== 'playing') return;
      break;
    }
  }

  // --- fuel cells.
  for (const c of world.fuelCells) {
    if (!c.taken && dist(ship.x, ship.y, c.x, c.y) < c.radius + SHIP.radius + 6) {
      c.taken = true;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.fuelPickup);
      score += 50;
      audio.pickup();
      showToast(`Fuel cell +${SHIP.fuelPickup}`);
    }
  }

  // --- solar flares.
  for (const f of world.flares) {
    const inside = dist(ship.x, ship.y, f.x, f.y) < f.radius;
    if (f.active && inside) {
      ship.hull -= GAME.flareDamagePerSec * dt;
      flareWarnTimer -= dt;
      if (flareWarnTimer <= 0) {
        audio.flareWarn();
        flareWarnTimer = 1.1;
      }
      if (ship.hull <= 0) {
        ship.hull = 0;
        endGame(false, 'A solar flare caught the Kestrel in the open. The hull gave out under the storm.');
        return;
      }
    }
  }

  // --- docking: all beacons scanned and home at the Waystation.
  if (allScanned(world) && dist(ship.x, ship.y, world.waystation.x, world.waystation.y) <= SHIP.dockRange) {
    endGame(true, '');
    return;
  }

  // --- camera follows the ship, clamped to the world.
  const tx = Math.max(-WORLD.size / 2 + VIEW.width / 2, Math.min(WORLD.size / 2 - VIEW.width / 2, ship.x));
  const ty = Math.max(-WORLD.size / 2 + VIEW.height / 2, Math.min(WORLD.size / 2 - VIEW.height / 2, ship.y));
  cam.x += (tx - cam.x) * Math.min(1, dt * 5);
  cam.y += (ty - cam.y) * Math.min(1, dt * 5);

  updateHud();
}

function updateHud() {
  const fuelPct = Math.max(0, ship.fuel);
  const hullPct = Math.max(0, ship.hull);
  fuelFill.style.width = `${fuelPct}%`;
  hullFill.style.width = `${hullPct}%`;
  fuelFill.classList.toggle('low', fuelPct <= 25);
  hullFill.classList.toggle('low', hullPct <= 30);
  fuelNum.textContent = String(Math.round(fuelPct));
  hullNum.textContent = String(Math.round(hullPct));
  speedNum.textContent = String(Math.round(Math.hypot(ship.vx, ship.vy)));
  surveyNum.textContent = `${scannedCount(world)} / ${GAME.beaconCount}`;
  scoreNum.textContent = String(score);
  const target = compassTarget(world, ship);
  const ang = Math.atan2(target.y - ship.y, target.x - ship.x);
  compassArrow.style.transform = `rotate(${ang}rad)`;
  compassText.textContent = `${target.label} · ${Math.round(dist(ship.x, ship.y, target.x, target.y))}m`;
  const near = nearestBeacon(world, ship.x, ship.y);
  nextNum.textContent = near === null ? 'DOCK' : `B${near.beacon.id} ${Math.round(near.distance)}m`;
}

/** Screenshot scenes: staged states rendered by the real game code.
 *  ?scene=title (default) | play | hazard | win. ?seed=N fixes the world. */
function setupScene(scene) {
  if (scene === 'play') {
    // Mid-survey: two beacons charted, the ship working a planet's beacon.
    world.beacons[0].scanned = true;
    world.beacons[1].scanned = true;
    score = GAME.winScorePerBeacon * 2 + 50;
    const p = world.planets[2];
    ship.x = p.x + p.radius + 210;
    ship.y = p.y - 60;
    ship.vx = 90;
    ship.vy = 40;
    ship.angle = Math.atan2(40, 90);
    ship.fuel = 78;
    ship.hull = 92;
    ship.thrusting = true;
    cam.x = ship.x;
    cam.y = ship.y;
    state = 'playing';
    showOverlay(null);
    updateHud();
  } else if (scene === 'hazard') {
    // A bad moment: hull critical, a flare erupting, rocks all around.
    world.beacons[0].scanned = true;
    world.beacons[1].scanned = true;
    world.beacons[2].scanned = true;
    world.beacons[3].scanned = true;
    score = GAME.winScorePerBeacon * 4;
    const rock = world.asteroids[3];
    ship.x = rock.x + rock.radius + 46;
    ship.y = rock.y - 30;
    ship.vx = -70;
    ship.vy = 60;
    ship.angle = Math.atan2(60, -70);
    ship.fuel = 41;
    ship.hull = 28;
    ship.thrusting = true;
    const flare = world.flares[0];
    flare.active = true;
    flare.timer = 0;
    flare.x = ship.x + 260;
    flare.y = ship.y - 140;
    cam.x = ship.x;
    cam.y = ship.y;
    state = 'playing';
    showOverlay(null);
    updateHud();
    showToast('WARNING — HULL CRITICAL', 60000);
  } else if (scene === 'win') {
    for (const b of world.beacons) b.scanned = true;
    score = GAME.winScorePerBeacon * GAME.beaconCount;
    ship.x = world.waystation.x + 90;
    ship.y = world.waystation.y + 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = 63;
    ship.hull = 84;
    elapsed = 214;
    cam.x = ship.x;
    cam.y = ship.y;
    endGame(true, '');
    updateHud();
  } else {
    // Title: the world behind the menu, camera on the Waystation.
    cam.x = world.waystation.x;
    cam.y = world.waystation.y;
    state = 'title';
    showOverlay('title');
  }
  // The mouse position in world units, for waypoint clicks.
  input.mouse.worldX = cam.x;
  input.mouse.worldY = cam.y;
}

// The mouse click position has to be translated through the camera.
function syncMouseWorld() {
  input.mouse.worldX = cam.x + (input.mouse.x - VIEW.width / 2);
  input.mouse.worldY = cam.y + (input.mouse.y - VIEW.height / 2);
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  syncMouseWorld();

  if (input.pressed.confirm && (state === 'title' || state === 'won' || state === 'lost')) {
    if (state === 'title') {
      startGame();
    } else {
      world = createWorld(seedParam);
      ship = createShip(world);
      score = 0;
      elapsed = 0;
      cam = { x: ship.x, y: ship.y };
      startGame();
    }
  }
  if (input.pressed.restart && state !== 'title') {
    world = createWorld(seedParam);
    ship = createShip(world);
    score = 0;
    elapsed = 0;
    cam = { x: ship.x, y: ship.y };
    state = 'playing';
    showOverlay(null);
    audio.startDrone();
  }
  if (input.pressed.pause && (state === 'playing' || state === 'paused')) {
    state = state === 'playing' ? 'paused' : 'playing';
    showOverlay(state === 'paused' ? 'paused' : null);
  }
  if (input.pressed.mute) {
    const muted = audio.toggleMute();
    showToast(muted ? 'Sound off' : 'Sound on');
  }
  if (state === 'playing') updatePlaying(dt);

  render(ctx, world, ship, cam, state);
  clearPressed(input);
  requestAnimationFrame(frame);
}

setupScene(sceneParam || 'title');
requestAnimationFrame(frame);

// A small handle for play-testing: the live state, nothing more.
window.__game = {
  get state() {
    return state;
  },
  get ship() {
    return ship;
  },
  get world() {
    return world;
  },
  get score() {
    return score;
  },
  get elapsed() {
    return elapsed;
  },
  teleport(x, y) {
    ship.x = x;
    ship.y = y;
    ship.vx = 0;
    ship.vy = 0;
    cam.x = x;
    cam.y = y;
  },
  setHull(n) {
    ship.hull = n;
  },
  setFuel(n) {
    ship.fuel = n;
  },
  start() {
    startGame();
  },
};
