/**
 * Horizon Sun Arc: scroll scrubs a celestial orb along an elliptical sky arc from dawn
 * through solar noon to dusk, interpolating multi-stop sky palettes, ground tones, cast
 * monolith shadow skew/length, and live solar telemetry readouts.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the solar arc lags behind scroll
const ARC_RX = 0.414; // horizontal arc semi-axis as fraction of viewport width
const ARC_RY = 0.493; // vertical arc semi-axis as fraction of viewport height
const HORIZON_Y = 0.70; // vertical horizon baseline as fraction of viewport height
const MAX_SHADOW_SKEW = 64; // degrees of shadow slant at dawn/dusk horizon angles
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const skyEl = document.querySelector('[data-sky]');
const groundEl = document.querySelector('[data-ground]');
const sunEl = document.querySelector('[data-sun]');
const glowEl = document.querySelector('[data-glow]');
const shadows = [...document.querySelectorAll('[data-shadow]')];
const monoliths = [...document.querySelectorAll('[data-monolith]')];
const phaseEl = document.querySelector('[data-phase-name]');
const timeEl = document.querySelector('[data-time]');
const elevEl = document.querySelector('[data-elev]');
const azimEl = document.querySelector('[data-azim]');
const kelvinEl = document.querySelector('[data-kelvin]');

const topColor = gsap.utils.interpolate(['#151c38', '#1d568f', '#1c152e']);
const midColor = gsap.utils.interpolate(['#6d476c', '#5fa2d4', '#7a334a']);
const horColor = gsap.utils.interpolate(['#e89472', '#f3e4c7', '#e56335']);
const groundTop = gsap.utils.interpolate(['#1b1929', '#253240', '#1a121b']);
const groundBot = gsap.utils.interpolate(['#0c0c14', '#131b24', '#09070c']);
const sunColor = gsap.utils.interpolate(['#ffd1a8', '#fffbe8', '#ff8c52']);
const glowColor = gsap.utils.interpolate(['rgba(255,168,120,0.52)', 'rgba(255,248,210,0.46)', 'rgba(255,112,62,0.58)']);
const monolithCol = gsap.utils.interpolate(['#161524', '#1c2530', '#140f17']);

const solar = { progress: 0 };

function render(p) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // Angle spans from 166 deg (east horizon) through 90 deg (zenith) to 14 deg (west horizon)
  const deg = 166 - p * 152;
  const rad = (deg * Math.PI) / 180;
  const sx = w * 0.5 + Math.cos(rad) * (w * ARC_RX);
  const sy = h * HORIZON_Y - Math.sin(rad) * (h * ARC_RY);

  gsap.set(sunEl, { x: sx, y: sy });
  gsap.set(glowEl, { x: sx, y: sy });
  sunEl.style.background = sunColor(p);
  sunEl.style.boxShadow = `0 0 42px ${glowColor(p)}`;
  glowEl.style.background = `radial-gradient(circle, ${glowColor(p)} 0%, transparent 70%)`;

  skyEl.style.background = `linear-gradient(180deg, ${topColor(p)} 0%, ${midColor(p)} 52%, ${horColor(p)} 74%, ${groundTop(p)} 75%)`;
  groundEl.style.background = `linear-gradient(180deg, ${groundTop(p)} 0%, ${groundBot(p)} 100%)`;

  const monoFill = monolithCol(p);
  monoliths.forEach((m) => {
    m.style.background = monoFill;
  });

  // Shadow angle flips across solar noon; length shortens near zenith
  const centered = p * 2 - 1; // -1 at dawn, 0 at noon, +1 at dusk
  const skewX = -centered * MAX_SHADOW_SKEW;
  const scaleY = 0.38 + Math.abs(centered) * 0.95;
  const shadowOpacity = 0.42 + (1 - Math.abs(centered)) * 0.35;
  shadows.forEach((s) => {
    gsap.set(s, { skewX, scaleY, opacity: shadowOpacity });
  });

  // Keep sky typography luminous and legible across dawn, midday, and dusk
  stage.style.color = '#f8f5ee';

  // Diurnal telemetry
  const totalMins = Math.round(5 * 60 + 45 + p * (14 * 60)); // 05:45 -> 19:45
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const mm = String(totalMins % 60).padStart(2, '0');
  const elevation = Math.round(8 + Math.sin(p * Math.PI) * 66);
  const azimuth = Math.round(76 + p * 208);
  const compass = azimuth < 135 ? 'E' : azimuth < 225 ? 'S' : 'W';
  const kelvin = Math.round(2500 + Math.sin(p * Math.PI) * 3300 + (1 - p) * 600);

  timeEl.textContent = `${hh}:${mm}`;
  elevEl.textContent = `+${String(elevation).padStart(2, '0')}°`;
  azimEl.textContent = `${String(azimuth).padStart(3, '0')}° ${compass}`;
  kelvinEl.textContent = `${kelvin} K`;

  if (p < 0.28) phaseEl.textContent = 'First Light — Dawn';
  else if (p < 0.72) phaseEl.textContent = 'Solar Zenith — Midday';
  else phaseEl.textContent = 'Civil Twilight — Dusk';
}

render(0);

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(
  solar,
  {
    progress: 1,
    ease: 'none',
    duration: 1,
    onUpdate() {
      render(solar.progress);
    },
  },
  0,
);

window.addEventListener('resize', () => render(solar.progress));
