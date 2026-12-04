/**
 * Scroll-to-top button: hidden at the top of the page, it pops in past a threshold and a
 * circular SVG ring around it fills with the page's scroll progress. Clicking it glides
 * back to the top. The ring is a single circle whose dash offset tracks overall progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SHOW_AFTER = 0.02; // fraction of the page scrolled before the button pops in
const POP_DURATION = 0.6; // seconds for the pop-in
const POP_EASE = 'back.out(1.7)'; // arrival curve; a touch of overshoot reads as springy
const HOVER_SCALE = 1.08; // resting hover scale
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-totop]');
const arc = document.querySelector('[data-arc]');

// The ring is drawn only by script: dash array and offset are set here, never in CSS.
arc.setAttribute('stroke-dasharray', '100');
arc.setAttribute('stroke-dashoffset', '100');

gsap.set(button, { autoAlpha: 0, scale: 0.5, y: 14 });

let shown = false;
const show = (yes) => {
  if (yes === shown) return;
  shown = yes;
  gsap.to(button, {
    autoAlpha: yes ? 1 : 0,
    scale: yes ? 1 : 0.5,
    y: yes ? 0 : 14,
    duration: POP_DURATION,
    ease: yes ? POP_EASE : 'power2.in',
  });
};

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate(self) {
    gsap.set(arc, { attr: { 'stroke-dashoffset': 100 - self.progress * 100 } });
    show(self.progress > SHOW_AFTER);
  },
});

button.addEventListener('mouseenter', () => {
  gsap.to(button, { scale: HOVER_SCALE, duration: 0.3, ease: 'power2.out' });
});
button.addEventListener('mouseleave', () => {
  gsap.to(button, { scale: shown ? 1 : 0.5, duration: 0.35, ease: 'power2.out' });
});
button.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
