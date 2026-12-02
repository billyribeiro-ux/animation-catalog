/**
 * Dust in a shaft of light. Each mote carries a depth, and depth sets its size, its speed and
 * how much it twinkles. The beam is real geometry shared with the CSS shaft: a mote lights up
 * only while it is inside one of the four window slats, so the light becomes visible where
 * dust crosses it. Sprites are pre-rendered discs; the frame loop only moves and blits.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 2600; // motes in the volume
const BOKEH = 18; // large out-of-focus motes drifting closest to the lens
const WIND = [22, 40]; // px/s drift along the beam: smallest and largest motes
const TWINKLE = 1.3; // rad/s base speed of each mote's brightness flicker
const BEAM = { x: 0.74, width: 0.42, to: [0.36, 1.05] }; // shaft top as a share of the width, half-width as a share of the height, where it points
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const beam = document.querySelector('[data-beam]');
const ctx = canvas.getContext('2d');

// Two sizes of the same soft disc: the small one is a pre-rendered miniature, so tiny motes
// do not shimmer from downsampling a large sprite.
const disc = (size) => {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = size;
  const paint = sprite.getContext('2d');
  const glow = paint.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  glow.addColorStop(0, 'rgba(255, 240, 214, 1)');
  glow.addColorStop(0.35, 'rgba(255, 232, 200, 0.5)');
  glow.addColorStop(1, 'rgba(255, 220, 190, 0)');
  paint.fillStyle = glow;
  paint.fillRect(0, 0, size, size);
  return sprite;
};
const BIG = disc(64);
const SMALL = disc(16);

const px = new Float32Array(COUNT);
const py = new Float32Array(COUNT);
const depth = new Float32Array(COUNT);
const phase = new Float32Array(COUNT);
const radius = new Float32Array(COUNT);
let seed = 29;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < COUNT; i++) {
  const near = i < BOKEH;
  depth[i] = near ? 1 : random() ** 1.6;
  phase[i] = random() * Math.PI * 2;
  radius[i] = near ? 46 + random() * 70 : 1.1 + depth[i] * 2.6;
}

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
let originX = 0;
let originY = 0;
let alongX = 0;
let alongY = 0;
let acrossX = 0;
let acrossY = 0;
let halfWidth = 0;
let beamLength = 1;

function layout() {
  W = hero.clientWidth;
  H = hero.clientHeight;
  unit = H / 720;
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);

  // Beam axis: from the top of the frame toward the floor, with its perpendicular.
  originX = BEAM.x * W;
  originY = -0.08 * H;
  const toX = BEAM.to[0] * W;
  const toY = BEAM.to[1] * H;
  beamLength = Math.hypot(toX - originX, toY - originY);
  alongX = (toX - originX) / beamLength;
  alongY = (toY - originY) / beamLength;
  acrossX = -alongY;
  acrossY = alongX;
  halfWidth = BEAM.width * H;

  // Hand the same geometry to the CSS shaft.
  beam.style.left = `${originX}px`;
  beam.style.width = `${halfWidth * 2}px`;
  beam.style.height = `${beamLength}px`;
  beam.style.transform = `translateX(-50%) rotate(${Math.atan2(-alongX, alongY)}rad)`;

  for (let i = 0; i < COUNT; i++) {
    px[i] = random() * W;
    py[i] = random() * H;
  }
}

const smooth = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < COUNT; i++) {
    const z = depth[i];
    const speed = (WIND[0] + (WIND[1] - WIND[0]) * z) * unit;
    const r = radius[i] * unit;
    const wobble = phase[i];
    let x = px[i] + (alongX * speed + Math.sin(py[i] * 0.013 + time * 0.4 + wobble) * speed * 0.55) * dt;
    let y = py[i] + (alongY * speed + Math.cos(px[i] * 0.011 + time * 0.33 + wobble * 1.7) * speed * 0.45) * dt;
    const margin = r + 4;
    if (x < -margin) x += W + margin * 2;
    else if (x > W + margin) x -= W + margin * 2;
    if (y < -margin) y += H + margin * 2;
    else if (y > H + margin) y -= H + margin * 2;
    px[i] = x;
    py[i] = y;

    // Inside the shaft: position across the beam decides the slat, distance along it the fade.
    const dx = x - originX;
    const dy = y - originY;
    const across = dx * acrossX + dy * acrossY;
    const slat = ((across / halfWidth + 0.5) * 4) % 1;
    const lit =
      across > -halfWidth && across < halfWidth
        ? smooth(0.04, 0.2, slat) * (1 - smooth(0.76, 0.9, slat)) * (1 - smooth(0.5, 0.9, (dx * alongX + dy * alongY) / beamLength))
        : 0;
    const twinkle = 0.55 + 0.45 * Math.sin(time * TWINKLE * (0.6 + z) + wobble * 6.283);

    if (i < BOKEH) {
      ctx.globalAlpha = 0.035 + lit * 0.09 * twinkle;
      ctx.drawImage(BIG, x - r, y - r, r * 2, r * 2);
      continue;
    }
    const alpha = 0.05 + 0.2 * z + lit * (0.35 + 0.6 * z) * twinkle;
    ctx.globalAlpha = alpha;
    ctx.drawImage(SMALL, x - r, y - r, r * 2, r * 2);
    if (lit > 0.3) {
      // A faint halo makes a lit mote read as a point of light rather than a pale dot.
      ctx.globalAlpha = alpha * 0.3 * lit;
      ctx.drawImage(BIG, x - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
    }
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

layout();
new ResizeObserver(layout).observe(hero);
requestAnimationFrame(frame);
