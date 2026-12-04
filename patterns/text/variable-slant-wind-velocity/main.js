/**
 * Variable slant driven by pointer velocity. The headline is split into characters; each
 * frame every character samples a skew target from three things: the smoothed pointer
 * velocity, a gaussian falloff around the pointer's x, and a slow ambient breeze with a
 * per-character phase. Attack is fast, release slow, so gusts bend the letters like grass
 * and they ease back upright when movement stops.
 */
import gsap from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_LEAN = 16; // degrees of skew at full gust
const MAX_GUST = 1400; // pointer velocity, px/s, that counts as a full gust
const RADIUS = 240; // px of gaussian falloff around the pointer
const GUST_TAU = 0.45; // seconds for the gust reading to decay toward calm
const ATTACK_TAU = 0.1; // seconds a character takes to bend into a gust
const RELEASE_TAU = 0.6; // seconds a character takes to stand back up
const AMBIENT = 1; // multiplier on the ambient breeze, degrees
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const h1 = document.querySelector('[data-wind]');
const readout = document.querySelector('[data-readout]');

let split = null;
let chars = [];
let centers = [];
let states = [];

function splitNow() {
  if (split) split.revert();
  split = SplitText.create(h1, { type: 'chars', charsClass: 'ch' });
  chars = split.chars.filter((c) => c.textContent.trim());
  centers = chars.map((c) => {
    const r = c.getBoundingClientRect();
    return r.left + r.width / 2;
  });
  states = chars.map(() => ({ cur: 0 }));
}

let px = window.innerWidth / 2;
let gust = 0;
let lastX = px;
let lastT = performance.now();
let lastShown = -1;

stage.addEventListener('pointermove', (e) => {
  const now = performance.now();
  const dtm = Math.max(8, now - lastT) / 1000;
  const vx = (e.clientX - lastX) / dtm;
  lastT = now;
  lastX = e.clientX;
  px = e.clientX;
  gust = gust * 0.55 + vx * 0.45;
});

if (!REDUCED) {
  gsap.ticker.add((time, deltaMs) => {
    if (!chars.length) return;
    const dt = Math.min(0.05, Math.max(0.001, deltaMs / 1000));
    gust += (0 - gust) * (1 - Math.exp(-dt / GUST_TAU));
    const g = Math.max(-1, Math.min(1, gust / MAX_GUST));
    for (let i = 0; i < chars.length; i++) {
      const d = Math.abs(centers[i] - px);
      const fall = Math.exp(-((d / RADIUS) ** 2));
      const breeze =
        (Math.sin(time * 1.35 + i * 0.35) * 2.1 + Math.sin(time * 0.57 + i * 0.13) * 1.5) * AMBIENT;
      const target = g * MAX_LEAN * fall + breeze;
      const st = states[i];
      const tau = Math.abs(target) > Math.abs(st.cur) ? ATTACK_TAU : RELEASE_TAU;
      st.cur += (target - st.cur) * (1 - Math.exp(-dt / tau));
      chars[i].style.transform = `skewX(${st.cur.toFixed(2)}deg)`;
    }
    const shown = Math.round(Math.abs(gust) / 10) * 10;
    if (shown !== lastShown) {
      lastShown = shown;
      readout.textContent = `GUST ${String(shown).padStart(3, '0')} PX/S ${gust < 0 ? 'W' : 'E'}`;
    }
  });
}

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(splitNow, 160);
});

document.fonts.ready.then(splitNow);
