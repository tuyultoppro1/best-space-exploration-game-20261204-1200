// Starfall Survey — deterministic screenshot states. Each shot name sets the
// world to a fixed, hand-placed state (ship, cargo, surveyed sites, log) and
// freezes the simulation clock, so the same ?shot=…&seed=1 URL renders the
// same frame on every load. Shot mode never advances physics or the clock.
import { SHIP } from './config.js';
import { addLog } from './world.js';

function setCargo(world, helium3, titanium, xenocrystal, credits) {
  world.cargo.helium3 = helium3;
  world.cargo.titanium = titanium;
  world.cargo.xenocrystal = xenocrystal;
  world.credits = credits;
}

function surveySites(world, ids) {
  for (const site of world.sites) {
    if (ids.includes(site.id)) site.surveyed = true;
  }
}

function seedLog(world, lines) {
  world.log = [];
  for (const text of lines) addLog(world, text);
}

const SHOTS = {
  // Cover: the whole Velora system, ship near Helios Station, two sites
  // surveyed, cargo and a full log visible.
  overview(world) {
    world.phase = 'playing';
    world.time = 212;
    world.fuel = 78;
    world.ship.x = 1150;
    world.ship.y = 1150;
    world.ship.vx = 40;
    world.ship.vy = -30;
    world.ship.angle = -0.7;
    world.ship.thrusting = true;
    world.camera = { x: 1200, y: 800, zoom: 0.46 };
    setCargo(world, 20, 16, 0, 300);
    surveySites(world, ['tideglass', 'ember']);
    seedLog(world, [
      'Launch from Helios Station. Survey all 6 sites.',
      'SURVEYED Tideglass Moon — +20 Helium-3, +150 cr.',
      'SURVEYED Ember Cinder — +16 Titanium, +150 cr.',
      'Course set — autopilot engaged.',
      'Gale Spire ahead: helium-3 in the upper clouds.',
    ]);
  },
  // Close flight: the ship skimming the ice moon, mid-route.
  flight(world) {
    world.phase = 'playing';
    world.time = 96;
    world.fuel = 64;
    world.ship.x = 1720;
    world.ship.y = 520;
    world.ship.vx = 150;
    world.ship.vy = -60;
    world.ship.angle = -0.35;
    world.ship.thrusting = true;
    world.destination = { x: 1850, y: 430 };
    world.camera = { x: 1760, y: 500, zoom: 1.0 };
    setCargo(world, 0, 16, 0, 150);
    surveySites(world, ['ember']);
    seedLog(world, [
      'Launch from Helios Station. Survey all 6 sites.',
      'SURVEYED Ember Cinder — +16 Titanium, +150 cr.',
      'Course set — autopilot engaged.',
      'Tideglass Moon in range — hold E to scan.',
    ]);
  },
  // Survey in progress: docked at the crystal world, scan ring at 72%.
  survey(world) {
    world.phase = 'playing';
    world.time = 348;
    world.fuel = 52;
    const site = world.sites.find((s) => s.id === 'xenobloom');
    world.ship.x = site.x - site.radius - 42;
    world.ship.y = site.y + 18;
    world.ship.vx = 0;
    world.ship.vy = 0;
    world.ship.angle = 0.3;
    world.ship.thrusting = false;
    world.scanning = 'xenobloom';
    site.scanProgress = 0.72;
    world.camera = { x: site.x - 100, y: site.y, zoom: 1.0 };
    setCargo(world, 44, 34, 0, 650);
    surveySites(world, ['tideglass', 'ember', 'rusthollow', 'gale']);
    seedLog(world, [
      'Launch from Helios Station. Survey all 6 sites.',
      'SURVEYED Ember Cinder — +16 Titanium, +150 cr.',
      'SURVEYED Tideglass Moon — +20 Helium-3, +150 cr.',
      'SURVEYED Rust Hollow — +18 Titanium, +150 cr.',
      'SURVEYED Gale Spire — +24 Helium-3, +200 cr.',
      'Xeno Bloom in range — hold E to scan.',
    ]);
  },
  // Victory: catalog complete, quotas filled, end screen up.
  victory(world) {
    world.phase = 'victory';
    world.time = 512;
    world.fuel = 41;
    world.ship.x = 1300;
    world.ship.y = 900;
    world.ship.vx = 0;
    world.ship.vy = 0;
    world.ship.angle = -1.2;
    world.ship.thrusting = false;
    world.camera = { x: 1200, y: 800, zoom: 0.46 };
    setCargo(world, 44, 34, 16, 1050);
    surveySites(world, ['tideglass', 'ember', 'rusthollow', 'gale', 'xenobloom', 'kestrel']);
    seedLog(world, [
      'Launch from Helios Station. Survey all 6 sites.',
      'SURVEYED Ember Cinder — +16 Titanium, +150 cr.',
      'SURVEYED Tideglass Moon — +20 Helium-3, +150 cr.',
      'SURVEYED Rust Hollow — +18 Titanium, +150 cr.',
      'SURVEYED Gale Spire — +24 Helium-3, +200 cr.',
      'SURVEYED Xeno Bloom — +9 Xenocrystal, +200 cr.',
      'SURVEYED Wreck of the Kestrel — +7 Xenocrystal, +250 cr.',
      'MISSION COMPLETE — Velora catalogued, quotas filled.',
    ]);
  },
};

export function applyShot(world, name) {
  const shot = SHOTS[name];
  if (!shot) return false;
  shot(world);
  world.shotMode = true;
  return true;
}

export function shotNames() {
  return Object.keys(SHOTS);
}
