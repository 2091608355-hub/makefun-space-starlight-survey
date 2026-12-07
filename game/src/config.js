// Starlight Survey — every tunable number in one place.
// The world is a square star system; the camera follows the Kestrel.

export const WORLD = {
  size: 5200, // world is size x size units, centred on 0,0
  starCount: 340,
  nebulaCount: 7,
};

export const VIEW = {
  width: 1280,
  height: 800,
};

export const SHIP = {
  radius: 16,
  thrust: 260, // acceleration while a thrust key is held
  maxSpeed: 340,
  turnRate: 0, // the skiff thrusts in the key direction, no turning model
  drag: 0.55, // velocity damping per second
  fuelMax: 100,
  fuelBurn: 2.6, // fuel per second of thrust
  fuelPickup: 26,
  hullMax: 100,
  scanRange: 150, // a beacon scans when the ship is this close
  scanTime: 1.6, // seconds of holding still-ish near a beacon
  dockRange: 120, // docking with the Waystation
};

export const GAME = {
  beaconCount: 6,
  asteroidCount: 46,
  fuelCellCount: 7,
  flareCount: 3,
  winScorePerBeacon: 250,
  winScoreDock: 500,
  asteroidHitDamage: 14,
  asteroidHitCooldown: 0.9, // seconds between damage ticks from rocks
  flareDamagePerSec: 9,
  strandedFuel: 0, // fuel at or below this while away from the Waystation ends the run
};

export const COLORS = {
  ship: '#eaf6ff',
  shipTrim: '#37c8ff',
  engine: '#ffb02e',
  beacon: '#7dffb0',
  beaconRing: '#2eff8a',
  waystation: '#ffd76b',
  asteroid: '#8a7f74',
  asteroidDark: '#5d554e',
  fuelCell: '#ff9df5',
  flare: '#ff5a3c',
  star: '#ffffff',
  nebula: ['#1b3a6b', '#3d1b5e', '#0e4a4a', '#5e2a1b'],
};

export const SCENES = {
  title: 'title',
  play: 'play',
  hazard: 'hazard',
  win: 'win',
};
