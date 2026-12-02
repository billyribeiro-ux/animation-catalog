/**
 * Pinned text swap. A full-viewport hero pins while scroll scrubs through its headlines. Each
 * headline is authored as masked lines: the outgoing lines rise out of their masks and the
 * next ones rise in from below with a stagger, while the picture behind crossfades and slowly
 * settles. A pager shows which headline is on screen.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the swap lags behind the scroll
const PIN_LENGTH = 3; // viewports of scroll the hero stays pinned
const IN = 0.13; // share of the pin in which the next headline rises in
const OUT = 0.07; // share of the pin in which the outgoing headline leaves
const SETTLE = 0.08; // the incoming headline is in place this long before its stop
const LEAVE = 0.1; // the headline leaves this long after its stop
const STAGGER = 0.03; // between the lines of one headline
const PUSH = 1.12; // scale of a picture when its headline arrives; it eases to 1
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const slides = [...scene.querySelectorAll('.slide')];
const pictures = [...scene.querySelectorAll('.bg img')];
const labels = slides.map((slide) => slide.dataset.label);
const count = scene.querySelector('[data-count]');
const label = scene.querySelector('.pager [data-label]');
const bars = [...scene.querySelectorAll('[data-bar]')];
const last = slides.length - 1;

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  scene.classList.add('reduced');
} else {
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: scene,
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN_LENGTH}`,
      pin: true,
      scrub: SCRUB,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate(self) {
        const index = Math.round(self.progress * last);
        count.textContent = String(index + 1).padStart(2, '0');
        label.textContent = labels[index];
        bars.forEach((bar, at) => gsap.set(bar, { scaleX: gsap.utils.clamp(0, 1, self.progress * last - at + 1) }));
      },
    },
  });

  slides.forEach((slide, index) => {
    const lines = slide.querySelectorAll('.line > span');
    const copy = slide.querySelector('p');
    const stop = index / last; // pin progress at which this headline is fully on screen

    if (index > 0) {
      const arrive = stop - SETTLE - IN;
      timeline.fromTo(pictures[index], { autoAlpha: 0 }, { autoAlpha: 1, duration: OUT + IN }, arrive);
      timeline.fromTo(lines, { yPercent: 115 }, { yPercent: 0, duration: IN, ease: 'power3.out', stagger: STAGGER }, arrive);
      timeline.fromTo(copy, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: IN * 0.8, ease: 'power2.out' }, arrive + IN * 0.3);
    }
    if (index < last) {
      timeline.to(lines, { yPercent: -115, duration: OUT, ease: 'power2.in', stagger: STAGGER }, stop + LEAVE);
      timeline.to(copy, { autoAlpha: 0, y: -14, duration: OUT, ease: 'power2.in' }, stop + LEAVE);
    }

    // Each picture arrives a little larger than its frame and settles while its headline is read.
    const from = index ? stop - SETTLE - IN : 0;
    timeline.fromTo(pictures[index], { scale: PUSH }, { scale: 1, duration: Math.min(0.42, 1 - from) }, from);
  });
}
