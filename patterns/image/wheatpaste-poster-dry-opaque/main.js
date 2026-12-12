/**
 * Wheatpaste dry-down. Scroll drives one number — the drying front — across the poster.
 * Behind the front the paper has dried opaque and crisp; ahead of it the paste is still
 * wet: milky translucent paper, a sheen of water, brush streaks, air bubbles that pop as
 * the front passes them, and drips running from under the bottom edge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 460;        // page height in viewport heights; sets the scroll range
const FRONT_START = -0.18;   // drying front x at scroll 0, in poster widths
const FRONT_END = 1.22;      // drying front x at scroll end
const WET_ART_OPACITY = 0.3; // how translucent the wet paper is
const WASH_MAX = 0.42;       // milky paste wash at its wettest
const STREAK_MAX = 0.5;      // brush streaks at their wettest
const BUBBLE_COUNT = 16;     // air bubbles under the wet paper
// ---------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');
const art = document.querySelector('[data-art]');
const dry = document.querySelector('[data-dry]');
const wash = document.querySelector('[data-wash]');
const streaks = document.querySelector('[data-streaks]');
const front = document.querySelector('[data-front]');
const dripsBox = document.querySelector('[data-drips]');
const bubblesBox = document.querySelector('[data-bubbles]');

const mulberry = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Opaque twin of the artwork, revealed region by region through the sweeping mask.
// Clone before dimming the wet art: an inline opacity on the clone would override
// the .dry .art { opacity: 1 } rule and leave the dry side translucent.
const twin = art.cloneNode(true);
twin.removeAttribute('data-art');
twin.setAttribute('aria-hidden', 'true');
dry.appendChild(twin);

// Wet paper: the artwork sits at a low opacity so the wall shows through it.
art.style.opacity = String(WET_ART_OPACITY);

// Bubbles and drips, deterministic so a reload pastes the same poster.
const bubbles = [];
{
  const r = mulberry(41);
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const el = document.createElement('span');
    const b = { el, x: 0.05 + 0.88 * r(), y: 0.07 + 0.85 * r(), d: 0.018 + 0.032 * r() };
    el.style.left = `${(b.x * 100).toFixed(2)}%`;
    el.style.top = `${(b.y * 100).toFixed(2)}%`;
    bubblesBox.appendChild(el);
    bubbles.push(b);
  }
}
{
  const r = mulberry(97);
  for (let i = 0; i < 6; i++) {
    const el = document.createElement('span');
    el.style.left = `${((0.06 + 0.88 * r()) * 100).toFixed(2)}%`;
    el.style.height = `${((0.3 + 0.7 * r()) * 100).toFixed(1)}%`;
    el.style.width = i % 2 ? '5px' : '3px';
    dripsBox.appendChild(el);
  }
}

function sizeBubbles() {
  const pw = poster.clientWidth;
  for (const b of bubbles) {
    const d = Math.max(8, b.d * pw);
    b.el.style.width = `${d.toFixed(1)}px`;
    b.el.style.height = `${d.toFixed(1)}px`;
  }
}

function applyDry(p) {
  const fx = FRONT_START + (FRONT_END - FRONT_START) * p;
  // mask-position % that puts the gradient's soft edge at fx poster widths (mask is 300% wide)
  const pos = (1.485 - fx) * 50;
  const posCss = `${pos.toFixed(3)}% 0%`;
  dry.style.webkitMaskPosition = posCss;
  dry.style.maskPosition = posCss;
  front.style.left = `${(fx * 100).toFixed(2)}%`;
  front.style.opacity = fx > 0.012 && fx < 0.988 ? '0.9' : '0';
  wash.style.opacity = (WASH_MAX * (1 - p)).toFixed(3);
  streaks.style.opacity = (STREAK_MAX * (1 - p)).toFixed(3);
  dripsBox.style.opacity = (1 - p).toFixed(3);
  for (const b of bubbles) {
    const d = b.x - fx; // > 0 means the bubble is still on the wet side
    let opacity = 0;
    let scale = 1;
    if (d > 0.02) {
      opacity = 0.9;
    } else if (d > -0.13) {
      const k = (0.02 - d) / 0.15;
      opacity = 0.9 * (1 - k);
      scale = 1 + k * 1.3;
    }
    b.el.style.opacity = opacity.toFixed(3);
    b.el.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
  }
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

sizeBubbles();
applyDry(progress());

window.addEventListener('resize', () => {
  sizeBubbles();
  applyDry(progress());
});

let last = -1;
function frame() {
  const p = progress();
  if (Math.abs(p - last) > 0.0004) {
    last = p;
    applyDry(p);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
