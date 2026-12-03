/**
 * Pinned 3D flip panels. Three specification cards sit in a sticky stage with CSS perspective;
 * a single scrubbed timeline turns each card 180 degrees on its own window of the scroll, one
 * after another, lifting it toward the camera mid-flip so the turn reads as depth, not spin.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7;                                  // seconds the flips trail the scroll
const FLIP_WINDOWS = [[0.04, 0.3], [0.32, 0.58], [0.6, 0.86]]; // scroll progress each panel flips in
const LIFT = 70;                                    // px a panel floats toward the camera mid-flip
// ---------------------------------------------------------------------------------------------

const inners = gsap.utils.toArray('[data-inner]');
const count = document.querySelector('[data-count]');

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.flip-track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const flipped = FLIP_WINDOWS.filter(([, end]) => self.progress > end - 0.02).length;
      count.textContent = `0${flipped}`;
    },
  },
});

inners.forEach((inner, i) => {
  const [start, end] = FLIP_WINDOWS[i];
  const mid = (start + end) / 2;
  tl.fromTo(inner, { rotationY: 0 }, { rotationY: 180, duration: end - start, ease: 'power1.inOut' }, start)
    .to(inner, { z: LIFT, duration: (mid - start) * 0.9, ease: 'power2.out' }, start)
    .to(inner, { z: 0, duration: (end - mid) * 0.9, ease: 'power2.in' }, mid + (end - start) * 0.05);
});
