// Starlight Survey — everything drawn on the canvas: the starfield,
// planets, the Waystation, beacons, rocks, fuel, flares and the Kestrel.

import { COLORS, VIEW, WORLD } from './config.js';
import { dist } from './world.js';

/** Draw the whole scene for one frame. `cam` is {x, y} in world units. */
export function render(ctx, world, ship, cam, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawBackdrop(ctx, world, cam);
  ctx.save();
  ctx.translate(VIEW.width / 2 - cam.x, VIEW.height / 2 - cam.y);
  drawNebulas(ctx, world);
  drawFlares(ctx, world);
  drawPlanets(ctx, world);
  drawWaystation(ctx, world);
  drawBeacons(ctx, world);
  drawFuelCells(ctx, world);
  drawAsteroids(ctx, world);
  if (state === 'playing' || state === 'paused' || state === 'won' || state === 'lost') {
    drawShip(ctx, ship);
  }
  ctx.restore();
  if (state === 'playing') drawVignette(ctx);
}

function drawBackdrop(ctx, world, cam) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars are fixed to the world; only those near the camera are drawn.
  for (const s of world.stars) {
    const sx = s.x - cam.x + VIEW.width / 2;
    const sy = s.y - cam.y + VIEW.height / 2;
    if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.7 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = COLORS.star;
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawNebulas(ctx, world) {
  for (const n of world.nebulas) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.radius);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(4, 6, 15, 0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFlares(ctx, world) {
  for (const f of world.flares) {
    if (f.active) {
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
      g.addColorStop(0, 'rgba(255, 90, 60, 0.5)');
      g.addColorStop(0.7, 'rgba(255, 90, 60, 0.16)');
      g.addColorStop(1, 'rgba(255, 90, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 120, 80, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(255, 90, 60, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 10]);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawPlanets(ctx, world) {
  for (const p of world.planets) {
    const g = ctx.createRadialGradient(p.x - p.radius * 0.35, p.y - p.radius * 0.4, p.radius * 0.1, p.x, p.y, p.radius);
    g.addColorStop(0, `hsl(${p.hue}, 65%, 62%)`);
    g.addColorStop(0.55, `hsl(${p.hue}, 55%, 38%)`);
    g.addColorStop(1, `hsl(${p.hue}, 60%, 16%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    // A few darker patches for surface texture.
    ctx.fillStyle = `hsla(${p.hue}, 50%, 22%, 0.5)`;
    for (let i = 0; i < 4; i++) {
      const a = p.spin * world.time * 8 + (i * Math.PI * 2) / 4;
      const px = p.x + Math.cos(a) * p.radius * 0.45;
      const py = p.y + Math.sin(a) * p.radius * 0.3;
      ctx.beginPath();
      ctx.ellipse(px, py, p.radius * 0.28, p.radius * 0.14, a, 0, Math.PI * 2);
      ctx.fill();
    }
    if (p.ring) {
      ctx.strokeStyle = 'rgba(220, 235, 255, 0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.radius * 1.55, p.radius * 0.38, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(230, 242, 255, 0.85)';
    ctx.font = '600 15px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.name.toUpperCase(), p.x, p.y + p.radius + 24);
  }
}

function drawWaystation(ctx, world) {
  const w = world.waystation;
  ctx.save();
  ctx.translate(w.x, w.y);
  // Docking ring.
  ctx.strokeStyle = COLORS.waystation;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, w.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 215, 107, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, w.radius + 14, 0, Math.PI * 2);
  ctx.stroke();
  // The station body: a hub with four arms.
  ctx.fillStyle = '#c8a24a';
  ctx.fillRect(-7, -7, 14, 14);
  ctx.fillStyle = '#8a7433';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillRect(-4, -w.radius + 6, 8, w.radius - 14);
    ctx.fillStyle = '#d8b25e';
    ctx.fillRect(-10, -w.radius + 2, 20, 10);
    ctx.fillStyle = '#8a7433';
    ctx.restore();
  }
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 224, 138, 0.9)';
  ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WAYSTATION', w.x, w.y + w.radius + 34);
}

function drawBeacons(ctx, world) {
  for (const b of world.beacons) {
    const pulse = 1 + 0.18 * Math.sin(b.pulse);
    if (b.scanned) {
      ctx.strokeStyle = 'rgba(125, 255, 176, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.beacon;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(125, 255, 176, 0.75)';
      ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✓', b.x, b.y - b.radius - 8);
      continue;
    }
    // Unscanned: a glowing ring and a rotating dashed orbit.
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.radius * 2.4);
    g.addColorStop(0, 'rgba(46, 255, 138, 0.35)');
    g.addColorStop(1, 'rgba(46, 255, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.beaconRing;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([6, 8]);
    ctx.lineDashOffset = -world.time * 22;
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // The scan progress arc.
    if (b.scanProgress > 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * b.scanProgress);
      ctx.stroke();
    }
    ctx.fillStyle = '#0b2b1a';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.beacon;
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(b.id), b.x, b.y + 4.5);
  }
}

function drawFuelCells(ctx, world) {
  for (const c of world.fuelCells) {
    if (c.taken) continue;
    const bob = Math.sin(c.bob) * 3;
    const y = c.y + bob;
    ctx.save();
    ctx.translate(c.x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = COLORS.fuelCell;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 157, 245, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c.x, y, 20 + Math.sin(c.bob * 1.4) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAsteroids(ctx, world) {
  for (const a of world.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = COLORS.asteroid;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const r = a.radius * a.bumps[i];
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.asteroidDark;
    ctx.beginPath();
    ctx.arc(-a.radius * 0.25, -a.radius * 0.2, a.radius * 0.22, 0, Math.PI * 2);
    ctx.arc(a.radius * 0.3, a.radius * 0.28, a.radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, ship) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 12;
    const g = ctx.createLinearGradient(0, 12, 0, 12 + flick + 16);
    g.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    g.addColorStop(0.5, 'rgba(255, 140, 40, 0.75)');
    g.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flick + 16);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  // The skiff: a dart with swept wings.
  ctx.fillStyle = COLORS.ship;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(13, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.shipTrim;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(4, 2);
  ctx.lineTo(-4, 2);
  ctx.closePath();
  ctx.fill();
  // Cockpit.
  ctx.fillStyle = '#0a2a44';
  ctx.beginPath();
  ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fe8ff';
  ctx.beginPath();
  ctx.arc(-1, -7, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // A soft shield ring when the hull is low.
  if (ship.hull <= 30) {
    ctx.strokeStyle = `rgba(255, 80, 60, ${0.35 + 0.25 * Math.sin(Date.now() / 180)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.78,
  );
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(0, 0, 10, 0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

/** The distance readout used by the HUD compass. */
export function compassTarget(world, ship) {
  const near = world.beacons.find((b) => !b.scanned);
  if (near) return { x: near.x, y: near.y, label: `BEACON ${near.id}` };
  return { x: world.waystation.x, y: world.waystation.y, label: 'WAYSTATION' };
}

/** True when a point is inside the current camera view. */
export function inView(cam, x, y, margin = 80) {
  return (
    x > cam.x - VIEW.width / 2 - margin &&
    x < cam.x + VIEW.width / 2 + margin &&
    y > cam.y - VIEW.height / 2 - margin &&
    y < cam.y + VIEW.height / 2 + margin
  );
}

export { dist };
