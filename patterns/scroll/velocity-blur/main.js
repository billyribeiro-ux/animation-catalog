/**
 * Velocity blur. Lenis smooths the scroll and reports its velocity. That velocity, clamped, is
 * the amount of a vertical-only Gaussian blur: an feGaussianBlur with a stdDeviation of "0 n"
 * smears along the y axis alone, which CSS blur() cannot do. The amount follows a new velocity at
 * once and relaxes with a time constant once the scroll stops, so text streaks while the page is
 * moving and sharpens as it settles. Only the sections on screen carry the filter, and it is
 * removed entirely below a floor so resting type is perfectly crisp.
 */
import gsap from 'gsap';
import Lenis from 'lenis';

// --- Tunables ---------------------------------------------------------------------------------
const LERP = 0.1; // Lenis easing per frame: lower feels heavier, higher feels crisper
const PX_PER_BLUR = 320; // scroll velocity in px/s that adds one pixel of blur
const MAX_BLUR = 20; // blur in pixels at full velocity
const ATTACK = 0.03; // seconds to reach a higher velocity
const RELEASE = 0.42; // time constant, in seconds, of the sharpening once scrolling stops
const MIN_BLUR = 0.12; // below this the filter is removed so resting type is perfectly crisp
// ---------------------------------------------------------------------------------------------

const lenis = new Lenis({ lerp: LERP, autoRaf: false });
const sections = [...document.querySelectorAll('[data-blur]')];
const filterNode = document.querySelector('[data-streak]');
const directionOut = document.querySelector('[data-direction]');
const velocityOut = document.querySelector('[data-velocity]');
const blurOut = document.querySelector('[data-blur]');
const meter = document.querySelector('[data-meter]');
const clamp = gsap.utils.clamp(0, MAX_BLUR);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { blur: 0 };
let shown = -1;

gsap.ticker.add((time, deltaTime) => {
  lenis.raf(time * 1000);
  // Lenis reports pixels per frame; a native jump holds its velocity for a moment, which
  // gives programmatic scrolls (keys, anchors, the scrollbar) the same treatment as a flick.
  const velocity = Math.abs(lenis.velocity) * 60;
  const target = reduced ? 0 : clamp(velocity / PX_PER_BLUR);
  const tau = target > state.blur ? ATTACK : RELEASE;
  state.blur += (target - state.blur) * (1 - Math.exp(-deltaTime / 1000 / tau));
  if (state.blur < MIN_BLUR) state.blur = 0;
  if (state.blur === shown) return;
  shown = state.blur;

  filterNode.setAttribute('stdDeviation', `0 ${state.blur.toFixed(2)}`);
  sections.forEach((section) => {
    const box = section.getBoundingClientRect();
    const onScreen = box.bottom > 0 && box.top < window.innerHeight;
    section.style.filter = state.blur > 0 && onScreen ? 'url(#streak)' : '';
  });

  directionOut.textContent = lenis.direction > 0 ? '↓' : lenis.direction < 0 ? '↑' : '·';
  velocityOut.textContent = String(Math.round(state.blur * PX_PER_BLUR)).padStart(4, '0'); // smoothed, like the blur
  blurOut.textContent = `${state.blur.toFixed(1)} px`;
  meter.style.transform = `scaleY(${(state.blur / MAX_BLUR).toFixed(3)})`;
});
gsap.ticker.lagSmoothing(0); // the decay must map to real time, never "catch up" after a long frame
