/**
 * Plotter line print reveal. A pinned sheet of plotter paper prints row by row as scroll
 * advances the feed: the image exists only above the head line, a gantry bar with a shuttling
 * carriage rides the print line, faint pass lines mark completed rows, and a left ruler ticks
 * off the rows. Everything on the canvas is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg';
const PASSES = 160; // rows the plotter prints over the full scroll range
const FEED_MM = 220; // paper feed shown at 100%
const INK = '#14213d';
const ACCENT = '#1f8a4c';
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const rowOut = document.querySelector('[data-row]');
const feedOut = document.querySelector('[data-feed]');
const headOut = document.querySelector('[data-head]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let image = null;
let progress = 0;

function layout() {
  width = Math.max(2, sheet.clientWidth);
  height = Math.max(2, sheet.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawCover() {
  const scale = Math.max(width / image.width, height / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
}

function draw(at) {
  if (!image) return;
  const headY = at * height;

  // Printed region: everything above the head.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  if (headY > 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, headY);
    ctx.clip();
    drawCover();
    // Faint pass lines: one per completed plotter row.
    ctx.fillStyle = 'rgba(20, 33, 61, 0.055)';
    const step = height / PASSES;
    for (let y = step; y < headY; y += step) {
      ctx.fillRect(0, Math.round(y), width, 1);
    }
    ctx.restore();
  }

  // Left ruler: row ticks, majors every tenth pass.
  const step = height / PASSES;
  ctx.fillStyle = 'rgba(20, 33, 61, 0.45)';
  for (let row = 0; row <= PASSES; row++) {
    const y = Math.round(row * step);
    const major = row % 10 === 0;
    ctx.fillRect(0, y, major ? 10 : 5, major ? 1.5 : 1);
  }

  // Gantry and carriage. The carriage shuttles across the sheet once per pass.
  const travel = at * PASSES;
  const frac = travel % 1;
  const tri = frac < 0.5 ? frac * 2 : 2 - frac * 2;
  const carriageX = 26 + tri * (width - 52);
  ctx.fillStyle = INK;
  ctx.fillRect(0, headY - 1.5, width, 3);
  ctx.fillRect(carriageX - 24, headY - 11, 48, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(carriageX - 18, headY - 5, 36, 10);
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.arc(carriageX, headY, 3.4, 0, 6.28318);
  ctx.fill();

  rowOut.textContent = `${String(Math.min(PASSES, Math.floor(travel))).padStart(3, '0')} / ${PASSES}`;
  feedOut.textContent = `${(at * FEED_MM).toFixed(1).padStart(5, '0')} mm`;
  headOut.textContent = `${Math.round(headY)} px`;
}

function update(to) {
  progress = to;
  draw(progress);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    update(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  draw(progress);
});

const img = new Image();
img.src = IMAGE_SRC;
img
  .decode()
  .then(() => {
    image = img;
    layout();
    draw(progress);
  })
  .catch(() => {});
