/**
 * Era grade timeline. One pinned photograph, one scrubbed state object. Scroll moves the
 * grade through three film eras — sepia nitrate, three-strip technicolor, modern digital —
 * by tweening the CSS filter numbers, the grain and vignette levels and a colour tint as
 * plain values, while the year stamp ticks continuously between eras and the era card and
 * stock line swap at each boundary.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the grade lags behind the scroll
const JOIN_IN = 0.12; // where the first re-grade starts on the timeline
const JOIN_LEN = 0.4; // length of each re-grade
const ERAS = [
  {
    year: 1921, sepia: 0.9, sat: 0.5, con: 1.16, bri: 0.92, hue: 0,
    grain: 0.42, vig: 0.85, tint: [104, 62, 18, 0.2],
    kicker: 'Era I — 1921', title: 'Nitrate & silver', stock: 'Kodak 1212 · nitrate · 18 fps',
  },
  {
    year: 1958, sepia: 0.06, sat: 1.95, con: 1.3, bri: 1.05, hue: -8,
    grain: 0.16, vig: 0.5, tint: [255, 92, 40, 0.1],
    kicker: 'Era II — 1958', title: 'Three-strip glory', stock: 'Eastman 5247 · dye transfer',
  },
  {
    year: 2024, sepia: 0, sat: 1.06, con: 1.07, bri: 1, hue: 0,
    grain: 0.07, vig: 0.3, tint: [120, 180, 255, 0.05],
    kicker: 'Era III — 2024', title: 'The graded frame', stock: 'Alexa 35 · LogC · HDR',
  },
];
// ---------------------------------------------------------------------------------------------

const still = document.querySelector('[data-still]');
const tintEl = document.querySelector('[data-tint]');
const grainEl = document.querySelector('[data-grain]');
const vignetteEl = document.querySelector('[data-vignette]');
const yearEl = document.querySelector('[data-year]');
const stockEl = document.querySelector('[data-stock]');
const kickerEl = document.querySelector('[data-kicker]');
const titleEl = document.querySelector('[data-title]');
const gradeEl = document.querySelector('[data-grade]');
const fill = document.querySelector('[data-fill]');
const head = document.querySelector('[data-head]');

// The scrubbed state: every grade number the timeline tweens, tints included as four channels.
const [a, b, c] = ERAS;
const state = {
  year: a.year, sepia: a.sepia, sat: a.sat, con: a.con, bri: a.bri, hue: a.hue,
  grain: a.grain, vig: a.vig, tr: a.tint[0], tg: a.tint[1], tb: a.tint[2], ta: a.tint[3],
};
const keys = ['year', 'sepia', 'sat', 'con', 'bri', 'hue', 'grain', 'vig', 'tr', 'tg', 'tb', 'ta'];

let lastEra = -1;
let lastP = 0;

function render(p) {
  still.style.filter = `sepia(${state.sepia.toFixed(3)}) saturate(${state.sat.toFixed(3)}) contrast(${state.con.toFixed(3)}) brightness(${state.bri.toFixed(3)}) hue-rotate(${state.hue.toFixed(1)}deg)`;
  grainEl.style.opacity = state.grain;
  vignetteEl.style.opacity = state.vig;
  tintEl.style.background = `rgba(${Math.round(state.tr)}, ${Math.round(state.tg)}, ${Math.round(state.tb)}, ${state.ta.toFixed(3)})`;
  yearEl.textContent = String(Math.round(state.year));
  gradeEl.textContent = `SEP ${state.sepia.toFixed(2)} · SAT ${state.sat.toFixed(2)} · GRN ${Math.round(state.grain * 100)}%`;
  fill.style.transform = `scaleX(${p})`;
  const era = p < 0.34 ? 0 : p < 0.76 ? 1 : 2;
  if (era !== lastEra) {
    lastEra = era;
    kickerEl.textContent = ERAS[era].kicker;
    titleEl.textContent = ERAS[era].title;
    stockEl.textContent = ERAS[era].stock;
    gsap.fromTo(head, { autoAlpha: 0.35, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' });
  }
}

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      render(self.progress);
    },
  },
});
const to = (era, at) => {
  const vars = {};
  keys.forEach((key) => {
    vars[key] = era[key] !== undefined ? era[key] : era.tint[['tr', 'tg', 'tb', 'ta'].indexOf(key)];
  });
  timeline.to(state, { ...vars, duration: JOIN_LEN, ease: 'power1.inOut' }, at);
};
to(b, JOIN_IN);
to(c, JOIN_IN + JOIN_LEN + 0.04);

render(0);

window.addEventListener('resize', () => render(lastEra >= 0 ? ScrollTrigger.getById ? 0 : 0 : 0));
