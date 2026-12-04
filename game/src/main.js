// main.js — Ember Reach: boot, game loop, and the rules that make a route a
// decision (fuel, scan range, hull, docking). Title → playing → won / lost.

import { buildWorld, chartableSites, totalSites, WORLD_SIZE } from './world.js';
import { createShip, steerShip, keepShipInWorld, collideWithRocks } from './ship.js';
import { createInput, bindInput, consumePress } from './input.js';
import { createAudio, unlockAudio, playScanPing, playDiscovery, playDock, playAlarm, playThud, playCoin, setThrustHum } from './audio.js';
import { createLog, addLogEntry } from './log.js';
import { renderGame, VIEW_W, VIEW_H } from './render.js';
import { stageShot } from './shots.js';

const SCAN_RANGE = 320;
const SCAN_SECONDS = 2.5;
const FUEL_THRUST_PER_SEC = 3.2;
const FUEL_BOOST_PER_SEC = 7.5;
const FUEL_IDLE_PER_SEC = 0.25;
const REFUEL_COST = 40;
const REFUEL_AMOUNT = 45;

export function createGame(seed) {
  const world = buildWorld(seed);
  const game = {
    world,
    seed,
    ship: createShip(world.station.x - 170, world.station.y + 90),
    input: createInput(),
    audio: createAudio(),
    log: createLog(),
    state: { fuel: 100, hull: 100, data: 0, credits: 0, timeSec: 0 },
    mode: 'title',
    scanTarget: null,
    prompt: null,
    hint: 'Fly to a planet — hold E in range to scan it',
    lostReason: null,
    finalTime: null,
    score: 0,
    time: 0,
    lowFuelWarned: false,
    frozen: false,
  };
  return game;
}

function nearestScannable(game) {
  const { ship, world } = game;
  let best = null;
  let bestDist = SCAN_RANGE;
  for (const site of chartableSites(world)) {
    if (site.charted) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return best;
}

function nearestFuelCache(game) {
  const { ship, world } = game;
  for (const cache of world.fuelCaches) {
    if (cache.charges <= 0) continue;
    const d = Math.hypot(cache.x - ship.x, cache.y - ship.y);
    if (d < cache.radius + 60) return cache;
  }
  return null;
}

function nearStation(game) {
  const { ship, world } = game;
  return Math.hypot(world.station.x - ship.x, world.station.y - ship.y) < 190;
}

function finishScan(game, site) {
  site.charted = true;
  site.scanProgress = 0;
  game.state.data += site.data;
  game.state.credits += Math.round(site.data / 4);
  addLogEntry(game.log, game.state.timeSec, `Charted ${site.name} — ${site.kind.toLowerCase()}, +${site.data} data`, 'discovery');
  playDiscovery(game.audio);
  const done = chartableSites(game.world).every((t) => t.charted);
  if (done) {
    game.hint = 'Sector fully charted — dock at Meridian Station to finish!';
    addLogEntry(game.log, game.state.timeSec, 'All sites charted — return to Meridian Station', 'info');
  } else {
    game.hint = 'Charted! Find the next world on the sector map';
  }
}

function dockAtStation(game) {
  const s = game.state;
  game.ship.docked = true;
  game.ship.vx = 0;
  game.ship.vy = 0;
  game.ship.waypoint = null;
  playDock(game.audio);
  const done = chartableSites(game.world).every((t) => t.charted);
  if (done) {
    const mm = String(Math.floor(s.timeSec / 60)).padStart(2, '0');
    const ss = String(Math.floor(s.timeSec % 60)).padStart(2, '0');
    game.finalTime = `${mm}:${ss}`;
    game.score = s.data + s.credits + Math.round(s.hull) * 2 + Math.max(0, 1200 - Math.floor(s.timeSec));
    game.mode = 'won';
    addLogEntry(game.log, s.timeSec, 'Docked at Meridian Station — survey complete', 'discovery');
  } else {
    const left = totalSites(game.world) - chartableSites(game.world).filter((t) => t.charted).length;
    game.hint = `Docked — ${left} site${left === 1 ? '' : 's'} still uncharted. F refuel · C sell data`;
    addLogEntry(game.log, s.timeSec, 'Docked at Meridian Station', 'info');
  }
}

function updateGame(game, dt) {
  const s = game.state;
  const input = game.input;
  if (game.mode !== 'playing' || game.frozen) return;

  s.timeSec += dt;
  game.time += dt;

  // Fuel: thrusting burns it, boosting burns it fast, idling sips it.
  let burn = FUEL_IDLE_PER_SEC;
  if (game.ship.thrusting) burn += FUEL_THRUST_PER_SEC;
  if (game.ship.boosting) burn += FUEL_BOOST_PER_SEC;
  s.fuel = Math.max(0, s.fuel - burn * dt);
  if (s.fuel < 25 && !game.lowFuelWarned) {
    game.lowFuelWarned = true;
    playAlarm(game.audio);
    addLogEntry(game.log, s.timeSec, 'WARNING — fuel below 25%. Find a cache or head home.', 'warn');
  } else if (s.fuel >= 25) {
    game.lowFuelWarned = false;
  }
  if (s.fuel <= 0) {
    game.mode = 'lost';
    game.lostReason = 'fuel';
    setThrustHum(game.audio, false);
    return;
  }

  steerShip(game.ship, input, dt);
  keepShipInWorld(game.ship, WORLD_SIZE);
  setThrustHum(game.audio, game.ship.thrusting);

  // Rock collisions hurt the hull.
  for (const belt of game.world.belts) {
    const rock = collideWithRocks(game.ship, belt.rocks, game.time);
    if (rock) {
      s.hull = Math.max(0, s.hull - 9);
      playThud(game.audio);
      addLogEntry(game.log, s.timeSec, `Rock strike! Hull down to ${Math.ceil(s.hull)}%`, 'warn');
      if (s.hull <= 0) {
        game.mode = 'lost';
        game.lostReason = 'hull';
        setThrustHum(game.audio, false);
        return;
      }
      break;
    }
  }

  // Scanning: hold E near an uncharted world or anomaly.
  const target = nearestScannable(game);
  game.scanTarget = target;
  if (target && input.scanHeld) {
    if (target.scanProgress === 0) playScanPing(game.audio);
    target.scanProgress += dt / SCAN_SECONDS;
    if (target.scanProgress >= 1) finishScan(game, target);
  } else if (target) {
    target.scanProgress = Math.max(0, target.scanProgress - dt * 0.5);
  }

  // Station services, on key press while docked close.
  const station = game.world.station;
  const distStation = Math.hypot(station.x - game.ship.x, station.y - game.ship.y);
  const cache = nearestFuelCache(game);
  if (distStation < 190) {
    if (consumePress(input, 'KeyF')) {
      if (s.credits >= REFUEL_COST && s.fuel < 100) {
        s.credits -= REFUEL_COST;
        s.fuel = Math.min(100, s.fuel + REFUEL_AMOUNT);
        playCoin(game.audio);
        addLogEntry(game.log, s.timeSec, `Refuelled at Meridian — ${REFUEL_AMOUNT} fuel for ${REFUEL_COST} credits`, 'info');
      } else if (s.fuel >= 100) {
        game.hint = 'Tanks already full';
      } else {
        game.hint = `Need ${REFUEL_COST} credits to refuel — sell data with C`;
      }
    }
    if (consumePress(input, 'KeyC')) {
      if (s.data > 0) {
        const earned = s.data * 2;
        s.credits += earned;
        addLogEntry(game.log, s.timeSec, `Sold ${s.data} survey data for ${earned} credits`, 'info');
        s.data = 0;
        playCoin(game.audio);
      } else {
        game.hint = 'No survey data to sell yet — go scan a world';
      }
    }
    if (consumePress(input, 'KeyE') && !target) dockAtStation(game);
    game.prompt = 'At Meridian Station — F refuel · C sell data · E dock';
  } else if (cache) {
    game.prompt = `Fuel Cache ${cache.charges} charge${cache.charges === 1 ? '' : 's'} — press F to tap it`;
    if (consumePress(input, 'KeyF')) {
      cache.charges -= 1;
      s.fuel = Math.min(100, s.fuel + 50);
      playCoin(game.audio);
      addLogEntry(game.log, s.timeSec, `Tapped ${cache.name} — +50 fuel`, 'info');
    }
  } else if (target) {
    game.prompt = `Hold E — scanning ${target.name}`;
  } else {
    game.prompt = null;
  }

  // Clicked a waypoint: convert the screen click to world coordinates.
  if (input.clicked) {
    const click = input.clicked;
    input.clicked = null;
    const camX = Math.max(VIEW_W / 2, Math.min(WORLD_SIZE - VIEW_W / 2, game.ship.x));
    const camY = Math.max(VIEW_H / 2, Math.min(WORLD_SIZE - VIEW_H / 2, game.ship.y));
    const wx = click.screenX - VIEW_W / 2 + camX;
    const wy = click.screenY - VIEW_H / 2 + camY;
    game.ship.waypoint = { x: wx, y: wy };
  }

  if (consumePress(input, 'KeyP')) game.mode = 'paused';
  if (consumePress(input, 'KeyM')) {
    game.audio.muted = !game.audio.muted;
    setThrustHum(game.audio, false);
  }
}

function restartGame(game) {
  const fresh = createGame(game.seed);
  Object.keys(game).forEach((k) => delete game[k]);
  Object.assign(game, fresh);
  game.mode = 'title';
}

export function bootGame(canvas) {
  window.__emberErrors = [];
  window.addEventListener('error', (event) => {
    window.__emberErrors.push(String(event.message || event.error));
  });
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || '20261204');
  const shot = params.get('shot');
  const game = createGame(seed);
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  bindInput(game.input, canvas, () => unlockAudio(game.audio));
  canvas.addEventListener('mousedown', () => {
    unlockAudio(game.audio);
    if (game.mode === 'title') {
      game.mode = 'playing';
      addLogEntry(game.log, 0, 'Left Meridian Station — survey begun', 'info');
    }
  });

  if (shot) {
    stageShot(game, shot);
    game.frozen = shot !== 'start' ? true : false;
    if (shot === 'start') game.mode = 'title';
  }
  // Exposed for automated play-testing; the game never reads it.
  window.__emberReach = game;

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (consumePress(game.input, 'KeyR') && game.mode !== 'title') restartGame(game);
    if (game.mode === 'paused' && consumePress(game.input, 'KeyP')) game.mode = 'playing';
    updateGame(game, dt);
    renderGame(ctx, game, now / 1000);
    const status = document.getElementById('status');
    if (status) {
      status.textContent = `Ember Reach — mode ${game.mode}, fuel ${Math.ceil(game.state.fuel)}, data ${game.state.data}, charted ${chartableSites(game.world).filter((t) => t.charted).length} of ${totalSites(game.world)}`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}
