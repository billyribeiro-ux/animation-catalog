/**
 * Wireframe height field. Rows of a perspective grid are drawn from the horizon toward the
 * camera; each strip is filled before its lines are stroked, so nearer ground hides the mesh
 * behind it without a depth buffer. Scroll flies the camera along a flat lane that winds
 * between smooth hills, and the view banks a little with the sway of the lane.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 30; // grid rows between the horizon and the camera
const COLUMNS = 34; // grid columns across the frame
const NEAR = 14; // world distance of the nearest row
const FAR = 520; // world distance of the farthest row
const SLOPE = 0.62; // half-width of the view per unit of distance: smaller is a longer lens
const CAMERA_HEIGHT = 26; // height of the eye above the lane
const LANE_WIDTH = 24; // half-width of the flat lane the camera follows
const WALL_START = 84; // distance from the lane at which the hills reach full height
const HILL_HEIGHT = 64; // height of the tallest hill, in world units
const SWAY = 14; // how far the lane wanders to either side, in world units
const TRAVEL = 1500; // world units flown over the whole scroll
const SCRUB = 0.6; // seconds the flight lags behind the scroll
const HORIZON = 0.44; // share of the frame above the horizon line
const BANK = 0.035; // radians the view rolls at full sway
// ---------------------------------------------------------------------------------------------

const hash = (x, y) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, y) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const smooth = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// Smooth hills rise on both sides of the lane; a very slow field along the route makes them
// swell into mountains or die down into open plains.
let laneX = 0;
function height(x, z) {
  const hills = noise(x * 0.012 + 7, z * 0.012 + 3);
  const swell = 0.3 + 0.9 * noise(x * 0.004 + 61, z * 0.0035 + 200);
  const wall = smooth(LANE_WIDTH, WALL_START, Math.abs(x - laneX));
  return wall * HILL_HEIGHT * hills * swell + noise(x * 0.07 + 91, z * 0.07) * 1.2;
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const trip = document.querySelector('[data-trip]');
const lane = document.querySelector('[data-lane]');
const bank = document.querySelector('[data-bank]');
const tape = document.querySelector('[data-tape]');
const fill = document.querySelector('[data-fill]');

let W = 0;
let H = 0;
let dpr = 1;
let horizonY = 0;
let focal = 1;
let lines;
let ground;
let sky;
let sun;

function paintSky() {
  // The sky is a little larger than the frame so it still covers the corners when the view rolls.
  sky = document.createElement('canvas');
  sky.width = Math.ceil(W * 1.3);
  sky.height = Math.ceil(H * 1.1);
  const paint = sky.getContext('2d');
  const gradient = paint.createLinearGradient(0, 0, 0, sky.height);
  gradient.addColorStop(0, '#07030f');
  gradient.addColorStop(0.5, '#2a0a46');
  gradient.addColorStop(1, '#7a1f6b');
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, sky.width, sky.height);
  let seed = 17;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tints = ['#f4f1ea', '#ffd6f0', '#c9c2ff', '#ffe0b0'];
  for (let i = 0; i < 190; i++) {
    paint.globalAlpha = 0.35 + random() * 0.65;
    paint.fillStyle = tints[i % tints.length];
    const size = random() < 0.85 ? 1 : 2;
    paint.fillRect(random() * sky.width, random() * sky.height * 0.6, size, size);
  }
  paint.globalAlpha = 1;

  sun = document.createElement('canvas');
  sun.width = sun.height = 240;
  const glow = sun.getContext('2d');
  glow.beginPath();
  glow.arc(120, 120, 100, 0, Math.PI * 2);
  glow.clip();
  const heat = glow.createLinearGradient(0, 20, 0, 220);
  heat.addColorStop(0, '#ffe76b');
  heat.addColorStop(0.55, '#ff9a4d');
  heat.addColorStop(1, '#ff5e8a');
  glow.fillStyle = heat;
  glow.fillRect(0, 0, 240, 240);
  glow.globalCompositeOperation = 'destination-out';
  for (let y = 132; y < 220; y += 13) glow.fillRect(0, y, 240, 2 + (y - 132) * 0.07);
}

function layout() {
  W = innerWidth;
  H = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  horizonY = H * HORIZON;
  focal = W / 2 / SLOPE;
  lines = ctx.createLinearGradient(0, horizonY - 60, 0, H);
  lines.addColorStop(0, '#ffd9a0');
  lines.addColorStop(0.3, '#ff5fb0');
  lines.addColorStop(1, '#8a5cff');
  ground = ctx.createLinearGradient(0, horizonY - 30, 0, H);
  ground.addColorStop(0, '#3a1352');
  ground.addColorStop(0.28, '#1a082c');
  ground.addColorStop(1, '#07030f');
  paintSky();
  lastDistance = -1;
}

// Row 0 is the farthest; rows bunch toward the camera so the near ground gets the detail.
const distances = Float32Array.from({ length: ROWS + 1 }, (_, row) => FAR * (NEAR / FAR) ** (row / ROWS));
const heights = new Float32Array((ROWS + 1) * COLUMNS);
const flight = { distance: 0 };
let lastDistance = -1;

const ridgeLine = (x) => 0.5 + 0.28 * Math.sin(x * 0.011 + 1.3) + 0.16 * Math.sin(x * 0.027 + 4.1) + 0.06 * Math.sin(x * 0.061 + 2.2);
function ridge(parallax, amplitude, lift, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-W, horizonY + 80);
  for (let x = -W; x <= W * 2; x += 8) ctx.lineTo(x, horizonY - lift - amplitude * ridgeLine(x + flight.distance * parallax));
  ctx.lineTo(W * 2, horizonY + 80);
  ctx.closePath();
  ctx.fill();
}

function render() {
  const z = flight.distance;
  laneX = SWAY * Math.sin(z * 0.0092);
  const roll = Math.cos(z * 0.0092) * BANK;
  const eye = CAMERA_HEIGHT + 5 * Math.sin(z * 0.006);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#07030f';
  ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, H * 0.6);
  ctx.rotate(roll);
  ctx.translate(-W / 2, -H * 0.6);
  ctx.drawImage(sky, -W * 0.15, -H * 0.05);
  ctx.drawImage(sun, W / 2 - laneX * 4 - 120, horizonY - 230);
  ridge(0.015, 16, 2, '#3a1058');
  ridge(0.04, 10, -6, '#22083c');

  // Project the grid: columns sit at fixed screen positions, rows at geometric distances.
  for (let row = 0; row <= ROWS; row++) {
    const dist = distances[row];
    for (let column = 0; column < COLUMNS; column++) {
      const x = laneX + dist * SLOPE * ((2 * column) / (COLUMNS - 1) - 1);
      heights[row * COLUMNS + column] = horizonY + ((eye - height(x, z + dist)) * focal) / dist;
    }
  }
  const span = COLUMNS - 1;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = lines;
  for (let row = 0; row < ROWS; row++) {
    const far = row * COLUMNS;
    const near = far + COLUMNS;
    const depth = row / ROWS; // 0 at the horizon, 1 at the camera
    ctx.beginPath();
    for (let column = 0; column < span; column++) {
      const x0 = (W * column) / span;
      const x1 = (W * (column + 1)) / span;
      // The near edge sits a fraction lower so adjacent strips meet without a hairline.
      ctx.moveTo(x0, heights[far + column]);
      ctx.lineTo(x1, heights[far + column + 1]);
      ctx.lineTo(x1, heights[near + column + 1] + 0.75);
      ctx.lineTo(x0, heights[near + column] + 0.75);
      ctx.closePath();
    }
    ctx.fillStyle = ground;
    ctx.fill();

    const weight = 0.6 + 1.5 * depth;
    ctx.beginPath();
    ctx.moveTo(0, heights[far]);
    for (let column = 1; column <= span; column++) ctx.lineTo((W * column) / span, heights[far + column]);
    for (let column = 0; column <= span; column++) {
      const x = (W * column) / span;
      ctx.moveTo(x, heights[far + column]);
      ctx.lineTo(x, heights[near + column]);
    }
    // Far rows fade into the haze; near rows glow.
    ctx.globalAlpha = 0.16 + 0.2 * depth;
    ctx.lineWidth = weight * 3.6;
    ctx.stroke();
    ctx.globalAlpha = 0.22 + 0.78 * depth ** 0.7;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  trip.textContent = `${(z / 150).toFixed(1)} km`;
  lane.textContent = Math.abs(laneX) < 3 ? 'centre' : laneX > 0 ? 'right' : 'left';
  bank.textContent = `${roll < 0 ? '−' : '+'}${Math.abs((roll * 180) / Math.PI).toFixed(1)}°`;
}

gsap.to(flight, {
  distance: TRAVEL,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      fill.style.transform = `scaleX(${self.progress})`;
      tape.textContent = `00:${String(Math.round(self.progress * 30)).padStart(2, '0')}`;
    },
  },
});

layout();
new ResizeObserver(layout).observe(canvas);
requestAnimationFrame(function frame() {
  // Nothing moves between scrolls, so only draw when the flight has advanced.
  if (flight.distance !== lastDistance) {
    lastDistance = flight.distance;
    render();
  }
  requestAnimationFrame(frame);
});
