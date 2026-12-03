/**
 * Duotone gradient map: the photograph is held in greyscale while two blended overlays
 * impose the map — a shadow ink in "lighten" (blacks become the ink) and a highlight ink in
 * "darken" (whites become the ink). Scroll fades the map in, swings its angle and
 * crossfades into a second ink pair.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the map lags behind the scroll
const ANGLE_START = 115; // angle of the map when it arrives
const ANGLE_TRAVEL = 130; // degrees the map swings across the scroll
const SHADOW_A = '#2b1e78'; // first ink pair: shadow
const HIGHLIGHT_A = '#ffc9a3'; // first ink pair: highlight
const SHADOW_B = '#0c5a4e'; // second ink pair: shadow
const HIGHLIGHT_B = '#ffb547'; // second ink pair: highlight
const MAP_IN = 0.3; // scroll progress at which the map is fully in
const CROSS_START = 0.45; // progress where the ink-pair crossfade begins
const CROSS_END = 0.92; // progress where it ends
// ---------------------------------------------------------------------------------------------

const shadow = document.querySelector('[data-shadow]');
const glow = document.querySelector('[data-glow]');
const readout = document.querySelector('[data-readout]');
const paletteName = document.querySelector('[data-palette]');
const fill = document.querySelector('[data-fill]');

const toShadowB = gsap.utils.interpolate(SHADOW_A, SHADOW_B);
const toHighlightB = gsap.utils.interpolate(HIGHLIGHT_A, HIGHLIGHT_B);

const map = { p: 0 };
const apply = (p) => {
  const mapIn = gsap.utils.clamp(0, 1, p / MAP_IN);
  const cross = gsap.utils.clamp(0, 1, (p - CROSS_START) / (CROSS_END - CROSS_START));
  const angle = ANGLE_START + ANGLE_TRAVEL * p;
  const shadowInk = toShadowB(cross);
  const highlightInk = toHighlightB(cross);
  // Sweep each ink towards the other along the gradient so the map drifts across the frame.
  const shadowSweep = gsap.utils.interpolate(shadowInk, highlightInk)(0.22);
  const highlightSweep = gsap.utils.interpolate(highlightInk, shadowInk)(0.4);
  shadow.style.background = `linear-gradient(${angle}deg, ${shadowInk}, ${shadowSweep})`;
  glow.style.background = `linear-gradient(${angle}deg, ${highlightSweep}, ${highlightInk})`;
  shadow.style.opacity = mapIn.toFixed(3);
  glow.style.opacity = mapIn.toFixed(3);
  paletteName.textContent = cross < 0.5 ? 'indigo → peach' : 'teal → amber';
  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')} · ${Math.round(angle)}°`;
};
apply(0);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(map, { p: 1, ease: 'none', duration: 1, onUpdate: () => apply(map.p) }, 0);
