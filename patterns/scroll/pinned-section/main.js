/**
 * Pinned section. ScrollTrigger pins a full-height section for PIN_LENGTH viewports while one
 * scrubbed timeline plays an inner sequence: each step's copy swaps out, the picture crossfades
 * and a counter counts up. When the timeline ends the pin releases and the page scrolls on.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the sequence lags behind the scroll
const PIN_LENGTH = 3; // viewports of scroll the section stays pinned
const ENTER = 0.11; // share of the timeline in which the next step arrives
const EXIT = 0.05; // share of the timeline in which a step leaves
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const steps = [...scene.querySelectorAll('.step')];
const shots = [...scene.querySelectorAll('.shot')];
const segments = [...scene.querySelectorAll('.rail .seg')];
const fills = segments.map((segment) => segment.querySelector('.fill'));
const SLOT = 1 / steps.length;

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  scene.classList.add('reduced');
  steps.forEach((step) => (step.querySelector('[data-count]').textContent = step.dataset.stat));
} else {
  // One timeline spans the whole pin, so scroll progress and sequence progress are the same number.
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
        // Each rail segment fills across its own third of the pin.
        const current = Math.min(steps.length - 1, Math.floor(self.progress * steps.length));
        fills.forEach((fill, index) => {
          gsap.set(fill, { scaleX: gsap.utils.clamp(0, 1, self.progress * steps.length - index) });
          segments[index].classList.toggle('is-active', index === current);
        });
      },
    },
  });

  steps.forEach((step, index) => {
    const boundary = index * SLOT; // where step `index` has fully arrived
    const count = step.querySelector('[data-count]');
    const value = { current: 0 };

    if (index > 0) {
      const from = boundary - ENTER; // the swap starts here; the outgoing step is already leaving
      timeline.fromTo(step, { autoAlpha: 0, yPercent: 16 }, { autoAlpha: 1, yPercent: 0, duration: ENTER * 0.6, ease: 'power2.out' }, from + ENTER * 0.4);
      timeline.fromTo(shots[index], { autoAlpha: 0, scale: 1.1 }, { autoAlpha: 1, scale: 1, duration: ENTER * 0.65, ease: 'power2.out' }, from + ENTER * 0.35);
      timeline.fromTo(
        value,
        { current: 0 },
        {
          current: Number(step.dataset.stat),
          duration: ENTER * 0.6,
          ease: 'power2.out',
          onUpdate: () => (count.textContent = Math.round(value.current)),
        },
        from + ENTER * 0.4,
      );
    }
    if (index < steps.length - 1) {
      const at = boundary + SLOT - ENTER;
      timeline.to(step, { autoAlpha: 0, yPercent: -8, duration: ENTER * 0.55, ease: 'power2.in' }, at);
      timeline.to(shots[index], { autoAlpha: 0, duration: ENTER * 0.4, ease: 'power1.in' }, at);
    }
  });
}
