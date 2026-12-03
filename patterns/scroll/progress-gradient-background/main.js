/**
 * Scroll-Progress Gradient Background.
 *
 * Scrubs a multi-stop HSL radial and linear gradient across curated hue keyframes so the entire
 * page backdrop shifts continuously from indigo dusk through solar ember to coastal viridian.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.35; // seconds of smoothing on the hue shift
const HUE_STOPS = [
  { at: 0, base: 248, accent: 288, name: 'Phase I · Indigo Dusk' },
  { at: 0.5, base: 18, accent: 42, name: 'Phase II · Solar Ember' },
  { at: 1, base: 168, accent: 196, name: 'Phase III · Coastal Viridian' },
];
// ---------------------------------------------------------------------------------------------

const backdrop = document.querySelector('[data-backdrop]');
const swatch = document.querySelector('[data-swatch]');
const hueLabel = document.querySelector('[data-hue-label]');
const phaseName = document.querySelector('[data-phase-name]');
const thumb = document.querySelector('[data-thumb]');
const pctEl = document.querySelector('[data-pct]');

// Interpolate monotonically forward around the 360-degree color wheel (248 -> 378/18 -> 528/168).
const UNWRAPPED = [
  { at: 0, base: HUE_STOPS[0].base, accent: HUE_STOPS[0].accent },
  { at: 0.5, base: HUE_STOPS[1].base + 360, accent: HUE_STOPS[1].accent + 360 },
  { at: 1, base: HUE_STOPS[2].base + 360, accent: HUE_STOPS[2].accent + 360 },
];

function sampleHue(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const seg = clamped < 0.5 ? 0 : 1;
  const a = UNWRAPPED[seg];
  const b = UNWRAPPED[seg + 1];
  const local = (clamped - a.at) / (b.at - a.at);
  const base = ((a.base + (b.base - a.base) * local) % 360 + 360) % 360;
  const accent = ((a.accent + (b.accent - a.accent) * local) % 360 + 360) % 360;
  return { base, accent };
}

function renderGradient(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const { base, accent } = sampleHue(clamped);
  const x1 = 18 + clamped * 56;
  const y1 = 22 + Math.sin(clamped * Math.PI) * 28;
  const x2 = 84 - clamped * 48;
  const y2 = 76 - clamped * 34;

  const cGlowA = `hsl(${accent.toFixed(1)} 78% 46% / 0.72)`;
  const cGlowB = `hsl(${base.toFixed(1)} 74% 38% / 0.75)`;
  const cDeep = `hsl(${base.toFixed(1)} 52% 11%)`;
  const cMid = `hsl(${((base + 14) % 360).toFixed(1)} 56% 19%)`;

  backdrop.style.background = [
    `radial-gradient(62% 66% at ${x1.toFixed(1)}% ${y1.toFixed(1)}%, ${cGlowA}, transparent 68%)`,
    `radial-gradient(58% 64% at ${x2.toFixed(1)}% ${y2.toFixed(1)}%, ${cGlowB}, transparent 70%)`,
    `linear-gradient(155deg, ${cMid} 0%, ${cDeep} 100%)`,
  ].join(', ');

  const displayHue = Math.round(base);
  swatch.style.background = `hsl(${displayHue} 78% 52%)`;
  hueLabel.textContent = `HUE ${String(displayHue).padStart(3, '0')}°`;
  pctEl.textContent = `${String(Math.round(clamped * 100)).padStart(3, '0')}%`;
  thumb.style.left = `${(clamped * 100).toFixed(2)}%`;

  const activePhase = clamped < 0.34 ? HUE_STOPS[0].name : clamped < 0.74 ? HUE_STOPS[1].name : HUE_STOPS[2].name;
  phaseName.textContent = activePhase;
}

const state = { progress: 0 };

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => renderGradient(state.progress),
});

renderGradient(0);
