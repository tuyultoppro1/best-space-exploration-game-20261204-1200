// Starfall Survey — world state: the ship, the survey sites, the discovery
// log, and the rules that move a run from launch to victory or stranding.
// Pure state + rules; rendering lives in render.js, input in input.js.
import {
  WORLD_WIDTH, WORLD_HEIGHT, STAR, HOME, SHIP, SITES, QUOTAS, SITES_TO_WIN,
} from './config.js';
import { mulberry32, range } from './random.js';

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createWorld(seed) {
  const random = mulberry32(seed);
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: range(random, 0, WORLD_WIDTH),
      y: range(random, 0, WORLD_HEIGHT),
      r: range(random, 0.6, 2.2),
      twinkle: range(random, 0, Math.PI * 2),
      tint: random(),
    });
  }
  const nebulae = [];
  const nebulaColors = ['#3b2a6e', '#123a5c', '#5c2a4a', '#1d4a3a'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: range(random, 100, WORLD_WIDTH - 100),
      y: range(random, 100, WORLD_HEIGHT - 100),
      r: range(random, 180, 420),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  const asteroids = [];
  for (let i = 0; i < 26; i++) {
    const angle = range(random, 0, Math.PI * 2);
    const dist = range(random, 10, 68);
    asteroids.push({
      x: 420 + Math.cos(angle) * dist,
      y: 1250 + Math.sin(angle) * dist,
      r: range(random, 4, 13),
      spin: range(random, -0.6, 0.6),
      phase: range(random, 0, Math.PI * 2),
    });
  }
  return {
    seed,
    stars,
    nebulae,
    asteroids,
    phase: 'title', // title | playing | victory | stranded
    time: 0,
    fuel: SHIP.fuelMax,
    credits: 0,
    cargo: { helium3: 0, titanium: 0, xenocrystal: 0 },
    sites: SITES.map((s) => ({ ...s, surveyed: false, scanProgress: 0 })),
    ship: {
      x: HOME.x + 90, y: HOME.y + 40, vx: 0, vy: 0,
      angle: -Math.PI / 2, thrusting: false,
    },
    destination: null,
    scanning: null, // site id currently being scanned, or null
    refuelling: false,
    log: [],
    message: '',
    messageTimer: 0,
    scanFlash: 0,
    camera: { x: 1200, y: 800, zoom: 0.46 },
  };
}

export function addLog(world, text) {
  world.log.push({ t: formatClock(world.time), text });
  if (world.log.length > 40) world.log.shift();
}

export function announce(world, text) {
  world.message = text;
  world.messageTimer = 3.2;
}

export function nearestSiteInRange(world) {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    const d = Math.hypot(world.ship.x - site.x, world.ship.y - site.y) - site.radius;
    if (d < SHIP.scanRange && d < bestDist && !site.surveyed) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}

export function nearHome(world) {
  return Math.hypot(world.ship.x - HOME.x, world.ship.y - HOME.y) < HOME.radius + SHIP.dockRange;
}

export function surveyedCount(world) {
  return world.sites.filter((s) => s.surveyed).length;
}

export function quotasMet(world) {
  return (
    world.cargo.helium3 >= QUOTAS.helium3 &&
    world.cargo.titanium >= QUOTAS.titanium &&
    world.cargo.xenocrystal >= QUOTAS.xenocrystal
  );
}

export function checkVictory(world) {
  if (world.phase !== 'playing') return;
  if (surveyedCount(world) >= SITES_TO_WIN && quotasMet(world)) {
    world.phase = 'victory';
    addLog(world, 'MISSION COMPLETE — Velora catalogued, quotas filled.');
    announce(world, 'MISSION COMPLETE');
  }
}

function completeSurvey(world, site) {
  site.surveyed = true;
  site.scanProgress = 0;
  world.scanning = null;
  world.cargo[site.resource] += site.yieldAmount;
  world.credits += site.credits;
  world.fuel = Math.max(0, world.fuel - SHIP.scanFuelCost);
  world.scanFlash = 1;
  const label = site.resource === 'helium3' ? 'Helium-3' : site.resource === 'titanium' ? 'Titanium' : 'Xenocrystal';
  addLog(world, `SURVEYED ${site.name} — +${site.yieldAmount} ${label}, +${site.credits} cr.`);
  announce(world, `${site.name} surveyed! +${site.yieldAmount} ${label}`);
  checkVictory(world);
}

function strandShip(world) {
  if (world.phase !== 'playing') return;
  world.phase = 'stranded';
  world.scanning = null;
  world.destination = null;
  addLog(world, 'FUEL EMPTY — the Kestrel-II drifts dead in the dark.');
  announce(world, 'OUT OF FUEL');
}

// Advance the simulation by dt seconds. `controls` carries the current input:
// { up, down, left, right, scan, dock, mouseX, mouseY, click }.
export function updateWorld(world, dt, controls) {
  if (world.phase !== 'playing') return;
  world.time += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.scanFlash > 0) world.scanFlash = Math.max(0, world.scanFlash - dt * 1.4);

  const ship = world.ship;
  let ax = 0;
  let ay = 0;
  if (controls.up) ay -= 1;
  if (controls.down) ay += 1;
  if (controls.left) ax -= 1;
  if (controls.right) ax += 1;

  if (controls.click) {
    world.destination = { x: controls.mouseX, y: controls.mouseY };
    announce(world, 'Course set — autopilot engaged.');
  }

  // Autopilot steers toward the clicked destination when no manual thrust.
  // It aims at a desired velocity that shrinks as the ship closes in, so it
  // brakes into the destination instead of zooming past it on momentum. If
  // the straight line would clip Velora's corona, it steers around the star
  // on the side the ship is already on, so a click across the star never
  // stalls.
  if (world.destination && ax === 0 && ay === 0) {
    const dx = world.destination.x - ship.x;
    const dy = world.destination.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < 26 && speed < 60) {
      world.destination = null;
      ship.vx *= 0.5;
      ship.vy *= 0.5;
    } else {
      let ux = dx / dist;
      let uy = dy / dist;
      const toStarX = STAR.x - ship.x;
      const toStarY = STAR.y - ship.y;
      const along = toStarX * ux + toStarY * uy;
      const closestX = ship.x + ux * Math.max(0, Math.min(dist, along));
      const closestY = ship.y + uy * Math.max(0, Math.min(dist, along));
      const clearance = Math.hypot(STAR.x - closestX, STAR.y - closestY);
      if (along > 0 && along < dist && clearance < STAR.radius + 70) {
        const side = (ux * toStarY - uy * toStarX) >= 0 ? 1 : -1;
        const ox = ux;
        const oy = uy;
        ux = ox + -oy * side * 1.4;
        uy = oy + ox * side * 1.4;
        const ul = Math.hypot(ux, uy);
        ux /= ul;
        uy /= ul;
      }
      const desiredSpeed = Math.min(SHIP.maxSpeed, dist * 1.1);
      const steerX = ux * desiredSpeed - ship.vx;
      const steerY = uy * desiredSpeed - ship.vy;
      const steerLen = Math.hypot(steerX, steerY);
      if (steerLen > 1) {
        ax = steerX / steerLen;
        ay = steerY / steerLen;
      }
    }
  }

  const thrusting = ax !== 0 || ay !== 0;
  if (thrusting) {
    const len = Math.hypot(ax, ay);
    ship.vx += (ax / len) * SHIP.accel * dt;
    ship.vy += (ay / len) * SHIP.accel * dt;
    ship.angle = Math.atan2(ship.vy, ship.vx);
    world.fuel = Math.max(0, world.fuel - SHIP.thrustDrain * dt);
  }
  ship.thrusting = thrusting;

  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(WORLD_WIDTH - 40, ship.x));
  ship.y = Math.max(40, Math.min(WORLD_HEIGHT - 40, ship.y));

  // Keep the ship out of the star's corona.
  const starDist = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  if (starDist < STAR.radius + 26) {
    const push = (STAR.radius + 26 - starDist) / Math.max(starDist, 1);
    ship.x += (ship.x - STAR.x) * push;
    ship.y += (ship.y - STAR.y) * push;
    ship.vx *= 0.5;
    ship.vy *= 0.5;
  }

  // Survey scan: hold E or the SCAN button while inside a site's scan ring.
  const site = nearestSiteInRange(world);
  if (controls.scan && site) {
    world.scanning = site.id;
    site.scanProgress = Math.min(1, site.scanProgress + dt / 1.6);
    if (site.scanProgress >= 1) completeSurvey(world, site);
  } else if (world.scanning) {
    const current = world.sites.find((s) => s.id === world.scanning);
    if (current) current.scanProgress = Math.max(0, current.scanProgress - dt * 0.5);
    world.scanning = null;
  }

  // Docking refuel at Helios Station.
  world.refuelling = false;
  if (nearHome(world) && controls.dock) {
    world.refuelling = true;
    const before = world.fuel;
    world.fuel = Math.min(SHIP.fuelMax, world.fuel + SHIP.refuelRate * dt);
    if (before < SHIP.fuelMax && world.fuel >= SHIP.fuelMax) {
      addLog(world, 'Docked at Helios Station — tanks full.');
      announce(world, 'Refuelled at Helios Station.');
    }
  }

  if (world.fuel <= 0 && !nearHome(world)) strandShip(world);
  else if (world.fuel <= 0 && nearHome(world)) world.fuel = 1;
  checkVictory(world);
}

export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  fresh.phase = 'playing';
  Object.assign(world, fresh);
  addLog(world, 'Launch from Helios Station. Survey all 6 sites.');
}
