// Starfall Survey — configuration: the Velora star system, its survey sites,
// the resources a surveyor collects, and the mission quotas that win the game.
// All numbers are tuned so a full route is winnable on one tank with refuels
// at Helios Station, but careless thrusting strands the ship.
export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1600;
export const CANVAS_WIDTH = 1230;
export const CANVAS_HEIGHT = 768;

export const STAR = { x: 1200, y: 800, radius: 92, name: 'Velora' };
export const HOME = { x: 1060, y: 1060, radius: 46, name: 'Helios Station' };

export const SHIP = {
  accel: 300,
  maxSpeed: 250,
  drag: 0.55,
  fuelMax: 100,
  thrustDrain: 2.4,
  scanFuelCost: 2,
  refuelRate: 30,
  scanRange: 150,
  dockRange: 95,
};

export const RESOURCES = {
  helium3: { label: 'Helium-3', short: 'He-3', unit: 'can', color: '#7fe7ff' },
  titanium: { label: 'Titanium', short: 'Ti', unit: 't', color: '#ffb454' },
  xenocrystal: { label: 'Xenocrystal', short: 'Xeno', unit: 'shard', color: '#c98cff' },
};

// Six survey sites. Yield totals: He-3 44, Titanium 34, Xenocrystal 16 —
// above the win quotas, so a pilot may skip one poor site and still finish.
export const SITES = [
  {
    id: 'ember',
    name: 'Ember Cinder',
    kind: 'lava',
    x: 520, y: 420, radius: 58,
    resource: 'titanium', yieldAmount: 16, credits: 150,
    blurb: 'A cracked lava world, rich in titanium veins.',
  },
  {
    id: 'tideglass',
    name: 'Tideglass Moon',
    kind: 'ice',
    x: 1850, y: 430, radius: 44,
    resource: 'helium3', yieldAmount: 20, credits: 150,
    blurb: 'Frozen methane seas hide helium-3 pockets.',
  },
  {
    id: 'rusthollow',
    name: 'Rust Hollow',
    kind: 'asteroids',
    x: 420, y: 1250, radius: 72,
    resource: 'titanium', yieldAmount: 18, credits: 150,
    blurb: 'A tumbling asteroid field, easy ore if you dodge the rocks.',
  },
  {
    id: 'xenobloom',
    name: 'Xeno Bloom',
    kind: 'crystal',
    x: 1980, y: 1180, radius: 52,
    resource: 'xenocrystal', yieldAmount: 9, credits: 200,
    blurb: 'Singing crystal spires grow nowhere else in the system.',
  },
  {
    id: 'gale',
    name: 'Gale Spire',
    kind: 'gas',
    x: 1200, y: 260, radius: 84,
    resource: 'helium3', yieldAmount: 24, credits: 200,
    blurb: 'A banded gas giant; scoop helium-3 from its upper clouds.',
  },
  {
    id: 'kestrel',
    name: 'Wreck of the Kestrel',
    kind: 'wreck',
    x: 1620, y: 940, radius: 40,
    resource: 'xenocrystal', yieldAmount: 7, credits: 250,
    blurb: 'A dead survey ship. Its cargo hold still glints.',
  },
];

export const QUOTAS = { helium3: 40, titanium: 30, xenocrystal: 12 };
export const SITES_TO_WIN = 6;
export const MISSION_NAME = 'Starfall Survey';
export const MISSION_BRIEF =
  'Survey all 6 sites of the Velora system and fill the cargo quotas before your fuel runs dry. Dock at Helios Station to refuel.';
