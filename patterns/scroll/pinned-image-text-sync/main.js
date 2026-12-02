/**
 * Pinned image, scrolling steps: a rounded image frame stays sticky while numbered steps of
 * copy scroll past beside it. A ScrollTrigger per step watches the same trigger line; the step
 * that owns it marks itself, its image and its progress mark as active, and CSS crossfades the
 * image while the counter is updated.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top 20%'; // a step takes over when its top crosses 20% of the viewport height
const END = 'bottom 20%'; // and hands over when its bottom crosses the same line
// ---------------------------------------------------------------------------------------------

const steps = [...document.querySelectorAll('[data-step]')];
const images = [...document.querySelectorAll('[data-img]')];
const marks = [...document.querySelectorAll('[data-mark]')];
const readout = document.querySelector('[data-readout]');

function activate(index) {
  steps.forEach((step, at) => step.toggleAttribute('data-active', at === index));
  images.forEach((image, at) => image.toggleAttribute('data-active', at === index));
  marks.forEach((mark, at) => mark.toggleAttribute('data-active', at === index));
  readout.textContent = String(index + 1).padStart(2, '0');
}

steps.forEach((step, index) => {
  ScrollTrigger.create({
    trigger: step,
    start: START,
    end: END,
    onToggle(self) {
      if (self.isActive) activate(index);
    },
  });
});
activate(0);
