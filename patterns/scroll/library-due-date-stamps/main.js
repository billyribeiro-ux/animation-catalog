/**
 * Library due-date stamps. The manila pocket card is drawn on canvas as a pure function of
 * scroll progress: fourteen due dates thump onto the card borrower by borrower, each in the
 * ink of its decade, until a red OVERDUE stamp closes the account in the last stretch.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STAMPS = [
  ['NOV', 12, 1954], ['MAR', 3, 1956], ['JAN', 22, 1958],
  ['SEP', 14, 1961], ['FEB', 2, 1963], ['MAY', 30, 1966], ['OCT', 8, 1968],
  ['APR', 19, 1971], ['JUL', 5, 1974], ['NOV', 27, 1977],
  ['MAR', 9, 1982], ['AUG', 21, 1986],
  ['JAN', 15, 1990], ['JUN', 2, 1991],
];
const INKS = [ // [colour, first year, last year)
  ['#6f5b9e', 1950, 1960],
  ['#33548c', 1960, 1970],
  ['#46586a', 1970, 1980],
  ['#3a352e', 1980, 1990],
  ['#b04a30', 1990, 2000],
];
const PRE_LANDED = 3; // stamps already on the card when the page opens
const FIRST_WINDOW = 0.06; // scroll progress where the first new stamp lands
const WINDOW_PITCH = 0.068; // scroll distance between two stamps' landings
const THUMP = 0.036; // width of one landing window in scroll progress
const OVERDUE_AT = 0.88; // scroll progress where the red stamp begins to land
const OVERDUE_DONE = 0.95;
const GROUND = '#16211a';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const handsEl = document.querySelector('[data-hands]');
const yearsEl = document.querySelector('[data-years]');
const barEl = document.querySelector('[data-bar]');
const swatchEls = [...document.querySelectorAll('[data-decade]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const easeOut = (t) => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const frac = (n) => n - Math.floor(n);
const jitter = (i, s) => frac(Math.abs(Math.sin(i * 127.1 + s * 311.7)) * 43758.5453);
const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const rgba = (hex, a) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

let W = 1;
let H = 1;
const card = { x: 0, y: 0, w: 1, h: 1 };
let faceGrad = null;
let vignette = null;
let pool = null;

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wide = W >= 880;
  card.h = H * (wide ? 0.84 : 0.52);
  card.w = card.h * 0.62;
  card.x = (wide ? W * 0.705 : W * 0.5) - card.w / 2;
  card.y = (wide ? H * 0.52 : H * 0.68) - card.h / 2;
  faceGrad = ctx.createLinearGradient(0, card.y, 0, card.y + card.h);
  faceGrad.addColorStop(0, '#eddcb0');
  faceGrad.addColorStop(1, '#dfc794');
  pool = ctx.createRadialGradient(card.x + card.w * 0.7, card.y, 10, card.x + card.w * 0.7, card.y, card.h * 1.2);
  pool.addColorStop(0, 'rgba(228,198,136,0.12)');
  pool.addColorStop(1, 'rgba(228,198,136,0)');
  vignette = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.2, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  vignette.addColorStop(0, 'rgba(10,16,12,0)');
  vignette.addColorStop(1, 'rgba(8,13,10,0.55)');
}

function inkFor(year) {
  for (const [colour, from, to] of INKS) if (year >= from && year < to) return colour;
  return INKS[0][0];
}

function draw(p) {
  // Landing amount per stamp; the count and the year range derive from what is drawn.
  const landed = STAMPS.map((stamp, i) => {
    if (i < PRE_LANDED) return 1;
    const start = FIRST_WINDOW + (i - PRE_LANDED) * WINDOW_PITCH;
    return clamp01((p - start) / THUMP);
  });
  const on = [];
  landed.forEach((a, i) => { if (a > 0) on.push(i); });
  const count = on.length;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, W, H);

  const { x, y, w, h } = card;

  // The card: shadow, aged manila face (warms subtly over 37 years of handling), crease and pocket wear.
  ctx.fillStyle = 'rgba(6,9,7,0.45)';
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 16, w, h, 12);
  ctx.fill();
  const age = clamp01((count - PRE_LANDED) / (STAMPS.length - PRE_LANDED));
  const liveFace = ctx.createLinearGradient(0, y, 0, y + h);
  liveFace.addColorStop(0, `rgb(${Math.round(lerp(240, 229, age))},${Math.round(lerp(225, 206, age))},${Math.round(lerp(186, 156, age))})`);
  liveFace.addColorStop(1, `rgb(${Math.round(lerp(226, 210, age))},${Math.round(lerp(205, 179, age))},${Math.round(lerp(156, 122, age))})`);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = liveFace;
  ctx.fill();
  ctx.strokeStyle = 'rgba(84,56,20,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.clip();
  ctx.strokeStyle = 'rgba(120,84,34,0.15)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.roundRect(x + w * 0.18, y + h * 0.875, w * 0.64, h * 0.05, 8);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(96,64,24,0.10)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.72);
  ctx.lineTo(x + w, y + h * 0.7);
  ctx.stroke();
  ctx.restore();

  // Printed header and rules.
  ctx.fillStyle = '#4a3820';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `800 ${Math.round(h * 0.05)}px "Mona Sans Var"`;
  ctx.letterSpacing = `${Math.round(w * 0.035)}px`;
  ctx.fillText('DATE DUE', x + w / 2, y + h * 0.075);
  ctx.letterSpacing = '0px';
  ctx.strokeStyle = 'rgba(74,56,32,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.1, y + h * 0.095);
  ctx.lineTo(x + w * 0.9, y + h * 0.095);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.1, y + h * 0.107);
  ctx.lineTo(x + w * 0.9, y + h * 0.107);
  ctx.stroke();

  const top = y + h * 0.125;
  const bottom = y + h * 0.93;
  const rows = STAMPS.length;
  const rowH = (bottom - top) / rows;
  // Soft decade-ink ledger wash & margin tick for every landed row.
  for (let i = 0; i < rows; i++) {
    const a = landed[i];
    if (a <= 0) continue;
    const ink = inkFor(STAMPS[i][2]);
    const ry = top + rowH * i;
    ctx.fillStyle = rgba(ink, 0.11 * easeOut(a));
    ctx.fillRect(x + w * 0.08, ry + 1, w * 0.84, rowH - 2);
    ctx.fillStyle = rgba(ink, 0.68 * easeOut(a));
    ctx.fillRect(x + w * 0.08, ry + 2, 4, rowH - 4);
  }
  ctx.strokeStyle = 'rgba(96,66,28,0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i < rows; i++) {
    const ly = top + rowH * (i + 1);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, ly);
    ctx.lineTo(x + w * 0.92, ly);
    ctx.stroke();
  }

  // The stamps, one borrower per line, in the ink of their decade.
  ctx.globalCompositeOperation = 'multiply';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < rows; i++) {
    const a = landed[i];
    if (a <= 0) continue;
    const [mon, day, year] = STAMPS[i];
    const s = 1 + (1 - easeOut(a)) * 0.5;
    const rot = ((jitter(i, 1) * 8 - 4) * Math.PI) / 180;
    const size = Math.round(rowH * 0.54);
    ctx.save();
    ctx.translate(x + w * 0.115 + jitter(i, 2) * w * 0.13, top + rowH * i + rowH * 0.64);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.globalAlpha = Math.min(1, a * 1.5) * 0.94;
    ctx.font = `700 ${size}px "Mona Sans Var"`;
    ctx.letterSpacing = `${Math.round(size * 0.08)}px`;
    ctx.fillStyle = inkFor(year);
    const text = `${mon} ${day} ${year}`;
    ctx.fillText(text, 0, 0);
    ctx.globalAlpha *= 0.4;
    ctx.fillText(text, 0.9, 0.7);
    ctx.letterSpacing = '0px';
    ctx.restore();
  }

  // The red stamp that closes the account, across the middle of the card.
  const oa = clamp01((p - OVERDUE_AT) / (OVERDUE_DONE - OVERDUE_AT));
  if (oa > 0) {
    const s = 1 + (1 - easeOut(oa)) * 0.6;
    ctx.save();
    ctx.translate(x + w / 2, y + h * 0.44);
    ctx.rotate((-7 * Math.PI) / 180);
    ctx.scale(s, s);
    ctx.globalAlpha = Math.min(1, oa * 1.4) * 0.92;
    const bw = w * 0.86;
    const bh = h * 0.15;
    ctx.strokeStyle = '#b3362a';
    ctx.fillStyle = '#b3362a';
    ctx.lineWidth = 6;
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-bw / 2 + 9, -bh / 2 + 9, bw - 18, bh - 18);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(h * 0.05)}px "Mona Sans Var"`;
    ctx.letterSpacing = `${Math.round(h * 0.014)}px`;
    ctx.fillText('OVERDUE', 0, 0);
    ctx.letterSpacing = '0px';
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Footer line.
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = '#5a4326';
  ctx.textAlign = 'center';
  ctx.font = `italic 400 ${Math.round(h * 0.021)}px "Lora Var"`;
  ctx.fillText('Please return this card to the desk', x + w / 2, y + h * 0.965);
  ctx.globalAlpha = 1;

  // Readouts derive from the same landing state the drawing shows.
  if (handsEl) handsEl.textContent = String(count).padStart(2, '0');
  if (yearsEl && on.length) yearsEl.textContent = `${STAMPS[on[0]][2]}–${STAMPS[on[on.length - 1]][2]}`;
  if (barEl) barEl.style.transform = `scaleX(${clamp01(p)})`;
  const lastYear = on.length ? STAMPS[on[on.length - 1]][2] : 1950;
  swatchEls.forEach((sw) => {
    const dec = Number(sw.dataset.decade);
    sw.classList.toggle('on', lastYear >= dec);
  });

  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

const state = { p: 0 };
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: 0.8 },
  onUpdate() { draw(state.p); },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', () => {
  layout();
  draw(state.p);
});
layout();
draw(0);

Promise.all([
  document.fonts.load('800 40px "Mona Sans Var"'),
  document.fonts.load('700 20px "Mona Sans Var"'),
  document.fonts.load('600 12px "Inter Var"'),
  document.fonts.load('italic 400 14px "Lora Var"'),
]).then(() => draw(state.p)).catch(() => {});
