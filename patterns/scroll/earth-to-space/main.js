/**
 * Earth to space: one continuous pull-back. A dusk street corner shrinks into a satellite
 * map of the Baltic coast, which shrinks again until the Earth settles among the stars.
 * Every scene is scaled and faded by hand from the scrubbed progress, and an exponential
 * altitude readout climbs from street level to low orbit.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ALT_START = 12;       // metres at the top of the page
const ALT_END = 12700000;   // metres at the bottom (about 12 700 km, low orbit)
const STREET_OUT = 0.42;    // progress where the street scene has vanished
const MAP_IN = [0.14, 0.4]; // progress window where the map arrives
const MAP_OUT = [0.46, 0.84];
const SPACE_IN = 0.62;      // progress where the Earth starts arriving
const EARTH_SCALE_IN = 2.3; // the Earth overshoots, then settles to 1
const STARS = 130;
const SCRUB = 1;            // seconds the zoom lags behind the scroll
// ---------------------------------------------------------------------------------------------

const street = document.querySelector('[data-street]');
const map = document.querySelector('[data-map]');
const space = document.querySelector('[data-space]');
const land = document.querySelector('[data-land]');
const alt = document.querySelector('[data-alt]');
const phase = document.querySelector('[data-phase]');
const blocks = document.querySelector('[data-blocks]');
const cities = document.querySelector('[data-cities]');
const starsBox = document.querySelector('[data-stars]');
let current = 0;
let shownPhase = '';

const BLOCKS = [
  { x: 4, w: 15, h: 52, tone: '#232b3d' },
  { x: 21, w: 12, h: 66, tone: '#1e2536' },
  { x: 35, w: 16, h: 46, tone: '#283149' },
  { x: 53, w: 13, h: 72, tone: '#202739' },
  { x: 68, w: 15, h: 56, tone: '#263048' },
  { x: 85, w: 13, h: 64, tone: '#1d2434' },
];
BLOCKS.forEach((b, bi) => {
  const el = document.createElement('i');
  el.className = 'block';
  el.style.left = `${b.x}%`;
  el.style.width = `${b.w}%`;
  el.style.height = `${b.h}%`;
  el.style.backgroundColor = b.tone;
  el.style.backgroundImage = 'radial-gradient(rgba(244, 178, 99, 0.78) 24%, transparent 28%)';
  el.style.backgroundPosition = `${(bi * 7) % 13}px ${(bi * 11) % 21}px`;
  blocks.appendChild(el);
});

const CITIES = [
  [72, 16, 6], [76, 26, 4], [70, 34, 5], [79, 38, 6], [74, 47, 4],
  [83, 55, 6], [68, 58, 4], [77, 64, 5], [85, 70, 6], [71, 78, 4],
];
CITIES.forEach(([x, y, d]) => {
  const dot = document.createElement('i');
  dot.className = 'city';
  dot.style.left = `${x}%`;
  dot.style.top = `${y}%`;
  dot.style.width = `${d}px`;
  dot.style.height = `${d}px`;
  cities.appendChild(dot);
});

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < STARS; i++) {
  const star = document.createElement('i');
  star.style.left = `${(rnd() * 100).toFixed(2)}%`;
  star.style.top = `${(rnd() * 100).toFixed(2)}%`;
  const d = (0.8 + rnd() * 1.6).toFixed(2);
  star.style.width = `${d}px`;
  star.style.height = `${d}px`;
  star.style.opacity = (0.35 + rnd() * 0.65).toFixed(2);
  if (rnd() < 0.12) star.style.background = '#ffd9a0';
  starsBox.appendChild(star);
}

const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
const smooth = (t) => t * t * (3 - 2 * t);
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) ** 3;

function formatAlt(m) {
  if (m < 1000) return `${Math.round(m)} m`;
  const km = m / 1000;
  if (km < 100) return `${km.toFixed(1)} km`;
  return `${Math.round(km).toLocaleString('en-US').replace(',', '\u2009')} km`;
}

function render(p) {
  current = p;

  // Street shrinks toward the centre and fades just before it is gone.
  const sOut = seg(p, 0, STREET_OUT);
  street.style.transform = `scale(${(1 - 0.94 * easeIn(sOut)).toFixed(4)})`;
  street.style.opacity = (1 - smooth(seg(sOut, 0.62, 0.96))).toFixed(3);

  // Map arrives slightly overshooting, then shrinks away in turn.
  const mIn = seg(p, MAP_IN[0], MAP_IN[1]);
  const mOut = seg(p, MAP_OUT[0], MAP_OUT[1]);
  const mapIn = 1.5 - 0.5 * smooth(mIn);
  map.style.transform = `scale(${(mapIn - 0.86 * easeIn(mOut)).toFixed(4)})`;
  map.style.opacity = (smooth(seg(p, MAP_IN[0], 0.3)) * (1 - smooth(seg(mOut, 0.62, 0.98)))).toFixed(3);

  // Earth settles last; the land spins into place while it arrives.
  const sIn = seg(p, SPACE_IN, 1);
  space.style.transform = `scale(${(EARTH_SCALE_IN - (EARTH_SCALE_IN - 1) * easeOut(sIn)).toFixed(4)})`;
  space.style.opacity = smooth(seg(p, SPACE_IN, 0.8)).toFixed(3);
  land.style.transform = `rotate(${(-16 * (1 - sIn)).toFixed(2)}deg)`;

  alt.textContent = formatAlt(ALT_START + (ALT_END - ALT_START) * p);
  const next = p < 0.3 ? 'Street · Oranienstraße' : p < SPACE_IN ? 'Region · Baltic coast' : 'Planet · low orbit';
  if (next !== shownPhase) {
    shownPhase = next;
    phase.textContent = next;
  }
}

const state = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, { p: 1, ease: 'none', duration: 1, onUpdate: () => render(state.p) }, 0);

render(0);
