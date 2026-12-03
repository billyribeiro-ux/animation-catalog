/**
 * Thermal palette shift: scroll continuously interpolates a dark editorial composition through
 * four calibrated color-temperature bands (arctic, boreal, amber, ember) with live Kelvin
 * telemetry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the palette interpolation trails scroll
const BANDS = [
  { name: 'ARCTIC', kelvin: 9500, bg: '#07131e', surface: '#0e2233', accent: '#5ce1e6', muted: '#8fb4c9' },
  { name: 'BOREAL', kelvin: 6200, bg: '#091817', surface: '#122926', accent: '#6ee7b7', muted: '#8fbba8' },
  { name: 'AMBER', kelvin: 3400, bg: '#1a1109', surface: '#2b1c10', accent: '#f5b041', muted: '#c4a682' },
  { name: 'EMBER', kelvin: 1800, bg: '#1c0907', surface: '#30110d', accent: '#ff5733', muted: '#c98e82' },
];
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const chips = [...document.querySelectorAll('[data-chip]')];
const kelvinEl = document.querySelector('[data-kelvin]');
const hexEl = document.querySelector('[data-hex]');
const bandNameEl = document.querySelector('[data-band-name]');
const markerEl = document.querySelector('[data-marker]');

const bgInterp = gsap.utils.interpolate(BANDS.map((b) => b.bg));
const surfaceInterp = gsap.utils.interpolate(BANDS.map((b) => b.surface));
const accentInterp = gsap.utils.interpolate(BANDS.map((b) => b.accent));
const mutedInterp = gsap.utils.interpolate(BANDS.map((b) => b.muted));
const kelvinInterp = gsap.utils.interpolate(BANDS.map((b) => b.kelvin));

function rgbToHex(rgb) {
  const nums = rgb.match(/\d+/g);
  if (!nums || nums.length < 3) return rgb.toUpperCase();
  return (
    '#' +
    nums
      .slice(0, 3)
      .map((n) => Number(n).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function applyThermal(progress) {
  const p = gsap.utils.clamp(0, 1, progress);
  const bg = bgInterp(p);
  const surface = surfaceInterp(p);
  const accent = accentInterp(p);
  const muted = mutedInterp(p);
  const kelvin = Math.round(kelvinInterp(p));

  root.style.setProperty('--bg', bg);
  root.style.setProperty('--surface', surface);
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--muted', muted);

  const idx = Math.min(BANDS.length - 1, Math.round(p * (BANDS.length - 1)));
  kelvinEl.textContent = `${kelvin} K · ${BANDS[idx].name} BAND`;
  hexEl.textContent = rgbToHex(accent);
  bandNameEl.textContent = `0${idx + 1} / ${BANDS[idx].name}`;
  markerEl.style.left = `${(p * 100).toFixed(2)}%`;

  chips.forEach((chip, i) => chip.classList.toggle('active', i === idx));
}

applyThermal(0);

const proxy = { p: 0 };
gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate() {
    applyThermal(proxy.p);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
