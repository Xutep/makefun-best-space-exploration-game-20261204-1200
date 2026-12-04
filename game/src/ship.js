// ship.js — the survey skiff SS Wayfinder: thrust with drift, autopilot to a
// clicked waypoint, hull damage on rock hits, and docking at the station.

export const SHIP_RADIUS = 16;

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
    boosting: false,
    waypoint: null,
    docked: false,
    invulnerableUntil: 0,
  };
}

export function steerShip(ship, input, dt) {
  const ACCEL = 240;
  const BOOST_MULT = 1.9;
  const DRAG = 0.35;
  let ax = 0;
  let ay = 0;
  ship.thrusting = false;
  ship.boosting = false;

  if (input.up) { ay -= 1; ship.thrusting = true; }
  if (input.down) { ay += 1; ship.thrusting = true; }
  if (input.left) { ax -= 1; ship.thrusting = true; }
  if (input.right) { ax += 1; ship.thrusting = true; }
  if (ship.thrusting && input.boost) ship.boosting = true;

  // Autopilot: steer toward the clicked waypoint when no key is held.
  if (!ship.thrusting && ship.waypoint) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) {
      ship.waypoint = null;
    } else {
      const power = Math.min(1, dist / 220);
      ax = (dx / dist) * power;
      ay = (dy / dist) * power;
      ship.thrusting = true;
    }
  }

  if (ship.thrusting) {
    const len = Math.hypot(ax, ay) || 1;
    const accel = ACCEL * (ship.boosting ? BOOST_MULT : 1);
    ship.vx += (ax / len) * accel * dt;
    ship.vy += (ay / len) * accel * dt;
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }

  // Gentle drag so the skiff drifts instead of sliding forever.
  const drag = Math.exp(-DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  // Soft speed cap.
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = ship.boosting ? 420 : 260;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
}

export function keepShipInWorld(ship, size) {
  const margin = 60;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > size - margin) { ship.x = size - margin; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > size - margin) { ship.y = size - margin; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

// Returns the rock hit, if any, and bounces the ship off it.
export function collideWithRocks(ship, rocks, now) {
  if (now < ship.invulnerableUntil) return null;
  for (const rock of rocks) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const min = rock.radius + SHIP_RADIUS;
    if (dist < min && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.7 * into * nx;
        ship.vy -= 1.7 * into * ny;
      }
      ship.invulnerableUntil = now + 0.8;
      return rock;
    }
  }
  return null;
}
