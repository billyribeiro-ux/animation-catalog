/**
 * Scroll-coupled marquee. The band has no motor of its own: every pixel of page scroll drags
 * the type SCROLL_TO_SLIDE pixels through a short exponential lag, so the line's speed and
 * direction are literally the sign and rate of the scroll, and it always settles exactly in
 * step with the page.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCROLL_TO_SLIDE = 0.6; // marquee pixels per pixel of scroll
const LAG = 5.5;            // lag stiffness per second; higher hugs the scroll sooner
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const seq = document.querySelector('[data-seq]');

// Duplicate the sequence until one copy width wraps seamlessly across any viewport.
for (let i = 0; i < 3; i++) track.append(seq.cloneNode(true));

let seqWidth = seq.offsetWidth;
const measure = () => {
  seqWidth = seq.offsetWidth;
};
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);

let x = 0;
gsap.ticker.add((time, deltaMs) => {
  const dt = Math.min(deltaMs, 100) / 1000;
  const target = window.scrollY * SCROLL_TO_SLIDE;
  x += (target - x) * (1 - Math.exp(-LAG * dt));
  gsap.set(track, { x: seqWidth > 0 ? gsap.utils.wrap(-seqWidth, 0, x) : x });
});
