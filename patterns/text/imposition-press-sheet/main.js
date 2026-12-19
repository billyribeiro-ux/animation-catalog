/**
 * Imposition press sheet. Sixteen reader-order page thumbnails sit in a numbered 4x4 grid; a
 * scrubbed ScrollTrigger timeline flies each one across to the flat press sheet, spinning it
 * into its imposed seat while dashed fold marks, crop marks and a registration mark fade in.
 * The IMPOSED counter is derived from the same timeline, so it always agrees with the sheet.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the sheet lags behind the scroll
const TRACK_VH = 420; // scroll track height, in viewport heights
const FIRST_FLIGHT = 6; // timeline time (0-100) when the first page lifts off
const FLIGHT = 25; // timeline time one page's flight takes
const STAGGER = 4.6; // timeline time between two pages lifting off
const FOLD_IN = 38; // timeline time when the fold marks start to draw in
const FOLD_DUR = 22; // timeline time the fold marks take to appear
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const sheetEl = document.querySelector('[data-sheet]');
const overlay = document.querySelector('[data-overlay]');
const readerLabel = document.querySelector('[data-reader-label]');
const sheetLabel = document.querySelector('[data-sheet-label]');
const countEl = document.querySelector('[data-count]');
const phaseEl = document.querySelector('[data-phase]');
const fillEl = document.querySelector('[data-fill]');
const track = document.getElementById('track');

track.style.height = TRACK_VH + 'vh';

const PAGES = 16;
const NS = 'http://www.w3.org/2000/svg';
const cards = [];
let master = null;
let seats = [];
let readerPos = [];
let ends = [];
let foldGroup = null;

for (let i = 0; i < PAGES; i++) {
  const card = document.createElement('div');
  card.className = 'pcard';
  card.innerHTML =
    `<span class="no">${i + 1}</span>` +
    `<span class="ln" style="top:46%;width:70%"></span>` +
    `<span class="ln" style="top:60%;width:56%"></span>` +
    `<span class="ln" style="top:74%;width:64%"></span>`;
  stage.appendChild(card);
  cards.push(card);
}

function mk(parent, tag, attrs) {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent.appendChild(el);
  return el;
}

function drawOverlay(sx, sy, sw, sh, padX, padY, gap, seatW, seatH) {
  overlay.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
  overlay.innerHTML = '';
  for (let i = 0; i < PAGES; i++) {
    mk(overlay, 'rect', {
      x: seats[i].x, y: seats[i].y, width: seatW, height: seatH, rx: 6,
      fill: 'none', stroke: '#8d8266', 'stroke-opacity': '0.42',
      'stroke-dasharray': '5 6', 'stroke-width': '1.2',
    });
  }
  foldGroup = mk(overlay, 'g', {});
  const ink = '#b8451a';
  const cx = sx + sw / 2;
  const cy = sy + sh / 2;
  mk(foldGroup, 'line', { x1: cx, y1: sy + 8, x2: cx, y2: sy + sh - 8, stroke: ink, 'stroke-width': 1.5, 'stroke-dasharray': '8 7' });
  mk(foldGroup, 'line', { x1: sx + 8, y1: cy, x2: sx + sw - 8, y2: cy, stroke: ink, 'stroke-width': 1.5, 'stroke-dasharray': '8 7' });
  const o = 6, l = 18;
  const corners = [
    [sx, sy, -1, -1], [sx + sw, sy, 1, -1], [sx, sy + sh, -1, 1], [sx + sw, sy + sh, 1, 1],
  ];
  corners.forEach(([px, py, dx, dy]) => {
    mk(foldGroup, 'path', {
      d: `M ${px + dx * o} ${py} L ${px + dx * (o + l)} ${py} M ${px} ${py + dy * o} L ${px} ${py + dy * (o + l)}`,
      stroke: '#262014', 'stroke-width': 1.6, fill: 'none',
    });
  });
  mk(foldGroup, 'circle', { cx, cy, r: 9, fill: 'none', stroke: ink, 'stroke-width': 1.4 });
  mk(foldGroup, 'path', { d: `M ${cx - 15} ${cy} H ${cx + 15} M ${cx} ${cy - 15} V ${cy + 15}`, stroke: ink, 'stroke-width': 1.2, fill: 'none' });
  const t1 = mk(foldGroup, 'text', { x: cx + 9, y: sy + 27, fill: ink });
  t1.textContent = 'FOLD';
  const t2 = mk(foldGroup, 'text', { x: sx - 58, y: cy - 9, fill: ink });
  t2.textContent = 'FOLD';
}

function layout() {
  const W = window.innerWidth;
  const H = window.innerHeight;

  // The flat press sheet, right of centre.
  const sx = W * 0.4, sy = H * 0.14, sw = W * 0.55, sh = H * 0.76;
  sheetEl.style.left = sx + 'px';
  sheetEl.style.top = sy + 'px';
  sheetEl.style.width = sw + 'px';
  sheetEl.style.height = sh + 'px';
  sheetLabel.style.left = sx + 'px';
  sheetLabel.style.top = sy - 24 + 'px';

  const padX = sw * 0.055, padY = sh * 0.075;
  const gap = Math.min(sw, sh) * 0.022;
  const seatW = (sw - padX * 2 - gap * 3) / 4;
  const seatH = (sh - padY * 2 - gap * 3) / 4;
  seats = [];
  for (let i = 0; i < PAGES; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    seats.push({ x: sx + padX + col * (seatW + gap), y: sy + padY + row * (seatH + gap) });
  }

  // The reader-order grid, lower left.
  const zx = W * 0.05, zy = H * 0.47, zw = W * 0.26, zh = H * 0.45;
  const gz = 10;
  const colW = (zw - gz * 3) / 4;
  const rowH = (zh - gz * 3) / 4;
  const scale = Math.min(colW / seatW, rowH / seatH) * 0.94;
  readerPos = [];
  for (let i = 0; i < PAGES; i++) {
    const col = i % 4, row = Math.floor(i / 4);
    readerPos.push({
      x: zx + col * (colW + gz) + (colW - seatW * scale) / 2,
      y: zy + row * (rowH + gz) + (rowH - seatH * scale) / 2,
      s: scale,
    });
  }
  readerLabel.style.left = zx + 'px';
  readerLabel.style.top = zy - 22 + 'px';

  for (let i = 0; i < PAGES; i++) {
    cards[i].style.width = seatW + 'px';
    cards[i].style.height = seatH + 'px';
  }

  drawOverlay(sx, sy, sw, sh, padX, padY, gap, seatW, seatH);
  ends = cards.map((_, i) => FIRST_FLIGHT + i * STAGGER + FLIGHT);
}

function applyInitial() {
  cards.forEach((card, i) => {
    gsap.set(card, { x: readerPos[i].x, y: readerPos[i].y, scale: readerPos[i].s, rotation: 0, transformOrigin: '0 0' });
  });
}

function onScroll(self) {
  const time = self.progress * 100;
  let count = 0;
  for (let i = 0; i < ends.length; i++) if (time >= ends[i] - 0.01) count++;
  countEl.textContent = String(count).padStart(2, '0');
  phaseEl.textContent = time < 4 ? 'READER ORDER' : time < ends[PAGES - 1] - 0.6 ? 'IMPOSING' : 'FLAT SHEET';
  gsap.set(fillEl, { scaleX: self.progress });
}

function build() {
  if (master) {
    master.scrollTrigger.kill();
    master.kill();
  }
  gsap.set(foldGroup, { autoAlpha: 0 });
  master = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: SCRUB, onUpdate: onScroll },
  });
  cards.forEach((card, i) => {
    const spin = (i % 2 ? -1 : 1) * (120 + ((i * 53) % 90));
    const sub = gsap.timeline();
    sub.to(card, { x: seats[i].x, y: seats[i].y, scale: 1, duration: FLIGHT, ease: 'power1.inOut' }, 0);
    sub.to(card, { rotation: spin, duration: FLIGHT / 2, ease: 'power1.in' }, 0);
    sub.to(card, { rotation: 0, duration: FLIGHT / 2, ease: 'power2.out' }, FLIGHT / 2);
    master.add(sub, FIRST_FLIGHT + i * STAGGER);
  });
  master.to(foldGroup, { autoAlpha: 1, duration: FOLD_DUR, ease: 'none' }, FOLD_IN);
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    layout();
    applyInitial();
    build();
    ScrollTrigger.refresh();
  }, 180);
});

layout();
applyInitial();
build();
