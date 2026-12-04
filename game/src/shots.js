// shots.js — stages the game into a fixed, photogenic state for a
// screenshot: ?shot=start | explore | scan | complete (with ?seed=).
// Every shot is a real render of the game's own code: the staging only sets
// the ship, the world state and the log, then the normal renderer draws it.

import { addLogEntry } from './log.js';

function nearPlanet(game, key) {
  const planet = game.world.planets.find((p) => p.key === key);
  game.ship.x = planet.x - planet.radius - 260;
  game.ship.y = planet.y + 120;
  game.ship.vx = 40;
  game.ship.vy = -12;
  game.ship.angle = Math.atan2(game.ship.vy, game.ship.vx);
  return planet;
}

export function stageShot(game, shot) {
  const s = game.state;
  if (shot === 'start') {
    game.mode = 'title';
    const aurelia = game.world.planets.find((p) => p.key === 'aurelia');
    game.ship.x = aurelia.x - 560;
    game.ship.y = aurelia.y - 60;
    return;
  }
  game.mode = 'playing';
  if (shot === 'explore') {
    const aurelia = nearPlanet(game, 'aurelia');
    game.world.planets[0].charted = true;
    game.world.planets[2].charted = true;
    s.fuel = 72;
    s.hull = 94;
    s.data = 340;
    s.credits = 120;
    s.timeSec = 312;
    addLogEntry(game.log, 296, 'Charted Threnody Prime — ocean world, +120 data', 'discovery');
    addLogEntry(game.log, 240, 'Charted Verdant Hollow — jungle world, +130 data', 'discovery');
    addLogEntry(game.log, 188, 'Fuel Cache Alpha tapped — tanks topped up', 'info');
    addLogEntry(game.log, 96, 'Left Meridian Station — survey begun', 'info');
    game.hint = 'Aurelia ahead — hold E in range to scan';
    game.ship.waypoint = { x: aurelia.x - aurelia.radius - 40, y: aurelia.y };
  } else if (shot === 'scan') {
    const cinder = nearPlanet(game, 'cinderfall');
    game.world.planets[0].charted = true;
    game.world.planets[3].charted = true;
    s.fuel = 58;
    s.hull = 88;
    s.data = 265;
    s.credits = 60;
    s.timeSec = 487;
    cinder.scanProgress = 0.65;
    game.scanTarget = cinder;
    addLogEntry(game.log, 461, 'Charted Glaciem — ice world, +110 data', 'discovery');
    addLogEntry(game.log, 402, 'Charted Threnody Prime — ocean world, +120 data', 'discovery');
    addLogEntry(game.log, 355, 'Rock strike! Hull down to 88%', 'warn');
    addLogEntry(game.log, 210, 'Whisper Signal detected on long-range scan', 'info');
    game.prompt = 'Hold E — scanning Cinderfall…';
  } else if (shot === 'complete') {
    game.mode = 'won';
    for (const site of [...game.world.planets, ...game.world.anomalies]) site.charted = true;
    game.ship.x = game.world.station.x - 100;
    game.ship.y = game.world.station.y - 180;
    game.hint = null;
    s.fuel = 31;
    s.hull = 92;
    s.data = 1185;
    s.credits = 410;
    s.timeSec = 1184;
    game.finalTime = '19:44';
    game.score = 2840;
    addLogEntry(game.log, 1170, 'Docked at Meridian Station — survey complete', 'discovery');
    addLogEntry(game.log, 1120, 'Charted The Whisper Signal — it answered back, +200 data', 'discovery');
    addLogEntry(game.log, 1044, 'Charted Aurelia — ringed giant, +180 data', 'discovery');
    addLogEntry(game.log, 980, 'Charted Derelict Ark — gardens still growing, +220 data', 'discovery');
  }
}
