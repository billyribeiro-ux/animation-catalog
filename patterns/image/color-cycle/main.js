/**
 * Scroll-scrubbed color grade cycling on a photograph.
 * A single timeline scrubs a normalized progress value from 0 to 1, interpolating hue,
 * saturation, contrast, brightness and a subtle color-blended tint across named LUT stops.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the color grade lags behind the scroll
const MAX_HUE = 285; // total hue rotation in degrees across the scroll range
const GRADES = [
  { name: 'Cobalt Dusk', hue: 0, sat: 115, con: 108, bri: 98, tint: '#3b82f6', accent: '#7ab8ff' },
  { name: 'Verdant Mist', hue: 135, sat: 145, con: 116, bri: 102, tint: '#10b981', accent: '#5eead4' },
  { name: 'Infrared Amber', hue: MAX_HUE, sat: 155, con: 122, bri: 104, tint: '#f97316', accent: '#fb923c' },
];
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const photo = document.querySelector('[data-photo]');
const tint = document.querySelector('[data-tint]');
const hueEl = document.querySelector('[data-hue]');
const satEl = document.querySelector('[data-sat]');
const conEl = document.querySelector('[data-con]');
const gradeEl = document.querySelector('[data-grade]');

const lerp = (a, b, t) => a + (b - a) * t;
const state = { progress: 0 };

function applyGrade(progress) {
  const scaled = progress * (GRADES.length - 1);
  const idx = Math.min(GRADES.length - 2, Math.floor(scaled));
  const local = scaled - idx;
  const from = GRADES[idx];
  const to = GRADES[idx + 1];

  const hue = lerp(from.hue, to.hue, local);
  const sat = lerp(from.sat, to.sat, local);
  const con = lerp(from.con, to.con, local);
  const bri = lerp(from.bri, to.bri, local);
  const tintColor = gsap.utils.interpolate(from.tint, to.tint, local);
  const accentColor = gsap.utils.interpolate(from.accent, to.accent, local);

  photo.style.filter = `hue-rotate(${hue.toFixed(1)}deg) saturate(${sat.toFixed(0)}%) contrast(${con.toFixed(0)}%) brightness(${bri.toFixed(0)}%)`;
  photo.style.transform = `scale(${(1 + progress * 0.06).toFixed(4)})`;
  tint.style.background = tintColor;
  root.style.setProperty('--grade-accent', accentColor);

  hueEl.textContent = `${String(Math.round(hue)).padStart(3, '0')}°`;
  satEl.textContent = `${Math.round(sat)}%`;
  conEl.textContent = `${Math.round(con)}%`;
  gradeEl.textContent = local < 0.5 ? from.name : to.name;
}

applyGrade(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => applyGrade(state.progress),
}, 0);
