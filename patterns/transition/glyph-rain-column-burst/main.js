/**
 * Glyph rain column burst: a quiet matrix-style rain of glowing characters lives over the
 * page. Clicking a tab fires a burst — every column launches with a bright head, the panel
 * swaps behind the downpour at its peak, and the rain decays column by column to reveal the
 * new view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 18; // px between rain columns
const TRAIL_FADE = 0.17; // share of the trail erased per frame
const AMBIENT_RATE = 1.1; // ambient column launches per second, across all columns
const AMBIENT_SPEED = [80, 210]; // px per second while idle
const BURST_SPAWN = 0.55; // seconds over which every column launches
const BURST_SPEED = [620, 1280]; // px per second during the burst
const BURST_LINGER = 1.2; // seconds the burst keeps launching before decay
const SWAP_AT = 0.55; // seconds after the click that the panel swaps
// ---------------------------------------------------------------------------------------------

const CHARS = '0123456789ﾊﾋﾌﾍﾎヲンソツシカキクケコサチナニヌネノ¤§✕✳+×=';
const canvas = document.querySelector('[data-rain]');
const ctx = canvas.getContext('2d');
const panels = [...document.querySelectorAll('.panel')];
const tabs = [...document.querySelectorAll('[data-tab]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const cols = [];
let width = 1;
let height = 1;
let last = performance.now();
let mode = 'ambient';
let alive = 0;
let current = 0;
let busy = false;

function layout() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols.length = 0;
  alive = 0;
  const count = Math.ceil(width / CELL);
  for (let i = 0; i < count; i++) {
    cols.push({
      x: i * CELL + CELL / 2,
      y: -9999,
      speed: 0,
      alive: false,
      delay: 0,
      bright: 0.5,
      glyph: CHARS[(Math.random() * CHARS.length) | 0],
      nextGlyph: 0,
    });
  }
}
layout();
window.addEventListener('resize', layout);

function spawn(col, range, bright) {
  col.alive = true;
  alive++;
  col.y = -20 - Math.random() * 260;
  col.speed = range[0] + Math.random() * (range[1] - range[0]);
  col.bright = bright;
  col.nextGlyph = 0;
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0, 0, 0, ' + TRAIL_FADE + ')';
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.font = '600 ' + (CELL - 4) + 'px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  for (const col of cols) {
    if (!col.alive) {
      if (mode === 'ambient') {
        if (Math.random() < dt * AMBIENT_RATE) spawn(col, AMBIENT_SPEED, 0.5);
      } else if (mode === 'burst') {
        col.delay -= dt;
        if (col.delay <= 0) spawn(col, BURST_SPEED, 1);
      }
      continue;
    }
    col.y += col.speed * dt;
    if (now > col.nextGlyph) {
      col.glyph = CHARS[(Math.random() * CHARS.length) | 0];
      col.nextGlyph = now + 60 + Math.random() * 120;
    }
    ctx.globalAlpha = col.bright * 0.4;
    ctx.fillStyle = '#2e8f62';
    ctx.fillText(col.glyph, col.x - 1.5, col.y);
    ctx.fillText(col.glyph, col.x + 1.5, col.y);
    ctx.globalAlpha = col.bright;
    ctx.fillStyle = col.bright > 0.8 ? '#eafff2' : '#4cd98c';
    ctx.fillText(col.glyph, col.x, col.y);
    if (col.y > height + 60) {
      col.alive = false;
      alive--;
    }
  }
  ctx.globalAlpha = 1;
  if (mode === 'decay' && alive === 0) mode = 'ambient';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function showPanel(index) {
  if (index === current) return;
  gsap.to(panels[current], { autoAlpha: 0, y: 14, duration: 0.28, ease: 'power2.in' });
  gsap.fromTo(panels[index], { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.55, ease: 'power2.out', delay: 0.14 });
  current = index;
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const index = Number(tab.dataset.tab);
    if (busy || index === current) return;
    busy = true;
    tabs.forEach((t, i) => t.classList.toggle('is-active', i === index));
    mode = 'burst';
    for (const col of cols) {
      if (col.alive) {
        col.speed = Math.min(col.speed * 1.7, BURST_SPEED[1]);
        col.bright = 1;
      } else {
        col.delay = Math.random() * BURST_SPAWN;
      }
    }
    gsap.delayedCall(BURST_LINGER, () => {
      mode = 'decay';
    });
    gsap.delayedCall(SWAP_AT, () => {
      showPanel(index);
      busy = false;
    });
  });
});
