/**
 * Liquid wipe: an SVG feTurbulence + feDisplacementMap filter warps a sweeping mask wave
 * across the viewport to melt cleanly between two contrasting editorial views.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.5; // seconds for the liquid wave to cross the viewport
const EASE = 'sine.inOut'; // sweep easing curve
const TURBULENCE_SCALE = 260; // peak pixel displacement at mid-wipe
const BASE_FREQ_X = 0.008; // horizontal noise frequency of the liquid ripples
const BASE_FREQ_Y = 0.015; // vertical noise frequency along the wave front
const WAVE_BOW = 0.16; // viewport-width curvature added to the leading edge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const views = [...document.querySelectorAll('[data-view]')];
const svg = document.querySelector('[data-svg]');
const filter = document.getElementById('liquid-filter');
const mask = document.getElementById('liquid-mask');
const maskBg = document.getElementById('mask-bg');
const maskWave = document.getElementById('mask-wave');
const turb = document.getElementById('liquid-turb');
const disp = document.getElementById('liquid-disp');

let width = 1280;
let height = 720;
let current = 0;
let busy = false;

turb.setAttribute('baseFrequency', `${BASE_FREQ_X} ${BASE_FREQ_Y}`);

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  filter.setAttribute('x', String(-TURBULENCE_SCALE));
  filter.setAttribute('y', String(-TURBULENCE_SCALE));
  filter.setAttribute('width', String(width + TURBULENCE_SCALE * 2));
  filter.setAttribute('height', String(height + TURBULENCE_SCALE * 2));
  mask.setAttribute('x', '0');
  mask.setAttribute('y', '0');
  mask.setAttribute('width', String(width));
  mask.setAttribute('height', String(height));
  maskBg.setAttribute('x', '0');
  maskBg.setAttribute('y', '0');
  maskBg.setAttribute('width', String(width));
  maskBg.setAttribute('height', String(height));
}

function updateLiquid(progress, reverse) {
  const pad = TURBULENCE_SCALE * 0.65;
  const bell = Math.sin(progress * Math.PI);
  const scale = bell * TURBULENCE_SCALE;
  disp.setAttribute('scale', scale.toFixed(1));

  // Sweep a bowed leading edge from off-left to past-right (or right-to-left on reverse).
  const lead = reverse
    ? width + pad - progress * (width + pad * 2)
    : -pad + progress * (width + pad * 2);
  const bow = (reverse ? -1 : 1) * width * WAVE_BOW * bell;
  const c1x = lead + bow;
  const c2x = lead - bow * 0.55;

  const maskPath = reverse
    ? `M ${width + pad} ${-pad} L ${lead} ${-pad} C ${c1x} ${height * 0.34}, ${c2x} ${height * 0.68}, ${lead} ${height + pad} L ${width + pad} ${height + pad} Z`
    : `M ${-pad} ${-pad} L ${lead} ${-pad} C ${c1x} ${height * 0.34}, ${c2x} ${height * 0.68}, ${lead} ${height + pad} L ${-pad} ${height + pad} Z`;

  maskWave.setAttribute('d', maskPath);
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;
  const reverse = next < current;
  const outView = views[current];
  const inView = views[next];

  outView.className = 'view ' + (current === 0 ? 'view--a' : 'view--b') + ' is-under';
  inView.className = 'view ' + (next === 0 ? 'view--a' : 'view--b') + ' is-masked';

  const proxy = { p: 0 };
  updateLiquid(0, reverse);

  gsap.to(proxy, {
    p: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      updateLiquid(proxy.p, reverse);
    },
    onComplete() {
      outView.className = 'view ' + (current === 0 ? 'view--a' : 'view--b') + ' is-hidden';
      inView.className = 'view ' + (next === 0 ? 'view--a' : 'view--b') + ' is-active';
      disp.setAttribute('scale', '0');
      current = next;
      busy = false;
    },
  });
}

document.querySelectorAll('[data-trigger]').forEach((button) => {
  button.addEventListener('click', () => transitionTo(current === 0 ? 1 : 0));
});

window.addEventListener('resize', resize);
resize();
