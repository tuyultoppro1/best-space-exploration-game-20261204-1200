// Starfall Survey — all canvas drawing: the starfield, Velora and its six
// sites, the survey ship, the HUD (resources, fuel, discovery log, minimap),
// the on-canvas SCAN / DOCK buttons, and the title / victory / stranded
// overlays. Nothing here touches state except reading it and recording the
// on-canvas button rects in world.ui.
import {
  CANVAS_WIDTH, CANVAS_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT,
  STAR, HOME, SHIP, RESOURCES, QUOTAS, MISSION_NAME, MISSION_BRIEF,
} from './config.js';
import { formatClock, surveyedCount, quotasMet, nearestSiteInRange, nearHome } from './world.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(8, 14, 28, ${alpha})`;
  ctx.strokeStyle = 'rgba(127, 231, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}

function drawNebulaeAndStars(ctx, world, camera) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  for (const n of world.nebulae) {
    const sx = (n.x - camera.x) * camera.zoom + CANVAS_WIDTH / 2;
    const sy = (n.y - camera.y) * camera.zoom + CANVAS_HEIGHT / 2;
    const r = n.r * camera.zoom;
    if (sx < -r || sx > CANVAS_WIDTH + r || sy < -r || sy > CANVAS_HEIGHT + r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const s of world.stars) {
    const sx = (s.x - camera.x) * camera.zoom + CANVAS_WIDTH / 2;
    const sy = (s.y - camera.y) * camera.zoom + CANVAS_HEIGHT / 2;
    if (sx < 0 || sx > CANVAS_WIDTH || sy < 0 || sy > CANVAS_HEIGHT) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 1.5 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.tint < 0.7 ? '#ffffff' : s.tint < 0.85 ? '#ffe9b0' : '#9fd8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, s.r * (0.7 + camera.zoom * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx) {
  const g = ctx.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 2.4);
  g.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 176, 66, 0.55)');
  g.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(STAR.x, STAR.y, STAR.radius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(STAR.x - 18, STAR.y - 18, 4, STAR.x, STAR.y, STAR.radius);
  core.addColorStop(0, '#fff7d6');
  core.addColorStop(0.6, '#ffc44d');
  core.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b1020';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('VELORA', STAR.x, STAR.y + STAR.radius + 24);
}

function drawSiteBody(ctx, site, world) {
  ctx.save();
  ctx.translate(site.x, site.y);
  if (site.kind === 'lava') {
    const g = ctx.createRadialGradient(-12, -14, 6, 0, 0, site.radius);
    g.addColorStop(0, '#ff9a3d');
    g.addColorStop(0.6, '#c33d12');
    g.addColorStop(1, '#5e1503');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, site.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-8 + i * 8, -10 + i * 12, 14 + i * 4, 0.4 + i, 2.4 + i);
      ctx.stroke();
    }
  } else if (site.kind === 'ice') {
    const g = ctx.createRadialGradient(-10, -12, 4, 0, 0, site.radius);
    g.addColorStop(0, '#eaf7ff');
    g.addColorStop(0.6, '#9fd0e8');
    g.addColorStop(1, '#4a7ea6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, site.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-12, -8, 16, 8, 0.5, 0, Math.PI * 2);
    ctx.ellipse(14, 12, 12, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'asteroids') {
    for (const a of world.asteroids) {
      ctx.save();
      ctx.translate(a.x - site.x, a.y - site.y);
      ctx.rotate(a.phase + world.time * a.spin * 0.1);
      ctx.fillStyle = '#8a8f98';
      ctx.strokeStyle = '#5c6068';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const rr = a.r * (0.8 + ((k * 37) % 10) / 40);
        if (k === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (site.kind === 'crystal') {
    const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, site.radius);
    g.addColorStop(0, '#d9a7ff');
    g.addColorStop(0.6, '#7a3fd1');
    g.addColorStop(1, '#2c1150');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, site.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9c8ff';
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + 0.4;
      const bx = Math.cos(ang) * site.radius * 0.55;
      const by = Math.sin(ang) * site.radius * 0.55;
      ctx.beginPath();
      ctx.moveTo(bx - 7, by + 6);
      ctx.lineTo(bx, by - 26 - (i % 2) * 8);
      ctx.lineTo(bx + 7, by + 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (site.kind === 'gas') {
    const g = ctx.createRadialGradient(-20, -24, 10, 0, 0, site.radius);
    g.addColorStop(0, '#ffe1a8');
    g.addColorStop(0.55, '#d99a4e');
    g.addColorStop(1, '#7a4a1e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, site.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, site.radius, 0, Math.PI * 2);
    ctx.clip();
    const bands = ['rgba(255,255,255,0.28)', 'rgba(120,60,10,0.30)', 'rgba(255,220,150,0.25)', 'rgba(90,40,10,0.32)'];
    bands.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(-site.radius, -site.radius + i * (site.radius * 2) / 4, site.radius * 2, site.radius / 2.4);
    });
    ctx.restore();
  } else if (site.kind === 'wreck') {
    ctx.fillStyle = '#9aa2ad';
    ctx.strokeStyle = '#5c636d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-30, -10, 60, 20);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.rect(-8, -22, 16, 12);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(52, -14);
    ctx.lineTo(52, 14);
    ctx.closePath();
    ctx.fillStyle = '#6d757f';
    ctx.fill();
    const blink = Math.sin(world.time * 4) > 0;
    ctx.fillStyle = blink ? '#ff5d5d' : '#7a2020';
    ctx.beginPath();
    ctx.arc(-34, -6, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Name label + surveyed marker.
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = site.surveyed ? '#8dff9e' : '#ffffff';
  ctx.fillText(site.surveyed ? `✓ ${site.name}` : site.name, site.x, site.y + site.radius + 18);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(200, 220, 255, 0.85)';
  const resLabel = site.resource === 'helium3' ? 'Helium-3' : site.resource === 'titanium' ? 'Titanium' : 'Xenocrystal';
  ctx.fillText(site.surveyed ? 'SURVEYED' : `${resLabel} · ${site.yieldAmount}`, site.x, site.y + site.radius + 35);

  // Scan ring while a scan is in progress, dashed range ring when in range.
  const scanning = world.scanning === site.id;
  if (scanning) {
    ctx.strokeStyle = '#7fe7ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * site.scanProgress);
    ctx.stroke();
    ctx.fillStyle = '#7fe7ff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`SCANNING ${Math.round(site.scanProgress * 100)}%`, site.x, site.y - site.radius - 16);
  }
}

function drawHomeStation(ctx, world) {
  ctx.save();
  ctx.translate(HOME.x, HOME.y);
  ctx.strokeStyle = '#7fe7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, HOME.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a3a55';
  ctx.beginPath();
  ctx.arc(0, 0, HOME.radius - 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fe7ff';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe9ff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS STATION', 0, HOME.radius + 20);
  ctx.fillStyle = 'rgba(200, 220, 255, 0.85)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('DOCK [F] TO REFUEL', 0, HOME.radius + 36);
  ctx.restore();
}

function drawShip(ctx, world) {
  const ship = world.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  if (ship.thrusting) {
    const flame = 16 + Math.sin(world.time * 28) * 5;
    const g = ctx.createLinearGradient(0, 12, 0, 12 + flame + 12);
    g.addColorStop(0, '#ffe9a8');
    g.addColorStop(0.5, '#ff9a3d');
    g.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flame + 10);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe9f5';
  ctx.strokeStyle = '#1b2a44';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(7, 8);
  ctx.lineTo(16, 14);
  ctx.lineTo(6, 10);
  ctx.lineTo(0, 14);
  ctx.lineTo(-6, 10);
  ctx.lineTo(-16, 14);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#37e0ff';
  ctx.beginPath();
  ctx.arc(0, -6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Destination marker.
  if (world.destination) {
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.destination.x, world.destination.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(world.destination.x - 15, world.destination.y);
    ctx.lineTo(world.destination.x + 15, world.destination.y);
    ctx.moveTo(world.destination.x, world.destination.y - 15);
    ctx.lineTo(world.destination.x, world.destination.y + 15);
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  // Top bar: title, resources with numbers, fuel, sites, clock.
  panel(ctx, 0, 0, CANVAS_WIDTH, 56, 0.85);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7fe7ff';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('✦ STARFALL SURVEY', 14, 24);
  ctx.fillStyle = 'rgba(200, 220, 255, 0.8)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText('Velora system · survey ship Kestrel-II', 14, 43);

  const res = [
    { key: 'helium3', text: `He-3 ${world.cargo.helium3}/${QUOTAS.helium3}`, color: RESOURCES.helium3.color },
    { key: 'titanium', text: `Ti ${world.cargo.titanium}/${QUOTAS.titanium}`, color: RESOURCES.titanium.color },
    { key: 'xenocrystal', text: `Xeno ${world.cargo.xenocrystal}/${QUOTAS.xenocrystal}`, color: RESOURCES.xenocrystal.color },
  ];
  let x = 400;
  ctx.font = `bold 16px ${FONT}`;
  for (const r of res) {
    const done = world.cargo[r.key] >= QUOTAS[r.key];
    ctx.fillStyle = done ? '#8dff9e' : r.color;
    ctx.fillText(r.text, x, 24);
    x += 128;
  }
  ctx.fillStyle = '#ffd23d';
  ctx.fillText(`◈ ${world.credits} cr`, x, 24);
  x += 118;
  ctx.fillStyle = '#8dff9e';
  ctx.fillText(`SITES ${surveyedCount(world)}/6`, x, 24);
  x += 108;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`⏱ ${formatClock(world.time)}`, x, 24);

  // Fuel bar, right side under the numbers.
  ctx.fillStyle = 'rgba(200, 220, 255, 0.8)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('FUEL', 400, 46);
  const fuelColor = world.fuel < 25 ? '#ff5d5d' : world.fuel < 50 ? '#ffb454' : '#37e0a0';
  bar(ctx, 448, 35, 260, 12, world.fuel / SHIP.fuelMax, fuelColor);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(`${Math.round(world.fuel)}%`, 716, 46);
  if (world.fuel < 25 && world.phase === 'playing') {
    ctx.fillStyle = '#ff5d5d';
    ctx.fillText('⚠ LOW FUEL — dock at Helios Station [F]', 790, 46);
  }

  // Discovery log panel (left).
  panel(ctx, 12, 68, 322, 296);
  ctx.fillStyle = '#7fe7ff';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('▤ DISCOVERY LOG', 24, 90);
  ctx.font = `13px ${FONT}`;
  const entries = world.log.slice(-9).reverse();
  if (entries.length === 0) {
    ctx.fillStyle = 'rgba(200, 220, 255, 0.7)';
    ctx.fillText('No discoveries yet.', 24, 114);
    ctx.fillText('Fly to a site and hold E to scan.', 24, 134);
  }
  entries.forEach((entry, i) => {
    const y = 114 + i * 26;
    if (y > 340) return;
    ctx.fillStyle = '#8dff9e';
    ctx.fillText(`[${entry.t}]`, 24, y);
    ctx.fillStyle = '#e8f2ff';
    const text = entry.text.length > 42 ? entry.text.slice(0, 41) + '…' : entry.text;
    ctx.fillText(text, 82, y);
  });

  // Objective strip (bottom left).
  panel(ctx, 12, CANVAS_HEIGHT - 44, 560, 32, 0.6);
  ctx.fillStyle = '#ffd23d';
  ctx.font = `bold 13px ${FONT}`;
  const objective = world.phase === 'victory'
    ? '★ MISSION COMPLETE — the Velora catalog is full!'
    : quotasMet(world)
      ? 'Quotas filled — finish surveying every site!'
      : `OBJECTIVE: survey 6 sites · fill quotas He-3 ${QUOTAS.helium3} / Ti ${QUOTAS.titanium} / Xeno ${QUOTAS.xenocrystal}`;
  ctx.fillText(objective, 24, CANVAS_HEIGHT - 23);

  // Controls hint (bottom center, above the SCAN / DOCK buttons).
  ctx.fillStyle = 'rgba(200, 220, 255, 0.75)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows thrust · click to fly · click the star chart to cross the system · E scan · F dock & refuel · R restart · M mute', CANVAS_WIDTH / 2, CANVAS_HEIGHT - 112);

  // Announcement banner.
  if (world.messageTimer > 0 && world.message) {
    ctx.font = `bold 17px ${FONT}`;
    const w = ctx.measureText(world.message).width + 36;
    panel(ctx, (CANVAS_WIDTH - w) / 2, 66, w, 34, 0.85);
    ctx.fillStyle = '#ffd23d';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, CANVAS_WIDTH / 2, 89);
  }

  drawMinimap(ctx, world);
  drawActionButtons(ctx, world);
}

function drawMinimap(ctx, world) {
  const mw = 232;
  const mh = 150;
  const mx = CANVAS_WIDTH - mw - 12;
  const my = CANVAS_HEIGHT - mh - 12;
  panel(ctx, mx, my, mw, mh, 0.8);
  ctx.fillStyle = '#7fe7ff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('STAR CHART', mx + 10, my + 16);
  const sx = (wx) => mx + 10 + (wx / WORLD_WIDTH) * (mw - 20);
  const sy = (wy) => my + 24 + (wy / WORLD_HEIGHT) * (mh - 34);
  ctx.fillStyle = '#ffcf5d';
  ctx.beginPath();
  ctx.arc(sx(STAR.x), sy(STAR.y), 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fe7ff';
  ctx.fillRect(sx(HOME.x) - 3, sy(HOME.y) - 3, 6, 6);
  for (const site of world.sites) {
    ctx.fillStyle = site.surveyed ? '#8dff9e' : '#ff9a3d';
    ctx.beginPath();
    ctx.arc(sx(site.x), sy(site.y), site.surveyed ? 3.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  const shipX = sx(world.ship.x);
  const shipY = sy(world.ship.y);
  ctx.beginPath();
  ctx.moveTo(shipX, shipY - 6);
  ctx.lineTo(shipX + 5, shipY + 5);
  ctx.lineTo(shipX - 5, shipY + 5);
  ctx.closePath();
  ctx.fill();
}

function drawActionButtons(ctx, world) {
  world.ui = world.ui || {};
  world.ui.scanBtn = null;
  world.ui.dockBtn = null;
  const site = nearestSiteInRange(world);
  const atHome = nearHome(world);
  if (world.phase !== 'playing') return;
  if (site) {
    const bx = CANVAS_WIDTH / 2 - 220;
    const by = CANVAS_HEIGHT - 96;
    panel(ctx, bx, by, 200, 40, 0.9);
    ctx.fillStyle = '#7fe7ff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(world.scanning ? `SCANNING ${Math.round(site.scanProgress * 100)}%` : '◉ SCAN  [E]', bx + 100, by + 26);
    world.ui.scanBtn = { x: bx, y: by, w: 200, h: 40 };
  }
  if (atHome && world.fuel < SHIP.fuelMax) {
    const bx = CANVAS_WIDTH / 2 + 20;
    const by = CANVAS_HEIGHT - 96;
    panel(ctx, bx, by, 200, 40, 0.9);
    ctx.fillStyle = '#37e0a0';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(world.refuelling ? 'REFUELLING…' : '⬢ DOCK & REFUEL  [F]', bx + 100, by + 26);
    world.ui.dockBtn = { x: bx, y: by, w: 200, h: 40 };
  }
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3, 6, 15, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const w = 640;
  const h = 330;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = (CANVAS_HEIGHT - h) / 2;
  panel(ctx, x, y, w, h, 0.95);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(title, CANVAS_WIDTH / 2, y + 62);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = `15px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, CANVAS_WIDTH / 2, y + 108 + i * 28);
  });
  ctx.fillStyle = '#7fe7ff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('Press R to fly again', CANVAS_WIDTH / 2, y + h - 24);
}

function drawTitleOverlay(ctx, world) {
  ctx.fillStyle = 'rgba(3, 6, 15, 0.66)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const w = 700;
  const h = 380;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = (CANVAS_HEIGHT - h) / 2;
  panel(ctx, x, y, w, h, 0.95);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe7ff';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`✦ ${MISSION_NAME}`, CANVAS_WIDTH / 2, y + 66);
  ctx.fillStyle = '#ffd23d';
  ctx.font = `16px ${FONT}`;
  ctx.fillText('A survey run across the Velora system', CANVAS_WIDTH / 2, y + 96);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = `15px ${FONT}`;
  const brief = [
    'Pilot the survey ship Kestrel-II to all 6 sites:',
    'lava world, ice moon, asteroid field, crystal world,',
    'gas giant and a dead ship — and bring the cargo home.',
    '',
    'WASD / arrows — thrust      Click — set autopilot course',
    'E — scan a site      F — dock & refuel at Helios Station',
    'R — restart      M — mute',
  ];
  brief.forEach((line, i) => ctx.fillText(line, CANVAS_WIDTH / 2, y + 132 + i * 26));
  ctx.fillStyle = '#8dff9e';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText('Press ENTER or click to launch', CANVAS_WIDTH / 2, y + h - 26);
}

export function render(ctx, world) {
  const camera = world.camera;
  drawNebulaeAndStars(ctx, world, camera);
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  // Orbit rings from Velora through each site.
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.14)';
  ctx.lineWidth = 1.5 / camera.zoom;
  for (const site of world.sites) {
    const r = Math.hypot(site.x - STAR.x, site.y - STAR.y);
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawStar(ctx);
  drawHomeStation(ctx, world);
  for (const site of world.sites) drawSiteBody(ctx, site, world);
  drawShip(ctx, world);
  ctx.restore();

  drawHud(ctx, world);

  if (world.phase === 'title') drawTitleOverlay(ctx, world);
  else if (world.phase === 'victory') {
    overlay(ctx, '★ MISSION COMPLETE', [
      `All 6 sites surveyed — the Velora catalog is full.`,
      `Cargo: He-3 ${world.cargo.helium3} · Titanium ${world.cargo.titanium} · Xenocrystal ${world.cargo.xenocrystal}`,
      `Credits earned: ${world.credits} cr · Mission time ${formatClock(world.time)}`,
      `The Kestrel-II sails home a legend of the survey corps.`,
    ], '#8dff9e');
  } else if (world.phase === 'stranded') {
    overlay(ctx, 'OUT OF FUEL', [
      'The Kestrel-II drifts dead in the dark.',
      'A rescue tug will find you — eventually.',
      `Sites surveyed: ${surveyedCount(world)}/6 · Credits: ${world.credits} cr`,
      'Next time, watch the fuel gauge and dock at Helios Station.',
    ], '#ff5d5d');
  }
}
