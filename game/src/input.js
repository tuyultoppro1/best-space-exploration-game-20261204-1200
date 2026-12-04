// Starfall Survey — keyboard and mouse input. Keys drive the ship, E scans,
// F docks and refuels, R restarts, M mutes, Enter starts. A mouse click sets
// an autopilot destination; clicks on the on-canvas SCAN / DOCK buttons act
// as holding those keys. Screen pixels are converted to world coordinates
// through the camera, so clicks land where the pilot points.
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    up: false, down: false, left: false, right: false,
    scan: false, dock: false,
    mouseX: 0, mouseY: 0, worldX: 0, worldY: 0,
    clicked: false, clickWorldX: 0, clickWorldY: 0,
    clickScreenX: 0, clickScreenY: 0, minimapClick: false,
    pressed: new Set(), // keys pressed since last frame (edge-triggered)
  };

  function updateDerived() {
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.scan = keys.has('KeyE') || input.scanButton;
    input.dock = keys.has('KeyF') || input.dockButton;
  }
  input.scanButton = false;
  input.dockButton = false;

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    keys.add(event.code);
    updateDerived();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    updateDerived();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    input.scanButton = false;
    input.dockButton = false;
    updateDerived();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickScreenX = ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
    input.clickScreenY = ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    input.clicked = true;
  });

  input.endFrame = () => {
    input.pressed.clear();
    input.clicked = false;
    input.minimapClick = false;
  };
  return input;
}

// Convert a screen point (canvas pixels) into world coordinates.
export function screenToWorld(camera, screenX, screenY) {
  return {
    x: camera.x + (screenX - CANVAS_WIDTH / 2) / camera.zoom,
    y: camera.y + (screenY - CANVAS_HEIGHT / 2) / camera.zoom,
  };
}
