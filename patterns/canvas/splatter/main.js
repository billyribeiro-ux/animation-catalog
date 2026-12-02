/**
 * Paint splatter. A burst is built once, when it is thrown, and described only by numbers: a
 * lobed core, a cloud of drops with their own bearing, distance and delay, satellites that pop
 * when a drop lands, and drips that run from the lower edge of the core. Every frame each burst
 * is redrawn from those numbers at its current age, so the wall can stay bounded: when a
 * seventh splat lands, the oldest fades away.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROPS = [110, 160]; // drops thrown by one burst: fewest and most
const REACH = [40, 270]; // px a drop flies at 720 high: the laziest and the liveliest
const DRIPS = [5, 10]; // drips running from one burst: fewest and most
const DRIP_LENGTH = [40, 170]; // px a drip reaches at 720 high: shortest and longest
const DRIP_TIME = 1.4; // seconds a drip takes to run its course
const KEEP = 6; // splats kept on the wall before the oldest starts to fade
const FADE = 0.8; // seconds the oldest splat takes to fade
const INKS = ['#e8452c', '#1f4fd8', '#f2b134', '#138a72', '#d8327a', '#141414'];
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');

const clamp = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);
const settle = (t) => 1 - (1 - t) ** 3;
// The core lands with a small overshoot.
const pop = (t) => {
  const c = 2.4;
  t = clamp(t) - 1;
  return 1 + (c + 1) * t ** 3 + c * t ** 2;
};
const between = (range) => range[0] + Math.random() * (range[1] - range[0]);
const SHADES = INKS.map((hex) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (shift) => Math.max(0, ((n >> shift) & 255) - 46);
  return `rgb(${c(16)}, ${c(8)}, ${c(0)})`;
});

let W = 0;
let H = 0;
let unit = 1;
let dpr = 1;
function layout() {
  W = hero.clientWidth;
  H = hero.clientHeight;
  unit = H / 720;
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
}

const bursts = [];
let ink = 0;
function throwPaint(x, y, when) {
  const drops = [];
  for (let i = 0, count = between(DROPS) | 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const power = Math.random() ** 2.2;
    drops.push({
      dx: Math.cos(angle),
      dy: Math.sin(angle),
      reach: (REACH[0] + (REACH[1] - REACH[0]) * power) * unit,
      size: (1.5 + Math.random() * 5.5) * (1 - power * 0.55) * unit,
      delay: Math.random() * 0.16,
      satellites: Math.random() < 0.3 ? 2 + ((Math.random() * 3) | 0) : 0,
      seed: Math.random() * 100,
    });
  }
  const drips = [];
  for (let i = 0, count = between(DRIPS) | 0; i < count; i++) {
    drips.push({ offset: (Math.random() - 0.5) * 1.3, length: between(DRIP_LENGTH) * unit, width: (2.6 + Math.random() * 3.4) * unit, delay: 0.15 + Math.random() * 0.55 });
  }
  bursts.push({
    x,
    y,
    ink,
    when,
    alpha: 1,
    radius: (58 + Math.random() * 46) * unit,
    spin: Math.random() * Math.PI * 2,
    lobes: Float32Array.from({ length: 20 }, () => 0.78 + Math.random() * 0.44),
    drops,
    drips,
  });
  ink = (ink + 1) % INKS.length;
}

// One path holds everything the burst has painted; it is filled twice, once as a darker
// impression nudged down and once in its own colour, which gives the paint a little relief.
function trace(s, age, lift) {
  const radius = s.radius * pop(age / 0.3);
  ctx.beginPath();
  const { lobes } = s;
  const edge = (k) => {
    const r = radius * lobes[k % lobes.length];
    const angle = s.spin + ((k % lobes.length) / lobes.length) * Math.PI * 2;
    return [s.x + Math.cos(angle) * r, s.y + Math.sin(angle) * r + lift];
  };
  // The outline curves through the midpoints of neighbouring lobes.
  let [mx, my] = [(edge(0)[0] + edge(1)[0]) / 2, (edge(0)[1] + edge(1)[1]) / 2];
  ctx.moveTo(mx, my);
  for (let k = 1; k <= lobes.length; k++) {
    const [x, y] = edge(k);
    const [nx, ny] = edge(k + 1);
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  ctx.closePath();

  for (const drop of s.drops) {
    const p = clamp((age - drop.delay) / 0.42);
    if (p <= 0) continue;
    const travel = settle(p) * drop.reach;
    const x = s.x + drop.dx * travel;
    const y = s.y + drop.dy * travel + lift;
    const heading = Math.atan2(drop.dy, drop.dx);
    if (p < 1) {
      // In flight a drop stretches along its bearing; it rounds off as it lands.
      const stretch = 1 + 2.6 * (1 - p);
      ctx.ellipse(x, y, drop.size * 1.4 * stretch, (drop.size * 1.4) / Math.sqrt(stretch), heading, 0, Math.PI * 2);
    } else {
      ctx.ellipse(x, y, drop.size * 1.35, drop.size, heading, 0, Math.PI * 2);
      for (let n = 0; n < drop.satellites; n++) {
        const angle = drop.seed + n * 2.4;
        const reach = drop.size * (2.2 + ((drop.seed * 7 + n * 1.3) % 1) * 2.4);
        ctx.moveTo(x + Math.cos(angle) * reach + drop.size * 0.4, y + Math.sin(angle) * reach);
        ctx.arc(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, drop.size * 0.32, 0, Math.PI * 2);
      }
    }
  }

  for (const drip of s.drips) {
    const length = drip.length * settle(clamp((age - drip.delay) / DRIP_TIME));
    if (length <= 0) continue;
    const x = s.x + drip.offset * radius;
    const top = s.y + radius * Math.sqrt(Math.max(0, 1 - drip.offset * drip.offset)) * 0.9 + lift;
    const w = drip.width;
    ctx.moveTo(x - w / 2, top);
    ctx.lineTo(x + w / 2, top);
    ctx.lineTo(x + w * 0.34, top + length);
    ctx.moveTo(x + w * 0.62, top + length);
    ctx.arc(x, top + length, w * 0.62, 0, Math.PI * 2);
  }
}

hero.addEventListener('pointerdown', (event) => throwPaint(event.clientX, event.clientY, performance.now()));

layout();
// Three splats are already dry when the page opens.
throwPaint(W * 0.68, H * 0.34, -20000);
throwPaint(W * 0.5, H * 0.72, -20000);
throwPaint(W * 0.86, H * 0.76, -20000);
new ResizeObserver(layout).observe(hero);

let last = performance.now();
let shown = -1;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (let i = bursts.length - 1; i >= 0; i--) if (bursts[i].alpha <= 0) bursts.splice(i, 1);
  if (bursts.length > KEEP) bursts[0].alpha -= dt / FADE;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  for (const s of bursts) {
    const age = (now - s.when) / 1000;
    ctx.globalAlpha = Math.min(1, Math.max(0, s.alpha));
    ctx.fillStyle = SHADES[s.ink];
    trace(s, age, 5 * unit);
    ctx.fill();
    ctx.fillStyle = INKS[s.ink];
    trace(s, age, 0);
    ctx.fill();
  }
  if (shown !== bursts.length) {
    shown = bursts.length;
    readout.textContent = String(bursts.length).padStart(2, '0');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
