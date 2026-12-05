/**
 * Wheel zoom anchored to the pointer.
 *
 * The map is pre-rendered once to a large offscreen canvas and blitted each frame through a
 * translate/scale transform. A wheel event scales the zoom target and solves the camera
 * target so the world point under the cursor stays under the cursor: newCam = p - (s -
 * centre) / newZoom. Both zoom and camera ease toward their targets with the same factor,
 * so the anchor holds while the level glides. Hovering eases the map in around the pointer
 * with the same anchored math (wheel takes over once a visitor uses it), a slow drift keeps
 * the sheet of the map alive between inputs, and a reticle marks the current anchor.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WHEEL_GAIN = 0.0014; // zoom sensitivity per wheel deltaY
const ZOOM_MIN = 0.85;
const ZOOM_MAX = 3.4;
const EASE_TAU = 6.5; // smoothing constant for zoom and camera easing
const HOVER_ZOOM = 2.5; // zoom level the map eases toward while hovered
const HOVER_TAU = 1.5; // rate constant for the hover zoom ramp
const DRIFT_X = 26; // ambient drift amplitude, world px
const DRIFT_Y = 20;
const M_PER_PX = 1.6; // real-world metres per world pixel, for the scale bar
const MAP_W = 2560;
const MAP_H = 1600;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const zoomOut = document.querySelector('[data-zoom]');
const anchorOut = document.querySelector('[data-anchor]');
const scaleOut = document.querySelector('[data-scale]');

let W = 1;
let H = 1;
let dpr = 1;
let map = null;

function layout() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
new ResizeObserver(layout).observe(stage);
layout();

// --- A stylized city map, drawn once -----------------------------------------------------------
let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function buildMap() {
  map = document.createElement('canvas');
  map.width = MAP_W;
  map.height = MAP_H;
  const g = map.getContext('2d');

  g.fillStyle = '#1a2430';
  g.fillRect(0, 0, MAP_W, MAP_H);

  // River and bay cut the land in the sea colour.
  g.strokeStyle = '#0e151d';
  g.lineWidth = 150;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-100, MAP_H * 0.78);
  g.bezierCurveTo(MAP_W * 0.3, MAP_H * 0.62, MAP_W * 0.55, MAP_H * 0.95, MAP_W + 100, MAP_H * 0.72);
  g.stroke();
  g.beginPath();
  g.arc(MAP_W * 0.16, MAP_H * 0.2, 250, 0, Math.PI * 2);
  g.fillStyle = '#0e151d';
  g.fill();

  // Parks.
  g.fillStyle = '#20342a';
  for (const [fx, fy, w, h] of [
    [0.32, 0.3, 210, 140],
    [0.62, 0.5, 240, 170],
    [0.78, 0.24, 150, 120],
    [0.2, 0.62, 170, 130],
  ]) {
    g.beginPath();
    g.roundRect(MAP_W * fx, MAP_H * fy, w, h, 42);
    g.fill();
  }

  // Building footprints inside each block.
  const cellW = 150;
  const cellH = 120;
  g.fillStyle = '#253243';
  for (let x = 0; x < MAP_W - 40; x += cellW) {
    for (let y = 0; y < MAP_H - 40; y += cellH) {
      const n = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < n; k++) {
        const bw = 26 + rand() * 60;
        const bh = 20 + rand() * 44;
        g.fillRect(x + 18 + rand() * (cellW - bw - 36), y + 16 + rand() * (cellH - bh - 32), bw, bh);
      }
    }
  }

  // Street grid, with wider major roads every fourth line and one diagonal avenue.
  for (let x = cellW / 2; x < MAP_W; x += cellW) {
    const major = Math.round(x / cellW) % 4 === 0;
    const jitter = (rand() - 0.5) * 16;
    g.strokeStyle = major ? '#3b4c60' : '#2a3644';
    g.lineWidth = major ? 15 : 7;
    g.beginPath();
    g.moveTo(x + jitter, 0);
    g.lineTo(x + jitter, MAP_H);
    g.stroke();
  }
  for (let y = cellH / 2; y < MAP_H; y += cellH) {
    const major = Math.round(y / cellH) % 4 === 0;
    const jitter = (rand() - 0.5) * 14;
    g.strokeStyle = major ? '#3b4c60' : '#2a3644';
    g.lineWidth = major ? 15 : 7;
    g.beginPath();
    g.moveTo(0, y + jitter);
    g.lineTo(MAP_W, y + jitter);
    g.stroke();
  }
  g.strokeStyle = '#3e4f63';
  g.lineWidth = 20;
  g.beginPath();
  g.moveTo(0, MAP_H * 0.9);
  g.lineTo(MAP_W, MAP_H * 0.12);
  g.stroke();

  // Landmark at Meridian Square.
  const mx = MAP_W * 0.52;
  const my = MAP_H * 0.4;
  g.fillStyle = '#ff5a35';
  g.beginPath();
  g.arc(mx, my, 9, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255, 90, 53, 0.5)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(mx, my, 26, 0, Math.PI * 2);
  g.stroke();

  // District labels.
  g.fillStyle = 'rgba(196, 208, 224, 0.85)';
  g.font = '600 30px "Mona Sans Var"';
  g.letterSpacing = '7px';
  for (const [text, fx, fy] of [
    ['OLD HARBOR', 0.07, 0.34],
    ['MERIDIAN', 0.5, 0.37],
    ['FOUNDRY DISTRICT', 0.66, 0.6],
    ['THE STACKS', 0.24, 0.52],
    ['LOW MARKET', 0.38, 0.83],
    ['CIVIC ROW', 0.78, 0.42],
    ['PIER 9', 0.09, 0.62],
    ['GREENSWARD', 0.3, 0.22],
  ]) {
    g.fillText(text, MAP_W * fx, MAP_H * fy);
  }

  // Street labels.
  g.font = '500 17px "Inter Var"';
  g.fillStyle = 'rgba(148, 164, 184, 0.55)';
  g.letterSpacing = '2px';
  for (const [text, fx, fy] of [
    ['Cordage St', 0.18, 0.44],
    ['Foundry Ave', 0.56, 0.68],
    ['Meridian Sq', 0.52, 0.45],
    ['Salt Quay', 0.12, 0.7],
    ['Weald Rd', 0.3, 0.34],
  ]) {
    g.fillText(text, MAP_W * fx, MAP_H * fy);
  }
  g.letterSpacing = '0px';
}

// --- Camera ------------------------------------------------------------------------------------
const cam = { x: MAP_W / 2, y: MAP_H / 2 };
const camT = { x: MAP_W / 2, y: MAP_H / 2 };
let zoom = 1;
let zoomT = 1;
const pointer = { x: -1000, y: -1000 };
let hovering = false;
let wheelUsed = false;

// Move the zoom target to `next` while keeping the world point under the pointer under it.
function glideZoom(next) {
  const wx = (pointer.x - W / 2) / zoom + cam.x;
  const wy = (pointer.y - H / 2) / zoom + cam.y;
  camT.x = wx - (pointer.x - W / 2) / next;
  camT.y = wy - (pointer.y - H / 2) / next;
  zoomT = next;
  clampCam();
}

const clampCam = () => {
  const halfW = W / 2 / zoomT;
  const halfH = H / 2 / zoomT;
  camT.x = Math.min(MAP_W - halfW + 60, Math.max(halfW - 60, camT.x));
  camT.y = Math.min(MAP_H - halfH + 60, Math.max(halfH - 60, camT.y));
};

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  hovering = true;
});

stage.addEventListener('pointerleave', () => {
  hovering = false;
  wheelUsed = false;
});

stage.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    wheelUsed = true;
    const rect = stage.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomT * Math.exp(-event.deltaY * WHEEL_GAIN)));
    // Keep the world point under the pointer under the pointer at the new zoom.
    const wx = (sx - W / 2) / zoom + cam.x;
    const wy = (sy - H / 2) / zoom + cam.y;
    camT.x = wx - (sx - W / 2) / next;
    camT.y = wy - (sy - H / 2) / next;
    zoomT = next;
    clampCam();
  },
  { passive: false },
);

function render(time) {
  const driftX = Math.sin(time * 0.21) * DRIFT_X;
  const driftY = Math.cos(time * 0.16) * DRIFT_Y;
  const camX = cam.x + driftX;
  const camY = cam.y + driftY;

  ctx.fillStyle = '#0e151d';
  ctx.fillRect(0, 0, W, H);
  if (map) {
    ctx.save();
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * (W / 2 - camX * zoom), dpr * (H / 2 - camY * zoom));
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(map, 0, 0);
    ctx.restore();
  }

  // Anchor reticle in screen space.
  ctx.strokeStyle = '#ff5a35';
  ctx.lineWidth = 1.6;
  const r = 26 + Math.sin(time * 2.2) * 3;
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    ctx.moveTo(pointer.x + dx * (r + 4), pointer.y + dy * (r + 4));
    ctx.lineTo(pointer.x + dx * (r + 14), pointer.y + dy * (r + 14));
  }
  ctx.stroke();
  ctx.fillStyle = '#f4f1ea';
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '500 10px "Inter Var"';
  ctx.letterSpacing = '3px';
  ctx.fillStyle = 'rgba(244, 241, 234, 0.8)';
  ctx.fillText('ANCHOR', pointer.x + r + 18, pointer.y + 4);
  ctx.letterSpacing = '0px';

  zoomOut.textContent = `${Math.round(zoom * 100)}%`;
  const lat = 52.51 + (camY - MAP_H / 2) * 0.00002;
  const lon = 13.43 + (camX - MAP_W / 2) * 0.00004;
  anchorOut.textContent = `${lat.toFixed(4)}°N · ${lon.toFixed(4)}°E`;
  scaleOut.textContent = `${Math.round((90 * M_PER_PX) / zoom)} m`;
}

let started = false;
let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
  prev = now;
  const k = 1 - Math.exp(-EASE_TAU * dt);
  // Hovering eases the map in around the pointer (wheel input takes over once used);
  // on leave it eases back out to rest, anchored the same way.
  if (hovering && !wheelUsed) {
    const hk = 1 - Math.exp(-HOVER_TAU * dt);
    glideZoom(zoomT + (HOVER_ZOOM - zoomT) * hk);
  } else if (!hovering && Math.abs(zoomT - 1) > 0.001) {
    const hk = 1 - Math.exp(-HOVER_TAU * dt);
    glideZoom(zoomT + (1 - zoomT) * hk);
  }
  zoom += (zoomT - zoom) * k;
  cam.x += (camT.x - cam.x) * k;
  cam.y += (camT.y - cam.y) * k;
  render(now / 1000);
  requestAnimationFrame(frame);
}

function start() {
  if (started) return;
  started = true;
  buildMap();
  pointer.x = W / 2;
  pointer.y = H / 2;
  render(0);
  requestAnimationFrame(frame);
}

Promise.race([
  Promise.all([document.fonts.load('600 30px "Mona Sans Var"'), document.fonts.load('500 17px "Inter Var"')]),
  new Promise((resolve) => setTimeout(resolve, 1200)),
]).then(start);
