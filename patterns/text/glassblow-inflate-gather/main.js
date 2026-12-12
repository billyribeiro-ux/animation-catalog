/**
 * Glassblow inflate. A molten gather hangs on the blowpipe, sags and drips, then inflates
 * into a bubble whose thinning glowing wall is the display word: the headline appears inside
 * an expanding circle, hot and white-cored, and cools from furnace-orange to settled amber
 * before it cracks off and the loop restarts. Canvas draws the heat, the pipe and the
 * bubble; the headline is DOM type revealed by a clip-path that tracks the bubble radius.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GATHER_END = 1.3; // seconds the gather grows, sags and drips
const INFLATE_START = 0.75; // the bubble starts swelling through the gather's final sag
const INFLATE_END = 3.35; // seconds the bubble takes to inflate to full size
const SET_END = 6.3; // seconds into the cool-down the glass is set
const HOLD_END = 7.5; // seconds the set word rests before it cracks off
const LOOP = 8.4; // total loop; the word cracks off in the last 0.9s
const EMBER_RATE = 16; // furnace embers per second at rest
const BURST_RATE = 110; // extra embers per second while the bubble inflates
const EMBER_MAX = 170;
const TIP = [0.155, 0.42]; // blowpipe tip, as a fraction of the frame — kept left of the type column
const COOL_STOPS = [
  [0, '#fff3e4'],
  [0.38, '#ffce96'],
  [0.72, '#eda45e'],
  [1, '#e6d9bd'],
]; // headline colour, hot to settled
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const h1 = document.querySelector('[data-word]');
const wallEl = document.querySelector('[data-wall]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let tipX = 0;
let tipY = 0;
let h1x = 0;
let h1y = 0;
let maxR = 100;

// Pre-rendered ember sprite: a bright core with a soft orange skirt.
const sprite = document.createElement('canvas');
sprite.width = 64;
sprite.height = 64;
{
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 214, 150, 1)');
  grad.addColorStop(0.35, 'rgba(255, 130, 40, 0.55)');
  grad.addColorStop(1, 'rgba(255, 100, 20, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
}

const embers = [];
const drop = { x: 0, y: 0, vy: 0, life: 0 };
let spawnAcc = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  tipX = width * TIP[0];
  tipY = height * TIP[1];
  const box = h1.getBoundingClientRect();
  h1x = box.left;
  h1y = box.top;
  const corners = [
    [box.left, box.top],
    [box.right, box.top],
    [box.left, box.bottom],
    [box.right, box.bottom],
  ];
  maxR = 0;
  for (const [x, y] of corners) maxR = Math.max(maxR, Math.hypot(x - tipX, y - tipY));
  maxR += 50;
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const COOL_RGB = COOL_STOPS.map(([at, hex]) => [at, hexToRgb(hex)]);
function coolColor(cool) {
  let a = COOL_RGB[0];
  let b = COOL_RGB[COOL_RGB.length - 1];
  for (let i = 0; i < COOL_RGB.length - 1; i++) {
    if (cool >= COOL_RGB[i][0] && cool <= COOL_RGB[i + 1][0]) {
      a = COOL_RGB[i];
      b = COOL_RGB[i + 1];
      break;
    }
  }
  const k = (cool - a[0]) / Math.max(0.0001, b[0] - a[0]);
  const c = a[1].map((v, i) => Math.round(v + (b[1][i] - v) * k));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function spawnEmber(atTip) {
  if (embers.length >= EMBER_MAX) embers.shift();
  if (atTip) {
    embers.push({
      x: tipX + (Math.random() - 0.5) * 30,
      y: tipY + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.7) * 60, // drift left of the type column
      vy: -60 - Math.random() * 130,
      size: 10 + Math.random() * 18,
      ttl: 0.9 + Math.random() * 1.2,
      age: 0,
      seed: Math.random() * 9,
    });
  } else {
    embers.push({
      x: width * (0.03 + Math.random() * 0.2),
      y: height * 1.03,
      vx: (Math.random() - 0.6) * 14,
      vy: -(height * (0.05 + Math.random() * 0.13)),
      size: 8 + Math.random() * 16,
      ttl: 2.6 + Math.random() * 1.6,
      age: 0,
      seed: Math.random() * 9,
    });
  }
}

let lastNow = 0;
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0, now - lastNow));
  lastNow = now;
  const t = now % LOOP;
  draw(t, dt, now);
  requestAnimationFrame(frame);
}

function draw(t, dt, now) {
  const gatherK = clamp01(t / GATHER_END);
  const inflateK = clamp01((t - INFLATE_START) / (INFLATE_END - INFLATE_START));
  const cool = clamp01((t - INFLATE_END) / (SET_END - INFLATE_END));
  const crackK = clamp01((t - HOLD_END) / (LOOP - HOLD_END));
  // The reveal tracks the bubble linearly, so early, mid and settled reads stay distinct.
  const q = inflateK;

  // Headline: revealed by a circle that tracks the bubble, cooling as the wall thins.
  const r = Math.min(maxR, q * maxR * 1.03);
  if (crackK > 0) h1.style.clipPath = 'none';
  else h1.style.clipPath = `circle(${r.toFixed(1)}px at ${(tipX - h1x).toFixed(1)}px ${(tipY - h1y).toFixed(1)}px)`;
  h1.style.color = cool > 0 ? coolColor(cool) : '#fff3e4';
  const b1 = Math.round(70 - 42 * cool);
  const a1 = (0.95 - 0.66 * cool).toFixed(2);
  const b2 = Math.round(22 - 12 * cool);
  const a2 = (0.9 - 0.68 * cool).toFixed(2);
  h1.style.textShadow = `0 0 ${b1}px rgba(255, 128, 28, ${a1}), 0 0 ${b2}px rgba(255, 180, 110, ${a2})`;
  h1.style.opacity = String(1 - crackK);
  h1.style.transform = `translateY(${(30 * crackK * crackK).toFixed(1)}px) rotate(${(1.4 * crackK * crackK).toFixed(2)}deg)`;
  wallEl.textContent = (6.4 - 4.3 * q).toFixed(1);

  // Embers: a steady furnace stream, plus a burst while the bubble is young.
  const rate = EMBER_RATE + (inflateK > 0 && inflateK < 0.7 ? BURST_RATE * (1 - inflateK / 0.7) : 0);
  spawnAcc += rate * dt;
  while (spawnAcc >= 1) {
    spawnAcc -= 1;
    spawnEmber(inflateK > 0 && inflateK < 0.5);
  }
  for (let i = embers.length - 1; i >= 0; i--) {
    const e = embers[i];
    e.age += dt;
    if (e.age >= e.ttl) {
      embers.splice(i, 1);
      continue;
    }
    e.x += (e.vx + Math.sin(e.seed + now * 2) * 12) * dt;
    e.y += e.vy * dt;
  }
  if (drop.life > 0) {
    drop.vy += 900 * dt;
    drop.y += drop.vy * dt;
    drop.life -= dt * 0.9;
  } else if (gatherK > 0.9 && gatherK < 1) {
    drop.x = tipX;
    drop.y = tipY + 26 * gatherK * gatherK + 44;
    drop.vy = 60;
    drop.life = 1;
  }

  ctx.clearRect(0, 0, width, height);

  // Blowpipe: a dark rod from the left edge ending in a nozzle at the tip.
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#191009';
  ctx.fillRect(0, tipY - 7, tipX, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(0, tipY - 7, tipX, 2);
  ctx.fillStyle = '#241610';
  ctx.fillRect(tipX - 12, tipY - 10, 16, 20);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Furnace glow breathing in the lower-left corner.
  const furnace = ctx.createRadialGradient(width * 0.08, height * 1.05, 0, width * 0.08, height * 1.05, height * 0.95);
  furnace.addColorStop(0, `rgba(255, 84, 22, ${(0.17 + 0.05 * Math.sin(t * 1.3)).toFixed(3)})`);
  furnace.addColorStop(1, 'rgba(255, 84, 22, 0)');
  ctx.fillStyle = furnace;
  ctx.fillRect(0, 0, width, height);

  // Radiant heat washing out from the tip while the glass is hot and moving.
  const wash = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, maxR * 1.1);
  const washA = 0.05 + 0.07 * (1 - cool) * (t < SET_END ? 1 : 0);
  wash.addColorStop(0, `rgba(255, 120, 40, ${washA.toFixed(3)})`);
  wash.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  // Tip glow: brightest while the gather is wet, fading as the glass sets.
  const tipA = t < GATHER_END ? 0.85 : t < INFLATE_END ? 0.65 : Math.max(0, 0.4 - cool * 0.4);
  const tipGlow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 80);
  tipGlow.addColorStop(0, `rgba(255, 190, 110, ${tipA.toFixed(2)})`);
  tipGlow.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = tipGlow;
  ctx.fillRect(tipX - 80, tipY - 80, 160, 160);

  // The bubble: thinning wall, bright rim, a highlight arc near the crown.
  if (inflateK > 0) {
    const ba = Math.min(1, 1 - clamp01((t - INFLATE_END) / 0.5));
    if (ba > 0) {
      const R = q * maxR;
      const fill = ctx.createRadialGradient(tipX, tipY, R * 0.2, tipX, tipY, R);
      fill.addColorStop(0, `rgba(255, 150, 60, ${(0.13 * ba).toFixed(3)})`);
      fill.addColorStop(0.72, `rgba(255, 120, 40, ${(0.06 * ba).toFixed(3)})`);
      fill.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(tipX, tipY, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 205, 150, ${((0.85 - 0.6 * q) * ba).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 235, 200, ${(0.3 * ba).toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(tipX, tipY, R * 0.86, -2.3, -1.2);
      ctx.stroke();
    }
  }

  // The gather: a swelling molten blob that sags under its own weight and drips.
  if (t < GATHER_END) {
    const rB = 16 + 40 * (1 - Math.pow(1 - gatherK, 2));
    const sag = 26 * gatherK * gatherK;
    const blob = ctx.createRadialGradient(tipX, tipY + sag - rB * 0.3, rB * 0.1, tipX, tipY + sag, rB * 1.2);
    blob.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
    blob.addColorStop(0.55, 'rgba(255, 150, 50, 0.8)');
    blob.addColorStop(1, 'rgba(230, 90, 20, 0)');
    ctx.fillStyle = blob;
    ctx.beginPath();
    ctx.ellipse(tipX, tipY + sag, rB, rB * (1 + 0.35 * gatherK), 0, 0, Math.PI * 2);
    ctx.fill();
    if (gatherK > 0.5) {
      const len = 34 * clamp01((gatherK - 0.5) / 0.4);
      const drip = ctx.createLinearGradient(tipX, tipY + sag, tipX, tipY + sag + len);
      drip.addColorStop(0, 'rgba(255, 200, 120, 0.9)');
      drip.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = drip;
      ctx.beginPath();
      ctx.ellipse(tipX, tipY + sag + len * 0.5, rB * 0.32, len * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The falling drop, then embers, both as sprite blits.
  if (drop.life > 0) {
    ctx.globalAlpha = Math.min(1, drop.life);
    ctx.drawImage(sprite, drop.x - 12, drop.y - 12, 24, 24);
  }
  for (const e of embers) {
    const fade = Math.min(1, (e.ttl - e.age) / 0.5, e.age / 0.2);
    ctx.globalAlpha = fade * 0.85;
    ctx.drawImage(sprite, e.x - e.size / 2, e.y - e.size / 2, e.size, e.size);
  }
  ctx.restore();
}

layout();
draw(0, 0, 0);
document.fonts.ready.then(layout);
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
