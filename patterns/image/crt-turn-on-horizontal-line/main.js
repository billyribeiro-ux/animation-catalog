/**
 * CRT turn-on horizontal line expansion.
 *
 * Scroll scrubs the cathode-ray vertical deflection from a blazing white-cyan horizontal
 * scanline across dark monitor glass through a glowing mid-expansion raster band into a
 * settled full-frame photograph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the raster lags behind scroll
const PEAK_BRIGHTNESS = 2.3; // phosphor overdrive brightness during early expansion
const INITIAL_INSET_Y = 49.4; // vertical clip-path inset (%) at ignition line state
const REST_SCANLINE_OPACITY = 0.34; // subtle scanline texture once full frame settles
// ---------------------------------------------------------------------------------------------

const raster = document.querySelector('[data-raster]');
const img = document.querySelector('[data-img]');
const beam = document.querySelector('[data-beam]');
const scanlines = document.querySelector('[data-scanlines]');
const dot = document.querySelector('[data-dot]');
const stateEl = document.querySelector('[data-state]');
const apertureEl = document.querySelector('[data-aperture]');

const state = { progress: 0 };

function apply(p) {
  const expand = Math.min(1, Math.max(0, (p - 0.04) / 0.88));
  const curved = expand * expand * (3 - 2 * expand);
  const insetY = INITIAL_INSET_Y * (1 - curved);
  const insetX = Math.max(0, (1 - p * 4.5) * 3.5);

  raster.style.clipPath = `inset(${insetY.toFixed(2)}% ${insetX.toFixed(2)}% ${insetY.toFixed(2)}% ${insetX.toFixed(2)}%)`;

  const brightness = 1 + (PEAK_BRIGHTNESS - 1) * Math.pow(1 - curved, 1.5);
  const contrast = 1 + 0.35 * (1 - curved);
  raster.style.filter = `brightness(${brightness.toFixed(2)}) contrast(${contrast.toFixed(2)})`;

  const sy = 0.84 + 0.16 * curved;
  img.style.transform = `scaleY(${sy.toFixed(3)})`;

  const beamOpacity = Math.max(0, 1 - Math.pow(curved, 0.72));
  const beamScaleX = 0.92 + 0.08 * Math.min(1, p * 4);
  const beamScaleY = 1 + curved * 22;
  beam.style.opacity = beamOpacity.toFixed(3);
  beam.style.transform = `translateY(-50%) scaleX(${beamScaleX.toFixed(3)}) scaleY(${beamScaleY.toFixed(2)})`;

  scanlines.style.opacity = (0.78 - (0.78 - REST_SCANLINE_OPACITY) * curved).toFixed(2);

  const pct = Math.max(1, Math.round(curved * 100));
  apertureEl.textContent = `VERTICAL DEFLECTION · ${String(pct).padStart(2, '0')}%`;

  if (p < 0.12) {
    stateEl.textContent = 'IGNITION · HORIZONTAL LINE';
    dot.style.background = '#ffb84d';
    dot.style.boxShadow = '0 0 10px rgba(255, 184, 77, 0.85)';
  } else if (p < 0.88) {
    stateEl.textContent = 'EXPANDING · RASTER SYNC';
    dot.style.background = '#70d6ff';
    dot.style.boxShadow = '0 0 12px rgba(112, 214, 255, 0.9)';
  } else {
    stateEl.textContent = 'SIGNAL LOCKED · 60 Hz';
    dot.style.background = '#5eea7a';
    dot.style.boxShadow = '0 0 10px rgba(94, 234, 122, 0.85)';
  }
}

apply(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => apply(state.progress),
}, 0);
