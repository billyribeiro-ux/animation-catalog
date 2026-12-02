/**
 * Scroll curtain.
 *
 * A closed theatre curtain holds the hero. Scroll raises it: the curtain climbs off the top
 * of the screen while its hem dips into a shallow curve and settles flat again, and the
 * playbill underneath, which sits a little smaller, grows into place as it is uncovered. The
 * curtain's own title recedes upward as the hem passes. Scrubbed, so the reader decides how
 * far the curtain is up.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the curtain lags behind the scroll
const LIFT_AT = 0.1; // share of the scroll track spent before the curtain starts to rise
const LIFT = 0.8; // share of the scroll track the rise takes
const HEM = 0.85; // how far the hem dips in the middle of the rise, as a share of its height
const RECEDE = 30; // percent the curtain's title travels up while the curtain rises
const SHRINK = 0.92; // scale the playbill sits at while it is covered
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const curtain = document.querySelector('.curtain');
const house = document.querySelector('[data-house]');
const hem = document.querySelector('[data-hem]');
const under = document.querySelector('.under');
const dip = { value: 0 };

// The hem is a shallow curve whose depth follows dip.value: flat, then HEM, then flat.
const drawHem = () => {
  const d = dip.value;
  hem.setAttribute('d', `M0 0 H100 V${3 * d} C75 ${10 * d} 25 ${10 * d} 0 ${3 * d} Z`);
};

if (reduceMotion) {
  curtain.hidden = true;
  gsap.set(under.querySelectorAll('[data-in], [data-line]'), { autoAlpha: 1, y: 0, yPercent: 0 });
} else {
  // One timeline spans the whole track, so scroll progress maps straight onto it.
  const rise = gsap.timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });
  rise
    .to(curtain, { yPercent: -112, ease: 'none', duration: LIFT }, LIFT_AT)
    .to(house, { yPercent: -RECEDE, autoAlpha: 0, ease: 'none', duration: LIFT * 0.35 }, LIFT_AT)
    .fromTo(under, { scale: SHRINK }, { scale: 1, ease: 'none', duration: LIFT }, LIFT_AT)
    .to(dip, { value: HEM, ease: 'sine.inOut', duration: LIFT / 2, onUpdate: drawHem }, LIFT_AT)
    .to(dip, { value: 0, ease: 'sine.inOut', duration: LIFT / 2, onUpdate: drawHem }, LIFT_AT + LIFT / 2)
    // The playbill's content arrives while the curtain is still on its way up.
    .fromTo(
      under.querySelectorAll('[data-line]'),
      { yPercent: 110, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, ease: 'power2.out', stagger: 0.05, duration: 0.3 },
      LIFT_AT + LIFT * 0.42,
    )
    .fromTo(
      under.querySelectorAll('[data-in]'),
      { y: 24, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, ease: 'power2.out', stagger: 0.035, duration: 0.26 },
      LIFT_AT + LIFT * 0.5,
    );

  // The closed curtain's own title enters once, on load.
  document.fonts.ready.then(() => {
    gsap.from(house.children, { y: 26, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.08 });
  });
}
