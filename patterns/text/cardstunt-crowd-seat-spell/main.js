/**
 * Card stunt. A stand of thousands of seat cards is laid out as a grid; a wave radiating
 * from the centre of the stand flips each card 180 degrees as it passes, and the flipped
 * cards resolve into giant type: bright letter seats over a dark card field. Scroll scrubs
 * the wave from flat multicolored seats to the finished word.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'RISE'; // the word the crowd spells
const SEAT_W = 17; // seat card width, px
const SEAT_H = 13; // seat card height, px
const AISLE_EVERY = 9; // an aisle after this many seats
const AISLE_X = 9; // extra aisle width, px
const FLIP_W = 150; // wave-front width, px: how far apart neighbours flip
const GLINT = 0.3; // how edge-on a mid-flip card glints
// ---------------------------------------------------------------------------------------------

const PALETTE = ['#2b3a5e', '#6d2a3a', '#a8792f', '#22504a', '#7c4322', '#443a63', '#5b2430', '#2f4d2f'];
const CARD_FIELD = '#1d2536';
const CARD_LETTER = '#f2e9d4';

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let seats = [];
let maxDist = 1;
let maskData = null;
let ready = false;
const state = { p: 0 };

let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Rasterise the giant word once; each seat samples it at its own centre.
function buildMask() {
  const m = document.createElement('canvas');
  m.width = W;
  m.height = H;
  const g = m.getContext('2d');
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round(W / 3.1)}px "Mona Sans Var"`;
  g.fillText(WORD, W / 2, H * 0.44);
  maskData = g.getImageData(0, 0, W, H).data;
}

function letterAt(x, y) {
  const px = clamp(Math.round(x), 0, W - 1);
  const py = clamp(Math.round(y), 0, H - 1);
  return maskData[(py * W + px) * 4 + 3] > 110;
}

function buildGrid() {
  seats = [];
  maxDist = 1;
  const originX = W * 0.5;
  const originY = H * 0.42;
  const stepX = SEAT_W + 3;
  const stepY = SEAT_H + 4;
  const cols = Math.ceil(W / stepX) + 2;
  const rows = Math.ceil(H / stepY) + 2;
  for (let r = 0; r < rows; r++) {
    const y = r * stepY + Math.floor(r / (AISLE_EVERY + 3)) * 18;
    if (y > H + SEAT_H) continue;
    for (let c = 0; c < cols; c++) {
      const x = c * stepX + Math.floor(c / AISLE_EVERY) * AISLE_X;
      if (x > W + SEAT_W) continue;
      const isLetter = letterAt(x + SEAT_W / 2, y + SEAT_H / 2);
      const section = (Math.floor(c / 8) * 5 + Math.floor(r / 6) * 3) % PALETTE.length;
      const tint = 0.82 + rand() * 0.36;
      const dist = Math.hypot(x + SEAT_W / 2 - originX, y + SEAT_H / 2 - originY);
      seats.push({
        x,
        y,
        w: SEAT_W,
        h: SEAT_H,
        dist,
        isLetter,
        base: shade(PALETTE[section], tint),
        dark: shade(CARD_FIELD, tint),
        card: shade(CARD_LETTER, 0.9 + rand() * 0.18),
      });
      if (dist > maxDist) maxDist = dist;
    }
  }
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildMask();
  buildGrid();
  ready = true;
  draw(state.p);
}

function draw(p) {
  ctx.fillStyle = '#101318';
  ctx.fillRect(0, 0, W, H);
  if (!ready) return;
  const waveR = p * (maxDist + FLIP_W);
  for (let i = 0; i < seats.length; i++) {
    const s = seats[i];
    const local = clamp((waveR - s.dist) / FLIP_W, 0, 1);
    let h = s.h;
    let color = s.base;
    let glint = 0;
    if (local > 0) {
      const cs = Math.cos(local * Math.PI);
      h = Math.max(2, s.h * Math.abs(cs));
      if (local >= 1) color = s.isLetter ? s.card : s.dark;
      else color = cs > 0 ? s.base : s.isLetter ? s.card : s.dark;
      const flat = Math.abs(cs);
      if (flat < GLINT) glint = (1 - flat / GLINT) * 0.85;
    }
    const y = s.y + (s.h - h) / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(s.x, y, s.w, h, 2.5);
    ctx.fill();
    if (glint > 0) {
      ctx.fillStyle = `rgba(255,216,150,${glint.toFixed(3)})`;
      ctx.fillRect(s.x, y - 0.5, s.w, h + 1);
    }
  }
}

async function start() {
  try {
    await document.fonts.load('800 200px "Mona Sans Var"');
    await document.fonts.ready;
  } catch (err) {
    /* the mask falls back to the default sans */
  }
  layout();
  window.addEventListener('resize', layout);
}

const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});
timeline.to(state, {
  p: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    if (!ready) return;
    draw(state.p);
    readout.textContent = `${String(Math.round(state.p * 100)).padStart(3, '0')}%`;
    gsap.set(fill, { scaleX: state.p });
  },
}, 0);

start();
