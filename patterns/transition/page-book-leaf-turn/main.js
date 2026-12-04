/**
 * Book leaf turn. The outgoing page is one hardcover leaf hinged at the left edge of
 * the screen. It swings through 180 degrees in real perspective while the incoming
 * page waits underneath; the leaf's back face carries that same incoming page, so past
 * the 90-degree point the reader sees it arrive with the leaf rather than after it.
 * Light-keyed shading on both faces sells the turn.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.3; // seconds for the leaf to swing fully over
const EASE = 'power2.inOut'; // weighted lift, fast at the vertical, soft landing
const SHADE_MAX = 0.6; // strongest shading on the leaf at the edge-on moment
const UNDER_DIM = 0.5; // how far the page underneath dims while the leaf crosses it
// ---------------------------------------------------------------------------------------------

const leaf = document.querySelector('[data-leaf]');
const underDim = document.querySelector('[data-under-dim]');
const shadeFront = document.querySelector('[data-shade-front]');
const shadeBack = document.querySelector('[data-shade-back]');
const count = document.querySelector('[data-count]');

// The leaf's back face shows the incoming page, pre-rotated so it lands readable.
document.querySelector('[data-face-back]').prepend(document.querySelector('.page--b').cloneNode(true));

const shade = (progress) => Math.sin(progress * Math.PI);

const tl = gsap.timeline({
  paused: true,
  onUpdate() {
    const glow = shade(this.progress());
    shadeFront.style.opacity = glow * SHADE_MAX;
    shadeBack.style.opacity = glow * SHADE_MAX;
    underDim.style.opacity = glow * UNDER_DIM;
  },
});
tl.fromTo(
  leaf,
  { rotationY: 0 },
  { rotationY: -180, duration: DURATION, ease: EASE },
  0
);

tl.eventCallback('onComplete', () => {
  count.textContent = '85';
});
tl.eventCallback('onReverseComplete', () => {
  count.textContent = '84';
});

const next = document.querySelector('.js-next');
const back = document.querySelector('.js-back');
next.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() < 1) tl.play();
});
back.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0) tl.reverse();
});
