/**
 * Pinned before/after wipe. The stage holds the ungraded frame beneath and the graded frame
 * above, clipped from the left by a CSS variable. One scrubbed proxy drives the variable,
 * the divider that rides its edge, the percent readout and the emphasis of the two corner
 * tags, so the wipe tracks the scroll exactly from 0% to 100%.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the wipe lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const divider = document.querySelector('[data-divider]');
const readout = document.querySelector('[data-readout]');
const tagL = document.querySelector('[data-tag-l]');
const tagR = document.querySelector('[data-tag-r]');

const wipe = { p: 0 };

function apply() {
  const pct = wipe.p * 100;
  stage.style.setProperty('--wipe', `${pct.toFixed(3)}%`);
  divider.style.left = `${pct.toFixed(3)}%`;
  readout.textContent = `WIPE ${String(Math.round(pct)).padStart(3, '0')}%`;
  tagL.style.opacity = (0.4 + 0.6 * (1 - Math.min(1, wipe.p * 2))).toFixed(2);
  tagR.style.opacity = (0.4 + 0.6 * Math.max(0, Math.min(1, (wipe.p - 0.5) * 2))).toFixed(2);
}

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

tl.to(wipe, { p: 1, ease: 'none', duration: 1, onUpdate: apply }, 0);
tl.to('[data-hint]', { autoAlpha: 0, duration: 0.05, ease: 'none' }, 0.03);

apply();
