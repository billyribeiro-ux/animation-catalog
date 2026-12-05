/**
 * Eye toggle for password visibility. One paused timeline plays forward to hide the
 * password — the lid blinks shut over the pupil, lashes appear, a slash draws itself
 * across the eye, a dots mask slides over the text and a small visible/hidden tag rolls
 * under the label. Clicking again reverses the same timeline to reveal the password.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_D = 'M2.8 12 C6.2 5.6 17.8 5.6 21.2 12 C17.8 18.4 6.2 18.4 2.8 12 Z';
const CLOSED_D = 'M2.8 12 C6.2 15.2 17.8 15.2 21.2 12 C17.8 16.2 6.2 16.2 2.8 12 Z';
const BLINK_AT = 0; // seconds, when the lid starts closing
const SLASH_AT = 0.3; // seconds, when the slash starts drawing
const MASK_AT = 0.65; // seconds, when the dots mask starts sliding over the text
const TAG_AT = 0.9; // seconds, when the visible/hidden tag rolls
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-eye]');
const lid = document.querySelector('[data-lid]');
const pupil = document.querySelector('[data-pupil]');
const lashes = document.querySelector('[data-lashes]');
const marks = document.querySelector('[data-marks]');
const slash = document.querySelector('[data-slash]');
const mask = document.querySelector('[data-mask]');
const viz = document.querySelector('[data-viz]');

gsap.set(marks, { opacity: 0 });
gsap.set(slash, { drawSVG: '0%' });
gsap.set(mask, { xPercent: -103 });
gsap.set(lashes, { opacity: 0 });

// The whole hide sequence settles by ~1.35s so the toggled-off state (dots, "hidden" tag,
// slashed eye) is on screen well before the gate's second capture stop.
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
tl.to(lid, { attr: { d: CLOSED_D }, duration: 0.4, ease: 'power2.in' }, BLINK_AT)
  .to(pupil, { scale: 0, transformOrigin: '50% 50%', duration: 0.28, ease: 'power2.in' }, BLINK_AT)
  .to(lashes, { opacity: 1, duration: 0.25 }, 0.2)
  .to(marks, { opacity: 1, duration: 0.2 }, SLASH_AT - 0.05)
  .to(slash, { drawSVG: '100%', duration: 0.55, ease: 'power1.inOut' }, SLASH_AT)
  .to(mask, { xPercent: 0, duration: 0.55, ease: 'power2.inOut' }, MASK_AT)
  .to(viz, { yPercent: -50, duration: 0.45, ease: 'power3.inOut' }, TAG_AT);

let hidden = false;
btn.addEventListener('click', () => {
  hidden = !hidden;
  btn.setAttribute('aria-pressed', String(hidden));
  if (hidden) tl.play();
  else tl.reverse();
});
