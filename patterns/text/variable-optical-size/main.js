/**
 * Variable optical size on scroll: scrubs Inter Variable's genuine `opsz` axis (14 to 32)
 * alongside optical-size-calibrated tracking and display scale, moving from a sturdy text cut
 * to a crisp display master.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the optical shift lags behind scroll
const OPSZ_MIN = 14; // Inter Variable minimum optical size (text cut)
const OPSZ_MAX = 32; // Inter Variable maximum optical size (display cut)
const WEIGHT_MIN = 460; // slightly lighter weight at text optical size
const WEIGHT_MAX = 540; // crisper presence at display optical size
const SCALE_MIN = 0.58; // specimen scale at text cut
const SCALE_MAX = 1.0; // specimen scale at full display cut
const TRACKING_MIN = 0.02; // em tracking at opsz 14
const TRACKING_MAX = -0.048; // em tracking at opsz 32
// ---------------------------------------------------------------------------------------------

const heroEl = document.querySelector('[data-hero]');
const loupeEl = document.querySelector('[data-loupe]');
const pillEl = document.querySelector('[data-pill]');
const cutNameEl = document.querySelector('[data-cut-name]');
const cutDescEl = document.querySelector('[data-cut-desc]');
const trackingEl = document.querySelector('[data-tracking]');
const scaleEl = document.querySelector('[data-scale]');
const fillEl = document.querySelector('[data-fill]');
const needleEl = document.querySelector('[data-needle]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const lerp = (a, b, t) => a + (b - a) * t;

const STAGES = [
  {
    max: 0.36,
    name: 'Text Master · 14–20pt',
    desc: 'Open counters, sturdy hairlines and relaxed spacing tuned for small reading sizes.',
  },
  {
    max: 0.72,
    name: 'Subhead Master · 20–27pt',
    desc: 'Balanced glyph apertures and tighter sidebearings bridging body copy and display.',
  },
  {
    max: 1.01,
    name: 'Display Master · 27–32pt',
    desc: 'Refined stroke contrast, sculpted terminals and tight tracking built for headline scale.',
  },
];

function applyOptical(progress) {
  const t = Math.max(0, Math.min(1, progress));
  const opsz = lerp(OPSZ_MIN, OPSZ_MAX, t);
  const wght = lerp(WEIGHT_MIN, WEIGHT_MAX, t);
  const scale = lerp(SCALE_MIN, SCALE_MAX, t);
  const tracking = lerp(TRACKING_MIN, TRACKING_MAX, t);

  const variation = `"opsz" ${opsz.toFixed(2)}, "wght" ${wght.toFixed(0)}`;
  heroEl.style.fontVariationSettings = variation;
  heroEl.style.letterSpacing = `${tracking.toFixed(4)}em`;
  gsap.set(heroEl, { scale });

  loupeEl.style.fontVariationSettings = variation;
  loupeEl.style.letterSpacing = `${(tracking * 0.45).toFixed(4)}em`;

  pillEl.textContent = `OPSZ ${opsz.toFixed(1)}`;
  const sign = tracking >= 0 ? '+' : '−';
  trackingEl.textContent = `${sign}${Math.abs(tracking).toFixed(3)}em`;
  scaleEl.textContent = `${scale.toFixed(2)}×`;

  gsap.set(fillEl, { scaleX: t });
  needleEl.style.left = `${(t * 100).toFixed(2)}%`;

  const stage = STAGES.find((entry) => t <= entry.max) || STAGES[STAGES.length - 1];
  cutNameEl.textContent = stage.name;
  cutDescEl.textContent = stage.desc;
}

// Render initial text-master state before registering the scrubbed timeline.
applyOptical(reduced ? 1 : 0);

if (!reduced) {
  const state = { progress: 0 };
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
    state,
    {
      progress: 1,
      duration: 1,
      ease: 'none',
      onUpdate() {
        applyOptical(state.progress);
      },
    },
    0
  );
}
