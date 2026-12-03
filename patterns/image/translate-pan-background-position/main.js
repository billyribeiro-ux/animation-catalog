/**
 * Scroll-driven background-position pan.
 *
 * A fixed panoramic frame displays an oversized CSS background layer (BG_SCALE_PERCENT). Scroll
 * scrubs its background-position coordinates smoothly from (START_X, START_Y) to (END_X, END_Y)
 * while a compact viewfinder box mirrors the visible crop across the full artwork.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the background-position pan lags behind the scroll
const BG_SCALE_PERCENT = 190; // oversized CSS background-size width percentage
const START_X = 0; // starting horizontal background-position percentage
const START_Y = 10; // starting vertical background-position percentage
const END_X = 100; // ending horizontal background-position percentage
const END_Y = 90; // ending vertical background-position percentage
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-pan-canvas]');
const coordEl = document.querySelector('[data-coord]');
const pctEl = document.querySelector('[data-pct]');
const finderBox = document.querySelector('[data-finder-box]');

canvas.style.backgroundSize = `${BG_SCALE_PERCENT}% auto`;
const pos = { x: START_X, y: START_Y };

const boxWidthPct = 10000 / BG_SCALE_PERCENT;
const boxHeightPct = 36;
finderBox.style.width = `${boxWidthPct.toFixed(2)}%`;
finderBox.style.height = `${boxHeightPct}%`;

function applyPan(progress) {
  const x = pos.x;
  const y = pos.y;
  canvas.style.backgroundPosition = `${x.toFixed(2)}% ${y.toFixed(2)}%`;
  coordEl.textContent = `background-position: ${Math.round(x)}% ${Math.round(y)}%`;
  pctEl.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;
  const left = (x / 100) * (100 - boxWidthPct);
  const top = (y / 100) * (100 - boxHeightPct);
  finderBox.style.left = `${left.toFixed(2)}%`;
  finderBox.style.top = `${top.toFixed(2)}%`;
}

applyPan(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  onUpdate() {
    applyPan(timeline.progress());
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(pos, { x: END_X, y: END_Y, duration: 1 }, 0);
