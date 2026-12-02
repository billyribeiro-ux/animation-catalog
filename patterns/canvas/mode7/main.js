/**
 * Mode 7 floor mapping in the style of 16-bit console racers. The circuit is one flat picture:
 * for each scanline below the horizon every pixel lies at the same distance, so the row is
 * sampled with a linear sweep across that picture. Scroll drives the kart along the centre line
 * of the road, the heading follows the tangent, and the sky is a panorama that slides with the
 * turn.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PICTURE = [480, 270]; // internal resolution; CSS scales it up with soft pixels
const HORIZON = 0.34; // share of the frame that is sky
const CAMERA_HEIGHT = 22; // height of the eye above the road, in texture pixels
const FOCAL = 300; // projection distance in picture pixels: larger flattens the view
const FOV = 0.6; // half-width of the camera plane: larger is a wider lens
const HAZE = [230, 520]; // road distances (texture pixels) where the haze starts and is total
const ROAD = [62, 50]; // width of the curbs and of the asphalt, in texture pixels
const RADIUS = [196, 150, 204, 162, 186, 140, 198, 168]; // circuit radius at evenly spaced bearings
const LAP = 0.6; // share of the circuit driven by one full scroll
const START_OFFSET = -46; // texture pixels before the finish line where the drive begins
const SCRUB = 0.6; // seconds the kart lags behind the scroll
const METRES_PER_PIXEL = 3; // odometer scale
// ---------------------------------------------------------------------------------------------

const SIZE = 512;
const SAMPLES = 720;
const pathX = new Float32Array(SAMPLES);
const pathY = new Float32Array(SAMPLES);
const lengths = new Float32Array(SAMPLES + 1);
const controls = RADIUS.map((radius, index) => {
  const angle = (index / RADIUS.length) * Math.PI * 2;
  return [256 + Math.cos(angle) * radius, 256 + Math.sin(angle) * radius];
});
const spline = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
for (let i = 0; i < SAMPLES; i++) {
  const at = (i / SAMPLES) * controls.length;
  const k = Math.floor(at);
  const t = at - k;
  const p = (n) => controls[(k + n + controls.length) % controls.length];
  pathX[i] = spline(p(-1)[0], p(0)[0], p(1)[0], p(2)[0], t);
  pathY[i] = spline(p(-1)[1], p(0)[1], p(1)[1], p(2)[1], t);
}
for (let i = 1; i <= SAMPLES; i++) {
  lengths[i] = lengths[i - 1] + Math.hypot(pathX[i % SAMPLES] - pathX[i - 1], pathY[i % SAMPLES] - pathY[i - 1]);
}
const TOTAL = lengths[SAMPLES];
const START = TOTAL + START_OFFSET;

// Position and heading at a distance along the centre line; the heading is taken over a short
// chord so it does not wobble with the sampling.
function pose(distance) {
  let i = 1;
  while (i < SAMPLES && lengths[i] < distance) i++;
  const share = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
  const wrap = (n) => ((n % SAMPLES) + SAMPLES) % SAMPLES;
  const ahead = wrap(i + 2);
  const behind = wrap(i - 3);
  return {
    x: pathX[i - 1] + (pathX[wrap(i)] - pathX[i - 1]) * share,
    y: pathY[i - 1] + (pathY[wrap(i)] - pathY[i - 1]) * share,
    heading: Math.atan2(pathY[ahead] - pathY[behind], pathX[ahead] - pathX[behind]),
  };
}

// The ground picture: grass, scenery, then the road stroked along the centre line.
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sheet = document.createElement('canvas');
sheet.width = sheet.height = SIZE;
const brush = sheet.getContext('2d');
brush.fillStyle = '#5ab64d';
brush.fillRect(0, 0, SIZE, SIZE);
brush.fillStyle = '#52ae46';
for (let y = 0; y < SIZE; y += 16) brush.fillRect(0, y, SIZE, 8);
brush.fillStyle = '#ead9a4';
[[300, 190, 26, 14, 0.4], [240, 330, 30, 16, -0.3], [160, 290, 22, 13, 0]].forEach(([x, y, rx, ry, turn]) => {
  brush.beginPath();
  brush.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  brush.fill();
});
brush.lineWidth = 5;
brush.strokeStyle = '#e9d9a4';
brush.fillStyle = '#4fb0ea';
brush.beginPath();
brush.ellipse(205, 205, 36, 24, Math.PI / 4, 0, Math.PI * 2);
brush.fill();
brush.fillStyle = '#8fd2f6';
brush.beginPath();
brush.ellipse(198, 212, 12, 5, Math.PI / 4, 0, Math.PI * 2);
brush.fill();
for (let i = 0; i < 110; i++) {
  const inner = random() < 0.4;
  const angle = random() * Math.PI * 2;
  const radius = inner ? 22 + random() * 62 : 246 + random() * 8;
  const x = 256 + Math.cos(angle) * radius;
  const y = 256 + Math.sin(angle) * radius;
  const size = 4 + random() * 4;
  brush.fillStyle = '#1f6e3b';
  brush.beginPath();
  brush.arc(x, y, size, 0, Math.PI * 2);
  brush.fill();
  brush.fillStyle = '#2f8f4e';
  brush.beginPath();
  brush.arc(x - size * 0.35, y - size * 0.35, size * 0.45, 0, Math.PI * 2);
  brush.fill();
}
const stroke = (width, color, dash) => {
  brush.lineWidth = width;
  brush.strokeStyle = color;
  brush.lineJoin = 'round';
  brush.lineCap = 'butt';
  brush.setLineDash(dash || []);
  brush.beginPath();
  brush.moveTo(pathX[0], pathY[0]);
  for (let i = 1; i < SAMPLES; i++) brush.lineTo(pathX[i], pathY[i]);
  brush.closePath();
  brush.stroke();
};
stroke(ROAD[0], '#f6f1e6');
stroke(ROAD[0], '#e8402a', [14, 14]);
stroke(ROAD[1], '#474b56');
stroke(ROAD[1] - 5, '#525763');
stroke(30, 'rgba(30, 32, 38, 0.28)');
stroke(2, '#f4e7b0', [16, 22]);
brush.setLineDash([]);
brush.translate(pathX[0], pathY[0]);
brush.rotate(Math.atan2(pathY[1] - pathY[0], pathX[1] - pathX[0]));
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 8; col++) {
    brush.fillStyle = (row + col) % 2 ? '#17181c' : '#f6f1e6';
    brush.fillRect(col * 6 - 24, row * 6 - 9, 6, 6);
  }
}
const tex = new Uint32Array(brush.getImageData(0, 0, SIZE, SIZE).data.buffer);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dot = document.querySelector('[data-dot]');
document.querySelector('[data-route]').setAttribute('d', `M${pathX[0]} ${pathY[0]}${Array.from({ length: SAMPLES / 8 }, (_, i) => `L${pathX[i * 8]} ${pathY[i * 8]}`).join('')}Z`);

const PANORAMA = 1440;
const HAZE_COLOR = [253, 242, 213];
const HAZE_PACK = (0xff000000 | (HAZE_COLOR[2] << 16) | (HAZE_COLOR[1] << 8) | HAZE_COLOR[0]) >>> 0;
const sky = document.createElement('canvas');
let W = 0;
let H = 0;
let horizonY = 0;
let floorImage;
let buf;

// A tiling sky: gradient, sun, clouds and two ranges of hills, all seamless at the edges.
function paintSky() {
  const top = Math.max(1, horizonY);
  sky.width = PANORAMA;
  sky.height = top;
  const paint = sky.getContext('2d');
  const gradient = paint.createLinearGradient(0, 0, 0, top);
  gradient.addColorStop(0, '#2f8fdc');
  gradient.addColorStop(0.62, '#9ad7f3');
  gradient.addColorStop(1, '#fdf2d5');
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, PANORAMA, top);
  paint.fillStyle = 'rgba(255, 246, 216, 0.55)';
  paint.beginPath();
  paint.arc(980, top * 0.3, top * 0.42, 0, Math.PI * 2);
  paint.fill();
  paint.fillStyle = '#fffbe6';
  paint.beginPath();
  paint.arc(980, top * 0.3, top * 0.2, 0, Math.PI * 2);
  paint.fill();
  seed = 5;
  // Each cloud is drawn twice, one panorama apart, so the sky tiles without a seam.
  for (let i = 0; i < 9; i++) {
    const x = random() * PANORAMA;
    const y = top * (0.14 + random() * 0.5);
    const w = 60 + random() * 110;
    const puffs = [random(), random(), random()];
    for (const at of [x, x - PANORAMA]) {
      paint.fillStyle = 'rgba(255, 255, 255, 0.88)';
      paint.beginPath();
      paint.ellipse(at, y, w / 2, 9 + puffs[0] * 5, 0, 0, Math.PI * 2);
      paint.ellipse(at - w * 0.22, y - 7, w * 0.24, 10 + puffs[1] * 4, 0, 0, Math.PI * 2);
      paint.ellipse(at + w * 0.2, y - 8, w * 0.2, 9 + puffs[2] * 4, 0, 0, Math.PI * 2);
      paint.fill();
    }
  }
  const range = (lift, amp, color, k) => {
    paint.fillStyle = color;
    paint.beginPath();
    paint.moveTo(0, top);
    for (let x = 0; x <= PANORAMA; x += 6) {
      const wave = 0.5 + 0.28 * Math.sin((x / PANORAMA) * Math.PI * 2 * k + 1.3) + 0.14 * Math.sin((x / PANORAMA) * Math.PI * 2 * (k + 4) + 4.1) + 0.08 * Math.sin((x / PANORAMA) * Math.PI * 2 * (k * 2 + 5) + 2.2);
      paint.lineTo(x, top - lift - amp * wave);
    }
    paint.lineTo(PANORAMA, top);
    paint.closePath();
    paint.fill();
  };
  range(2, top * 0.3, '#a9cbe4', 3);
  range(-2, top * 0.17, '#78b48f', 5);
}

function layout() {
  W = PICTURE[0];
  H = Math.max(170, Math.min(420, Math.round((PICTURE[0] * innerHeight) / innerWidth)));
  horizonY = Math.round(H * HORIZON);
  canvas.width = W;
  canvas.height = H;
  floorImage = ctx.createImageData(W, H - horizonY);
  buf = new Uint32Array(floorImage.data.buffer);
  paintSky();
  render();
}

// Rear view of the kart: flat shapes, leaning with the steering.
function drawCar(steer) {
  ctx.save();
  ctx.translate(W / 2, H - 26);
  ctx.rotate(steer * 0.45);
  ctx.fillStyle = 'rgba(20, 24, 32, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 13, 36, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f1ea';
  ctx.beginPath();
  ctx.arc(0, -8, 8, Math.PI, 0);
  ctx.fill();
  const round = (x, y, w, h, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  round(-31, -7, 14, 21, 4, '#17181c');
  round(17, -7, 14, 21, 4, '#17181c');
  round(-27, 1, 6, 8, 1, '#8b8f99');
  round(21, 1, 6, 8, 1, '#8b8f99');
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo(-23, 10);
  ctx.lineTo(-17, -10);
  ctx.quadraticCurveTo(0, -17, 17, -10);
  ctx.lineTo(23, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6f1e6';
  ctx.fillRect(-3, -13, 6, 23);
  round(-22, 7, 44, 5, 2, '#c93a0c');
  round(-7, 4, 14, 7, 1, '#f6f1e6');
  ctx.fillStyle = '#17181c';
  ctx.fillRect(-7, 7, 14, 2);
  round(-27, -20, 54, 5, 2, '#17181c');
  ctx.fillRect(-20, -15, 4, 8);
  ctx.fillRect(16, -15, 4, 8);
  ctx.restore();
}

const drive = { distance: START };
const odo = document.querySelector('[data-odo]');
let lastDistance = -1;

function render() {
  const here = pose(drive.distance);
  const shift = Math.round(((((-here.heading / (Math.PI * 2)) % 1) + 1) % 1) * PANORAMA);
  ctx.drawImage(sky, -shift, 0);
  ctx.drawImage(sky, PANORAMA - shift, 0);

  const cosA = Math.cos(here.heading);
  const sinA = Math.sin(here.heading);
  const leftX = cosA + sinA * FOV;
  const leftY = sinA - cosA * FOV;
  const rightX = cosA - sinA * FOV;
  const rightY = sinA + cosA * FOV;
  const rows = H - horizonY;
  for (let y = 0; y < rows; y++) {
    const dist = (CAMERA_HEIGHT * FOCAL) / (y + 1);
    const haze = (dist - HAZE[0]) / (HAZE[1] - HAZE[0]);
    const at = y * W;
    if (haze >= 1) {
      buf.fill(HAZE_PACK, at, at + W);
      continue;
    }
    const stepX = (dist * (rightX - leftX)) / W;
    const stepY = (dist * (rightY - leftY)) / W;
    let fx = here.x + dist * leftX + SIZE * 16;
    let fy = here.y + dist * leftY + SIZE * 16;
    if (haze <= 0) {
      for (let x = 0; x < W; x++, fx += stepX, fy += stepY) buf[at + x] = tex[(((fy | 0) & 511) << 9) | ((fx | 0) & 511)];
    } else {
      for (let x = 0; x < W; x++, fx += stepX, fy += stepY) {
        const p = tex[(((fy | 0) & 511) << 9) | ((fx | 0) & 511)];
        const r = p & 255;
        const g = (p >>> 8) & 255;
        const b = (p >>> 16) & 255;
        buf[at + x] = 0xff000000 | ((b + (HAZE_COLOR[2] - b) * haze) << 16) | ((g + (HAZE_COLOR[1] - g) * haze) << 8) | (r + (HAZE_COLOR[0] - r) * haze);
      }
    }
  }
  ctx.putImageData(floorImage, 0, horizonY);

  // The kart leans into the bend that is just ahead.
  let steer = pose(drive.distance + 30).heading - here.heading;
  steer = Math.atan2(Math.sin(steer), Math.cos(steer));
  drawCar(steer);

  const travelled = drive.distance - START;
  dot.setAttribute('cx', here.x);
  dot.setAttribute('cy', here.y);
  odo.textContent = `${(travelled * METRES_PER_PIXEL / 1000).toFixed(2)} km`;
}

gsap.to(drive, {
  distance: START + TOTAL * LAP,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

layout();
new ResizeObserver(layout).observe(canvas);
requestAnimationFrame(function frame() {
  // Still between scrolls: only draw when the kart has moved.
  if (drive.distance !== lastDistance) {
    lastDistance = drive.distance;
    render();
  }
  requestAnimationFrame(frame);
});
