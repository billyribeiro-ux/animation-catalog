/**
 * Zoom recede crossfade. The outgoing page recedes into Z-space: it shrinks under the
 * stage perspective, blurs and fades while the incoming page starts deep in the same
 * Z-space and rides forward into focus. The two moves overlap, so the handoff reads as
 * one continuous dolly through the page stack.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // seconds for each plane's move
const EASE = 'power2.inOut'; // push in, drift out
const DEPTH = -480; // px of Z-space the pages travel through
const OUT_BLUR = 9; // px of blur the outgoing page gains
const IN_DELAY = 0.28; // seconds the incoming page waits before starting forward
// ---------------------------------------------------------------------------------------------

const outgoing = document.querySelector('[data-outgoing]');
const incoming = document.querySelector('[data-incoming]');
const count = document.querySelector('[data-count]');

const tl = gsap.timeline({ paused: true });
tl.to(
  outgoing,
  { z: DEPTH, autoAlpha: 0, filter: `blur(${OUT_BLUR}px)`, duration: DURATION, ease: EASE },
  0
).fromTo(
  incoming,
  { z: DEPTH, autoAlpha: 0, filter: `blur(${OUT_BLUR}px)` },
  { z: 0, autoAlpha: 1, filter: 'blur(0px)', duration: DURATION, ease: EASE },
  IN_DELAY
);

tl.eventCallback('onComplete', () => {
  count.textContent = '12 · study';
});
tl.eventCallback('onReverseComplete', () => {
  count.textContent = '02 / 11';
});

const next = document.querySelector('.js-next');
const back = document.querySelector('.js-back');
next.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() < 1) tl.play();
});
back.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0) tl.reverse();
});
