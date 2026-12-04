// Starfall Survey — entry point. Wires the canvas, the seeded world, input
// and sound into one requestAnimationFrame loop. The camera chases the ship
// in normal play; in ?shot= mode the frame is frozen so screenshots are
// byte-stable. A debug handle (window.__starfall) exposes the live state for
// playtesting only; it changes nothing about the game.
import { CANVAS_WIDTH, CANVAS_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { createWorld, updateWorld, resetWorld, addLog, announce } from './world.js';
import { render } from './render.js';
import { createInput, screenToWorld } from './input.js';
import { applyShot } from './shots.js';
import { hashSeed } from './random.js';
import {
  ensureAudio, playClick, playScanTick, playSurveyComplete, playDock,
  playAlarm, playVictory, startThrustHum, stopThrustHum, toggleMute,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot') || '';

const world = createWorld(hashSeed(`starfall-${seed}`));
const input = createInput(canvas);

let shotApplied = false;
if (shotName) shotApplied = applyShot(world, shotName);

if (!shotApplied) {
  addLog(world, 'Launch from Helios Station. Survey all 6 sites.');
}
world.shotMode = shotApplied;

// Exposed for automated playtesting (read-only state + restart helper).
window.__starfall = { world, reset: () => resetWorld(world) };

let lastTime = performance.now();
let lastScanTick = 0;
let lastPhase = world.phase;
let lowFuelWarned = false;

function updateCamera() {
  if (world.shotMode) return;
  const cam = world.camera;
  const targetZoom = world.phase === 'title' ? 0.46 : 0.62;
  const targetX = world.phase === 'title' ? 1200 : world.ship.x;
  const targetY = world.phase === 'title' ? 800 : world.ship.y;
  cam.zoom += (targetZoom - cam.zoom) * 0.04;
  cam.x += (targetX - cam.x) * 0.08;
  cam.y += (targetY - cam.y) * 0.08;
}

function handleClicks() {
  if (!input.clicked) return;
  ensureAudio();
  const ui = world.ui || {};
  const inRect = (r) => r && input.clickScreenX >= r.x && input.clickScreenX <= r.x + r.w
    && input.clickScreenY >= r.y && input.clickScreenY <= r.y + r.h;
  if (world.phase === 'title') {
    world.phase = 'playing';
    playClick();
    return;
  }
  // Clicking the star chart (minimap) sets a course anywhere in the system:
  // it is the way to reach a site that sits off the main view. The chart's
  // mapping mirrors drawMinimap in render.js.
  if (world.phase === 'playing'
    && input.clickScreenX >= 986 && input.clickScreenX <= 1218
    && input.clickScreenY >= 606 && input.clickScreenY <= 756) {
    const wx = ((input.clickScreenX - 986 - 10) / 212) * WORLD_WIDTH;
    const wy = ((input.clickScreenY - 606 - 24) / 116) * WORLD_HEIGHT;
    world.destination = {
      x: Math.max(40, Math.min(WORLD_WIDTH - 40, wx)),
      y: Math.max(40, Math.min(WORLD_HEIGHT - 40, wy)),
    };
    input.minimapClick = true;
    announce(world, 'Course set from the star chart.');
    playClick();
    return;
  }
  if (inRect(ui.scanBtn)) {
    input.scanButton = true;
    setTimeout(() => { input.scanButton = false; }, 1800);
    return;
  }
  if (inRect(ui.dockBtn)) {
    input.dockButton = true;
    setTimeout(() => { input.dockButton = false; }, 1800);
    return;
  }
  if (world.phase === 'playing') {
    // A plain click sets the autopilot course; the destination itself is
    // taken from the mouse position in the frame loop (input.worldX/Y).
    playClick();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (input.pressed.has('KeyM')) {
    toggleMute();
  }
  if (input.pressed.has('KeyR') && world.phase !== 'title') {
    resetWorld(world);
    lastPhase = world.phase;
    lowFuelWarned = false;
  }
  if (input.pressed.has('Enter') && world.phase === 'title') {
    world.phase = 'playing';
    playClick();
  }

  // Mouse position in world coordinates, for autopilot clicks.
  const wpos = screenToWorld(world.camera, input.mouseX, input.mouseY);
  input.worldX = wpos.x;
  input.worldY = wpos.y;

  handleClicks();

  const controls = {
    up: input.up, down: input.down, left: input.left, right: input.right,
    scan: input.scan, dock: input.dock,
    mouseX: input.worldX, mouseY: input.worldY,
    click: input.clicked && world.phase === 'playing' && !input.minimapClick && !(world.ui && (world.ui.scanBtn || world.ui.dockBtn)),
  };
  // A click on a button must not also set an autopilot course.
  if (input.clicked && world.ui) {
    const ui = world.ui;
    const inRect = (r) => r && input.clickScreenX >= r.x && input.clickScreenX <= r.x + r.w
      && input.clickScreenY >= r.y && input.clickScreenY <= r.y + r.h;
    if (inRect(ui.scanBtn) || inRect(ui.dockBtn)) controls.click = false;
  }

  const surveyedBefore = world.sites.filter((s) => s.surveyed).length;
  const fuelBefore = world.fuel;
  if (!world.shotMode) {
    updateWorld(world, dt, controls);
    updateCamera();
  }

  // Sound cues on state changes.
  if (world.scanning && now - lastScanTick > 320) {
    lastScanTick = now;
    playScanTick();
  }
  if (world.sites.filter((s) => s.surveyed).length > surveyedBefore) playSurveyComplete();
  if (world.refuelling && fuelBefore < world.fuel) playDock();
  if (world.ship.thrusting && world.phase === 'playing') startThrustHum();
  else stopThrustHum();
  if (world.fuel < 25 && world.phase === 'playing' && !lowFuelWarned) {
    lowFuelWarned = true;
    playAlarm();
  }
  if (world.fuel >= 25) lowFuelWarned = false;
  if (world.phase === 'victory' && lastPhase !== 'victory') playVictory();
  if (world.phase === 'stranded' && lastPhase !== 'stranded') playAlarm();
  lastPhase = world.phase;

  render(ctx, world);
  input.endFrame();
  requestAnimationFrame(frame);
}

canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
requestAnimationFrame(frame);
