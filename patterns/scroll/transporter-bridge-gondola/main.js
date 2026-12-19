/**
 * Transporter bridge gondola. A side view of the whole bridge drawn on canvas: towers, high
 * span, catenary cables and approach decks stand fixed while a hanging gondola cradle, hung
 * from a trolley on the span by long rods, ferries cars across at deck level. Scroll scrubs
 * the crossing from the near portal to the far one; at the far bank the cars drive off down
 * the approach. Every element is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 540; // scroll track length, viewport heights
const TOWER_L = 0.47; // near tower position, fraction of viewport width
const TOWER_R = 0.8; // far tower position, fraction of viewport width
const DECK_Y = 0.645; // deck / gondola floor height, fraction of viewport height
const RIVER_Y = 0.7; // waterline, fraction of viewport height
const GOND_W = 0.155; // gondola width, fraction of viewport width
const LEAVE_AT = [0.935, 0.965]; // scroll progress where each car drives off
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const carsEl = document.querySelector('[data-cars]');

const state = { p: 0 };

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

// --- helpers ----------------------------------------------------------------------------------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mulberry = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// --- layout -----------------------------------------------------------------------------------
let W = 1;
let H = 1;
let S = 1;
let rippleSeed = [];

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  S = Math.min(W / 1280, H / 720);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rnd = mulberry(1911);
  rippleSeed = [];
  for (let k = 0; k < 34; k++) rippleSeed.push([rnd(), rnd(), rnd()]);
}
window.addEventListener('resize', layout);
layout();

// --- drawing ----------------------------------------------------------------------------------
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), r);
}

function drawCar(x, yBottom, color) {
  ctx.fillStyle = color;
  roundRect(x - 18 * S, yBottom - 13 * S, 36 * S, 13 * S, 4 * S);
  ctx.fill();
  roundRect(x - 10 * S, yBottom - 20 * S, 20 * S, 9 * S, 3 * S);
  ctx.fill();
  ctx.fillStyle = 'rgba(232, 220, 194, 0.75)';
  ctx.fillRect(x - 8 * S, yBottom - 18.5 * S, 16 * S, 5 * S);
  ctx.fillStyle = '#12161a';
  for (const wx of [-11, 11]) {
    ctx.beginPath();
    ctx.arc(x + wx * S, yBottom - 3 * S, 3.5 * S, 0, Math.PI * 2);
    ctx.fill();
  }
}

function towerLeg(cx, side, baseHalf, topHalf, baseY, topY) {
  ctx.beginPath();
  ctx.moveTo(cx + side * baseHalf - 7 * S, baseY);
  ctx.lineTo(cx + side * baseHalf + 7 * S, baseY);
  ctx.lineTo(cx + side * topHalf + 4.5 * S, topY);
  ctx.lineTo(cx + side * topHalf - 4.5 * S, topY);
  ctx.closePath();
  ctx.fillStyle = '#232b32';
  ctx.fill();
  ctx.strokeStyle = '#161c22';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawScene(p) {
  const travel = smoother(p);
  const gx = lerp(TOWER_L, TOWER_R, travel) * W;
  const deckY = DECK_Y * H;
  const riverY = RIVER_Y * H;
  const towerLx = TOWER_L * W;
  const towerRx = TOWER_R * W;
  const spanTop = 0.118 * H;
  const spanBot = 0.168 * H;
  const towerTop = 0.115 * H;
  const pierBot = 0.78 * H;
  const sagY = 0.26 * H;
  const gondHalf = (GOND_W * W) / 2;
  const dockedL = 1 - smoother(clamp01(p / 0.04));
  const dockedR = smoother(clamp01((p - 0.96) / 0.04));

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, riverY);
  sky.addColorStop(0, '#f2c9a2');
  sky.addColorStop(0.45, '#ecd6bd');
  sky.addColorStop(1, '#d9e0e6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, riverY);

  // low sun, dead ahead of the mid-crossing
  const sunX = (TOWER_L + TOWER_R) / 2 * W;
  const sunY = 0.455 * H;
  const sunR = 0.075 * W;
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.2);
  glow.addColorStop(0, 'rgba(250, 233, 190, 0.85)');
  glow.addColorStop(0.45, 'rgba(249, 228, 185, 0.35)');
  glow.addColorStop(1, 'rgba(249, 228, 185, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 2.4, sunY - sunR * 2.4, sunR * 4.8, sunR * 4.8);
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = '#f6dfa6';
  ctx.fill();

  // cloud slivers
  ctx.fillStyle = 'rgba(250, 240, 224, 0.4)';
  for (const [fx, fy, fw] of [[0.56, 0.16, 0.14], [0.85, 0.22, 0.1], [0.72, 0.1, 0.08]]) {
    roundRect(fx * W, fy * H, fw * W, 9 * S, 5 * S);
    ctx.fill();
  }

  // river
  ctx.fillStyle = '#44586b';
  ctx.fillRect(0, riverY, W, H - riverY);
  // sun reflection column
  for (const [a, b, c] of rippleSeed) {
    const ry = riverY + (0.04 + a * 0.24) * H;
    const rw = (14 + b * 52) * S;
    const rx = sunX + (c - 0.5) * (18 + a * 90) * S;
    ctx.fillStyle = `rgba(246, 222, 170, ${0.08 + b * 0.14})`;
    ctx.fillRect(rx - rw / 2, ry, rw, 2.2 * S);
  }
  // general ripples
  for (let k = 0; k < 46; k++) {
    const r = rippleSeed[k % rippleSeed.length];
    const ry = riverY + (0.03 + ((k * 0.618) % 1) * 0.26) * H;
    const rx = (0.42 + ((k * 0.383) % 1) * 0.56) * W;
    ctx.fillStyle = 'rgba(215, 228, 235, 0.06)';
    ctx.fillRect(rx, ry, (20 + r[0] * 60) * S, 1.8 * S);
  }

  // banks
  ctx.fillStyle = '#2c343c';
  ctx.fillRect(0, riverY, 0.405 * W, 0.08 * H);
  ctx.fillRect(0.908 * W, riverY, W - 0.908 * W, 0.08 * H);
  ctx.fillStyle = 'rgba(220, 232, 238, 0.25)';
  ctx.fillRect(0.405 * W, riverY, 2 * S, 2 * S);
  ctx.fillRect(0.906 * W, riverY, 2 * S, 2 * S);

  // catenary cables: banks to tower tops, sag between
  const cableY = (x) => {
    const t = clamp01((x - towerLx) / (towerRx - towerLx));
    return spanTop + (sagY - spanTop) * (1 - Math.pow(2 * t - 1, 2));
  };
  ctx.strokeStyle = '#2a3238';
  ctx.lineWidth = 2.4 * S;
  ctx.beginPath();
  ctx.moveTo(0.415 * W, 0.6 * H);
  ctx.quadraticCurveTo((towerLx + 0.415 * W) / 2, 0.3 * H, towerLx, spanTop);
  ctx.moveTo(towerRx, spanTop);
  ctx.quadraticCurveTo((towerRx + 0.905 * W) / 2, 0.3 * H, 0.905 * W, 0.6 * H);
  ctx.stroke();
  ctx.beginPath();
  for (let k = 0; k <= 26; k++) {
    const x = lerp(towerLx, towerRx, k / 26);
    if (k === 0) ctx.moveTo(x, cableY(x));
    else ctx.lineTo(x, cableY(x));
  }
  ctx.stroke();

  // hangers from the main cable down to the span girder
  ctx.strokeStyle = '#2a3238';
  ctx.lineWidth = 1.3 * S;
  ctx.beginPath();
  for (let x = towerLx + 22 * S; x <= towerRx - 22 * S; x += 26 * S) {
    ctx.moveTo(x, cableY(x));
    ctx.lineTo(x, spanBot);
  }
  ctx.stroke();

  // high span girder with lattice
  ctx.fillStyle = '#262e35';
  ctx.fillRect(towerLx - 10 * S, spanTop, towerRx - towerLx + 20 * S, spanBot - spanTop);
  ctx.strokeStyle = 'rgba(10, 14, 18, 0.7)';
  ctx.lineWidth = 3 * S;
  ctx.beginPath();
  ctx.moveTo(towerLx - 10 * S, spanBot);
  ctx.lineTo(towerRx + 10 * S, spanBot);
  ctx.moveTo(towerLx - 10 * S, spanTop + 2 * S);
  ctx.lineTo(towerRx + 10 * S, spanTop + 2 * S);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150, 165, 175, 0.4)';
  ctx.lineWidth = 1.4 * S;
  ctx.beginPath();
  for (let x = towerLx; x <= towerRx; x += 26 * S) {
    ctx.moveTo(x, spanBot - 3 * S);
    ctx.lineTo(x + 26 * S, spanTop + 3 * S);
  }
  ctx.stroke();

  // approach decks (cars drive across at deck level)
  const legAtDeck = 0.101 * W;
  ctx.fillStyle = '#2a3238';
  ctx.fillRect(0, deckY, towerLx - legAtDeck + 6 * S, 0.028 * H);
  ctx.fillRect(towerRx + legAtDeck - 6 * S, deckY, W - towerRx - legAtDeck + 6 * S, 0.028 * H);
  ctx.strokeStyle = 'rgba(10, 14, 18, 0.6)';
  ctx.lineWidth = 2 * S;
  ctx.beginPath();
  ctx.moveTo(0, deckY);
  ctx.lineTo(towerLx - legAtDeck + 6 * S, deckY);
  ctx.moveTo(towerRx + legAtDeck - 6 * S, deckY);
  ctx.lineTo(W, deckY);
  ctx.stroke();

  // towers: portal legs, piers, bracing
  for (const tx of [towerLx, towerRx]) {
    ctx.fillStyle = '#39434c';
    ctx.fillRect(tx - legAtDeck - 10 * S, riverY, (legAtDeck + 10 * S) * 2, pierBot - riverY);
    ctx.fillStyle = 'rgba(222, 234, 240, 0.3)';
    ctx.fillRect(tx - legAtDeck - 10 * S, riverY, (legAtDeck + 10 * S) * 2, 2.5 * S);
    towerLeg(tx, -1, legAtDeck, 0.06 * W, pierBot, towerTop);
    towerLeg(tx, 1, legAtDeck, 0.06 * W, pierBot, towerTop);
    ctx.strokeStyle = '#232b32';
    ctx.lineWidth = 7 * S;
    ctx.beginPath();
    ctx.moveTo(tx - 0.06 * W, towerTop + 4 * S);
    ctx.lineTo(tx + 0.06 * W, towerTop + 4 * S);
    ctx.moveTo(tx - legAtDeck * 0.55, 0.5 * H);
    ctx.lineTo(tx + legAtDeck * 0.55, 0.5 * H);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(35, 43, 50, 0.85)';
    ctx.lineWidth = 4.5 * S;
    ctx.beginPath();
    const aY = towerTop + 10 * S;
    const bY = 0.5 * H;
    const half = legAtDeck * 0.72;
    ctx.moveTo(tx - half, aY);
    ctx.lineTo(tx + half, bY);
    ctx.moveTo(tx + half, aY);
    ctx.lineTo(tx - half, bY);
    ctx.stroke();
  }

  // trolley on the span, hanger rods down to the cradle
  const trolleyY = spanBot;
  ctx.fillStyle = '#1a2126';
  roundRect(gx - 15 * S, trolleyY, 30 * S, 16 * S, 3 * S);
  ctx.fill();
  ctx.strokeStyle = '#0e1317';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const roofY = 0.562 * H;
  const parapetY = 0.602 * H;
  ctx.strokeStyle = '#1a2126';
  ctx.lineWidth = 3 * S;
  ctx.beginPath();
  for (const [ox, oy] of [[88, parapetY], [30, roofY], [-30, roofY], [-88, parapetY]]) {
    ctx.moveTo(gx + ox * S, trolleyY + 16 * S);
    ctx.lineTo(gx + ox * S, oy);
  }
  ctx.stroke();

  // wake while mid-river
  const bell = Math.pow(Math.sin(Math.PI * clamp01((p - 0.05) / 0.9)), 0.8);
  if (bell > 0.02) {
    const sternX = gx - gondHalf - 6 * S;
    const wakeL = 95 * S * bell;
    ctx.strokeStyle = `rgba(216, 226, 230, ${0.38 * bell})`;
    ctx.lineWidth = 2.5 * S;
    ctx.beginPath();
    ctx.moveTo(sternX, deckY + 0.022 * H);
    ctx.lineTo(sternX - wakeL, deckY + 0.022 * H - 13 * S * bell);
    ctx.moveTo(sternX, deckY + 0.028 * H);
    ctx.lineTo(sternX - wakeL, deckY + 0.028 * H + 11 * S * bell);
    ctx.stroke();
    ctx.strokeStyle = `rgba(216, 226, 230, ${0.22 * bell})`;
    ctx.lineWidth = 1.6 * S;
    ctx.beginPath();
    for (let k = 1; k <= 3; k++) {
      const wx = sternX - (wakeL * k) / 3.4;
      ctx.moveTo(wx, deckY + 0.025 * H - 5 * S);
      ctx.lineTo(wx - 9 * S, deckY + 0.025 * H);
      ctx.lineTo(wx, deckY + 0.025 * H + 5 * S);
    }
    ctx.stroke();
    ctx.strokeStyle = `rgba(216, 226, 230, ${0.3 * bell})`;
    ctx.lineWidth = 2 * S;
    ctx.beginPath();
    ctx.arc(gx + gondHalf, deckY + 0.03 * H, 9 * S, -Math.PI * 0.8, -Math.PI * 0.2);
    ctx.stroke();
  }

  // gangway plates when docked
  if (dockedL > 0.5) {
    ctx.fillStyle = '#3d4954';
    ctx.fillRect(towerLx - legAtDeck + 6 * S, deckY, gx - gondHalf - (towerLx - legAtDeck + 6 * S), 4 * S);
  }
  if (dockedR > 0.5) {
    ctx.fillStyle = '#3d4954';
    ctx.fillRect(gx + gondHalf, deckY, towerRx + legAtDeck - 6 * S - (gx + gondHalf), 4 * S);
  }

  // the hanging cradle
  roundRect(gx - gondHalf, deckY, gondHalf * 2, 0.03 * H, 8 * S);
  ctx.fillStyle = '#93392a';
  ctx.fill();
  ctx.strokeStyle = '#361a10';
  ctx.lineWidth = 2 * S;
  ctx.stroke();
  ctx.fillStyle = 'rgba(232, 220, 194, 0.85)';
  ctx.fillRect(gx - gondHalf + 2 * S, deckY + 2 * S, gondHalf * 2 - 4 * S, 2.5 * S);
  ctx.font = `600 ${Math.round(8.5 * S)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(232, 220, 194, 0.8)';
  ctx.fillText('K I R K L E I G H', gx, deckY + 0.021 * H);
  ctx.textAlign = 'left';
  for (const side of [-1, 1]) {
    roundRect(gx + side * (gondHalf - 30 * S), parapetY, 30 * S, deckY - parapetY, 3 * S);
    ctx.fillStyle = '#8d3728';
    ctx.fill();
    ctx.strokeStyle = '#361a10';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#332019';
    ctx.lineWidth = 3 * S;
    ctx.beginPath();
    ctx.moveTo(gx + side * 28 * S, deckY);
    ctx.lineTo(gx + side * 28 * S, roofY);
    ctx.stroke();
  }
  roundRect(gx - 46 * S, roofY, 92 * S, 11 * S, 4 * S);
  ctx.fillStyle = '#38221a';
  ctx.fill();
  ctx.strokeStyle = '#191009';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // cars aboard
  const aboardOffsets = [-0.036 * W, 0.016 * W];
  const carColors = ['#2e3944', '#54382a'];
  for (let j = 0; j < 2; j++) {
    const start = LEAVE_AT[j];
    const end = LEAVE_AT[j] + 0.03;
    const aboardX = TOWER_R * W + aboardOffsets[j];
    const deliveredX = (j === 0 ? 0.918 : 0.958) * W;
    if (p < start) {
      drawCar(gx + aboardOffsets[j], deckY, carColors[j]);
    } else {
      const q = smoother(clamp01((p - start) / (end - start)));
      drawCar(lerp(aboardX, deliveredX, q), deckY, carColors[j]);
    }
  }
  // queue waiting on the near ramp
  drawCar(0.375 * W, deckY, '#2e3944');
  drawCar(0.325 * W, deckY, '#54382a');

  // corner vignette
  const vig = ctx.createRadialGradient(W * 0.6, H * 0.45, H * 0.35, W * 0.6, H * 0.5, Math.max(W, H) * 0.8);
  vig.addColorStop(0, 'rgba(20, 26, 32, 0)');
  vig.addColorStop(1, 'rgba(20, 26, 32, 0.24)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

let lastStatus = '';
let lastCars = '';

function draw(p) {
  drawScene(p);

  const status = p < 0.04 ? 'DOCKED · NEAR RAMP' : p > 0.96 ? 'DOCKED · FAR RAMP' : `CROSSING · ${String(Math.round(smoother(p) * 100)).padStart(2, '0')}%`;
  const aboard = (p < LEAVE_AT[0] ? 1 : 0) + (p < LEAVE_AT[1] ? 1 : 0);
  const cars = `${aboard} ABOARD · ${2 - aboard} DELIVERED`;
  if (status !== lastStatus) {
    statusEl.textContent = status;
    lastStatus = status;
  }
  if (cars !== lastCars) {
    carsEl.textContent = cars;
    lastCars = cars;
  }
}

function frame() {
  draw(state.p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
