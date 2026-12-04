// render.js — every pixel of Ember Reach: the sector, the skiff, the HUD
// (fuel, hull, data, credits, time, progress), the minimap, the discovery
// log, and the title / pause / win / loss screens. All canvas, no images.

import { WORLD_SIZE, chartableSites } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(8, 14, 28, 0.72)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = Math.max(0, Math.min(1, frac)) * (w - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, inner, h - 4, 4);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.fillStyle = '#dfeaff';
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(2, 6, 16, 0.75)';
  ctx.strokeText(label, x + 8, y + h / 2 + 0.5);
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.strokeText(text, x + w - 8, y + h / 2 + 0.5);
  ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
}

function planetSurface(ctx, planet, time) {
  const { x, y, radius: r, color, seedOffset } = planet;
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  grad.addColorStop(0, planet.glow);
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, '#0a0d18');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands and speckles, seeded per planet so they never move.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const yy = y - r + ((seedOffset + i * 47) % (r * 2));
    ctx.fillRect(x - r, yy, r * 2, 3 + ((i * 7) % 9));
  }
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#000000';
  for (let i = 0; i < 7; i++) {
    const px = x + Math.sin(seedOffset + i * 1.7) * r * 0.7;
    const py = y + Math.cos(seedOffset + i * 2.3) * r * 0.7;
    ctx.beginPath();
    ctx.arc(px, py, 4 + ((i * 5) % 12), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Atmosphere rim.
  ctx.strokeStyle = planet.glow;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  if (planet.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(232, 194, 104, 0.75)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (planet.moons > 0) {
    for (let m = 0; m < planet.moons; m++) {
      const a = time * 0.12 * (m + 1) + seedOffset;
      const mx = x + Math.cos(a) * (r + 34 + m * 22);
      const my = y + Math.sin(a) * (r + 34 + m * 22);
      ctx.fillStyle = '#c8d4e0';
      ctx.beginPath();
      ctx.arc(mx, my, 7 - m * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Charted marker.
  if (planet.charted) {
    ctx.fillStyle = '#7dff9a';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ CHARTED', x, y - r - 14);
  }
  ctx.fillStyle = '#eaf3ff';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name.toUpperCase(), x, y + r + 22);
  ctx.fillStyle = 'rgba(190, 215, 255, 0.8)';
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(planet.kind, x, y + r + 39);
}

function drawAnomaly(ctx, site, time) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 2 + site.pulse);
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.35 * pulse;
  ctx.strokeStyle = site.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius + 14 + 8 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  const grad = ctx.createRadialGradient(site.x, site.y, 2, site.x, site.y, site.radius);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.4, site.color);
  grad.addColorStop(1, 'rgba(10, 10, 30, 0.9)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.charted ? '✓ CHARTED' : '◆ ANOMALY', site.x, site.y - site.radius - 12);
  ctx.fillStyle = '#eaf3ff';
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(site.name.toUpperCase(), site.x, site.y + site.radius + 20);
  ctx.restore();
}

function drawStation(ctx, station, time) {
  const { x, y } = station;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 0.2) * 0.05);
  ctx.fillStyle = '#8fa8c8';
  ctx.fillRect(-46, -10, 92, 20);
  ctx.fillStyle = '#c7d6ea';
  ctx.fillRect(-14, -30, 28, 60);
  ctx.fillStyle = '#e8f2ff';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  for (const wx of [-34, 34]) {
    ctx.fillRect(wx - 4, -4, 8, 8);
  }
  ctx.restore();
  ctx.fillStyle = '#eaf3ff';
  ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN STATION', x, y + 52);
  ctx.fillStyle = 'rgba(190, 215, 255, 0.8)';
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Home · dock here to finish · F refuel · C sell data', x, y + 69);
}

function drawFuelCache(ctx, cache) {
  ctx.save();
  ctx.translate(cache.x, cache.y);
  ctx.strokeStyle = cache.charges > 0 ? '#ffd76a' : '#5a6a80';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, cache.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = cache.charges > 0 ? '#ffd76a' : '#5a6a80';
  ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⛽', 0, 1);
  ctx.textBaseline = 'alphabetic';
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#eaf3ff';
  ctx.fillText(cache.charges > 0 ? `${cache.name} · ${cache.charges} left` : `${cache.name} · empty`, 0, cache.radius + 18);
  ctx.restore();
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle);
  ctx.fillStyle = '#6d5a4a';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rr = rock.radius * (0.75 + ((i * 37) % 10) / 28);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 180, 0.25)';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.25, -rock.radius * 0.3, rock.radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 42) * 5 + (ship.boosting ? 10 : 0);
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flick + 16);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.5, '#ff9a3d');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flick + 14);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a slim survey skiff with a gold stripe and a glass dome.
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(11, 8);
  ctx.lineTo(7, 14);
  ctx.lineTo(-7, 14);
  ctx.lineTo(-11, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b6cb0';
  ctx.fillRect(-11, 2, 22, 4);
  ctx.fillStyle = '#7fd0f2';
  ctx.beginPath();
  ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 208, 242, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawScanRing(ctx, target, progress) {
  const sweep = progress * Math.PI * 2;
  const ringR = target.radius + 56;
  ctx.save();
  ctx.strokeStyle = '#7dff9a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(target.x, target.y, ringR, -Math.PI / 2, -Math.PI / 2 + sweep);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125, 255, 154, 0.3)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(target.x, target.y, ringR, -Math.PI / 2 + sweep, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#7dff9a';
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING… ${Math.round(progress * 100)}%`, target.x, target.y - target.radius - 66);
  ctx.restore();
}

function drawWaypoint(ctx, ship) {
  if (!ship.waypoint) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(127, 208, 242, 0.8)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.waypoint.x, ship.waypoint.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#7fd0f2';
  ctx.beginPath();
  ctx.arc(ship.waypoint.x, ship.waypoint.y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, world, ship) {
  const size = 168;
  const x0 = VIEW_W - size - 16;
  const y0 = 16;
  const scale = size / WORLD_SIZE;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  roundRect(ctx, x0, y0, size, size + 20, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.4)';
  ctx.lineWidth = 1;
  roundRect(ctx, x0, y0, size, size + 20, 8);
  ctx.stroke();
  ctx.fillStyle = '#dfeaff';
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x0 + 10, y0 + 14);
  const mapX = (wx) => x0 + wx * scale;
  const mapY = (wy) => y0 + 22 + wy * scale;
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(mapX(world.station.x) - 3, mapY(world.station.y) - 3, 6, 6);
  for (const p of world.planets) {
    ctx.fillStyle = p.charted ? '#7dff9a' : p.color;
    ctx.beginPath();
    ctx.arc(mapX(p.x), mapY(p.y), p.charted ? 4 : 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of world.anomalies) {
    ctx.fillStyle = a.charted ? '#7dff9a' : '#c77dff';
    ctx.beginPath();
    ctx.arc(mapX(a.x), mapY(a.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  const sx = mapX(ship.x);
  const sy = mapY(ship.y);
  ctx.beginPath();
  ctx.moveTo(sx, sy - 6);
  ctx.lineTo(sx + 5, sy + 5);
  ctx.lineTo(sx - 5, sy + 5);
  ctx.closePath();
  ctx.fill();
}

function drawLogPanel(ctx, log, now) {
  const w = 340;
  const h = 158;
  const x = 16;
  const y = VIEW_H - h - 16;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.78)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.fillStyle = '#9fc3ff';
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('▸ DISCOVERY LOG', x + 12, y + 16);
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  const entries = log.entries.slice(0, 5);
  if (entries.length === 0) {
    ctx.fillStyle = 'rgba(200, 220, 255, 0.65)';
    ctx.fillText('No discoveries yet — fly close and hold E to scan.', x + 12, y + 40);
  }
  entries.forEach((entry, i) => {
    const ey = y + 38 + i * 23;
    ctx.fillStyle = entry.kind === 'discovery' ? '#7dff9a' : entry.kind === 'warn' ? '#ffb35c' : 'rgba(200, 220, 255, 0.85)';
    ctx.fillText(entry.time, x + 12, ey);
    ctx.fillStyle = entry.kind === 'discovery' ? '#eafff0' : 'rgba(220, 232, 255, 0.9)';
    ctx.fillText(entry.text, x + 56, ey, w - 68);
  });
}

function drawTopHud(ctx, game) {
  const s = game.state;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, 52);
  ctx.fillStyle = '#eaf3ff';
  ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER REACH', 16, 20);
  ctx.fillStyle = '#9fc3ff';
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SS Wayfinder · survey skiff', 16, 38);

  drawBar(ctx, 210, 10, 190, 16, s.fuel / 100, s.fuel < 25 ? '#ff6a5c' : '#ffb35c', 'FUEL', `${Math.ceil(s.fuel)}`);
  drawBar(ctx, 210, 30, 190, 16, s.hull / 100, s.hull < 30 ? '#ff6a5c' : '#7fd0f2', 'HULL', `${Math.ceil(s.hull)}`);
  drawBar(ctx, 420, 10, 170, 16, s.data / 1000, '#7dff9a', 'DATA', `${s.data}`);
  drawBar(ctx, 420, 30, 170, 16, s.credits / 400, '#ffd76a', 'CREDITS', `${s.credits} ⬡`);

  ctx.fillStyle = '#dfeaff';
  ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  const mm = String(Math.floor(s.timeSec / 60)).padStart(2, '0');
  const ss = String(Math.floor(s.timeSec % 60)).padStart(2, '0');
  ctx.fillText(`TIME ${mm}:${ss}`, 612, 20);
  const charted = chartableSites(game.world).filter((t) => t.charted).length;
  const total = chartableSites(game.world).length;
  ctx.fillStyle = charted === total ? '#7dff9a' : '#dfeaff';
  ctx.fillText(`CHARTED ${charted}/${total}`, 612, 40);
  if (game.hint && game.mode === 'playing') {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(game.hint, VIEW_W - 200, 40);
  }
}

function drawCenterCard(ctx, title, lines, accent) {
  const w = 560;
  const h = 92 + lines.length * 26;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 40;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, y + 52);
  ctx.fillStyle = '#eaf3ff';
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, VIEW_W / 2, y + 88 + i * 26);
  });
}

export function renderGame(ctx, game, time) {
  const { world, ship } = game;
  const camX = Math.max(VIEW_W / 2, Math.min(WORLD_SIZE - VIEW_W / 2, ship.x));
  const camY = Math.max(VIEW_H / 2, Math.min(WORLD_SIZE - VIEW_H / 2, ship.y));
  const ox = VIEW_W / 2 - camX;
  const oy = VIEW_H / 2 - camY;

  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.translate(ox, oy);

  // Nebulae, far behind everything.
  for (const neb of world.nebulae) {
    const grad = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.radius);
    grad.addColorStop(0, neb.color);
    grad.addColorStop(1, 'rgba(4, 6, 15, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stars with a little parallax per layer.
  for (const star of world.stars) {
    const px = star.x * (0.92 + star.layer * 0.04);
    const py = star.y * (0.92 + star.layer * 0.04);
    ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(time * 0.7 + star.twinkle));
    ctx.fillStyle = star.layer === 2 ? '#cfe4ff' : '#ffffff';
    ctx.fillRect(px, py, star.size, star.size);
  }
  ctx.globalAlpha = 1;

  for (const belt of world.belts) {
    for (const rock of belt.rocks) drawRock(ctx, rock);
  }
  for (const cache of world.fuelCaches) drawFuelCache(ctx, cache);
  drawStation(ctx, world.station, time);
  for (const planet of world.planets) planetSurface(ctx, planet, time);
  for (const site of world.anomalies) drawAnomaly(ctx, site, time);
  if (game.scanTarget && game.scanTarget.scanProgress > 0 && !game.scanTarget.charted) {
    drawScanRing(ctx, game.scanTarget, game.scanTarget.scanProgress);
  }
  drawWaypoint(ctx, ship);
  drawShip(ctx, ship, time);

  ctx.restore();

  // Screen-space overlays.
  drawTopHud(ctx, game);
  drawMinimap(ctx, world, ship);
  drawLogPanel(ctx, game.log, time);

  // Context prompt near the bottom centre.
  if (game.prompt) {
    ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
    const pw = ctx.measureText(game.prompt).width + 28;
    roundRect(ctx, (VIEW_W - pw) / 2, VIEW_H - 40, pw, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.prompt, VIEW_W / 2, VIEW_H - 22);
  }

  if (game.mode === 'title') {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.8)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 58px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER REACH', VIEW_W / 2, 168);
    ctx.fillStyle = '#9fc3ff';
    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Chart the sector. Mind your fuel. Come home.', VIEW_W / 2, 206);
    ctx.fillStyle = '#eaf3ff';
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    const lines = [
      'Pilot the survey skiff SS Wayfinder across the Ember Reach.',
      'Chart all 6 planets and 3 anomalies, then dock at Meridian Station.',
      '',
      'WASD / arrows — thrust    ·    Shift — boost (burns fuel fast)',
      'Click — autopilot waypoint    ·    Hold E — scan a world    ·    F — refuel, C — sell data at the station',
      'P — pause    ·    M — mute    ·    R — restart',
      '',
      'Fuel is life: thrusting burns it, and the caches out there hold a little more.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 258 + i * 28));
    ctx.fillStyle = '#7dff9a';
    ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('— CLICK TO LAUNCH —', VIEW_W / 2, 258 + lines.length * 28 + 26);
  } else if (game.mode === 'paused') {
    drawCenterCard(ctx, 'PAUSED', ['Press P to keep flying.', 'Your fuel waits for no one — except now.'], '#9fc3ff');
  } else if (game.mode === 'won') {
    drawCenterCard(ctx, 'SECTOR CHARTED', [
      `Survey data ${game.state.data} · Credits ${game.state.credits} · Hull ${Math.ceil(game.state.hull)}% left`,
      `Mission time ${game.finalTime} · Score ${game.score}`,
      'Meridian Station sends its thanks, Cartographer.',
      'Press R to fly the sector again.',
    ], '#7dff9a');
  } else if (game.mode === 'lost') {
    drawCenterCard(ctx, game.lostReason === 'fuel' ? 'OUT OF FUEL' : 'HULL BREACH', [
      game.lostReason === 'fuel'
        ? 'The skiff drifts silent among the stars. A rescue tug is on its way.'
        : 'The rocks won this round. The skiff limps home on emergency power.',
      `Survey data kept: ${game.state.data} · Charted ${chartableSites(game.world).filter((t) => t.charted).length}/${chartableSites(game.world).length}`,
      'Press R to try the sector again.',
    ], '#ff6a5c');
  }
}
