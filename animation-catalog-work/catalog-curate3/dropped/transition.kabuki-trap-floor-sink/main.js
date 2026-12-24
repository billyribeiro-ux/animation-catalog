/**
 * Kabuki trap floor sink.
 *
 * The deck is twelve wooden planks laid edge to edge over the page waiting beneath. On the
 * cue the old scene's copy sinks first, then the planks drop away in sequence — each falling
 * past the bottom with a slight tumble and fading as it clears — while the new page rises
 * into the opened gaps and its copy snaps in once the last plank has gone.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PLANK_STAGGER = 0.05; // seconds between successive planks dropping
const PLANK_DROP = 0.55;    // seconds one plank takes to fall through
const T_COPY = 0.08;        // when the old scene's copy sinks
const T_PLANKS = 0.55;      // when the first plank drops
const T_RISE = 0.75;        // when the page beneath starts rising
const T_BCOPY = 1.5;        // when the new page's copy snaps in
// ---------------------------------------------------------------------------------------------

const planks = gsap.utils.toArray('.plank');
const viewB = document.querySelector('[data-b]');
const dust = document.querySelector('.dust');

gsap.set(viewB, { yPercent: 9, scale: 0.985 });
gsap.set('[data-bcopy]', { autoAlpha: 0, y: 26 });

document.querySelector('.go').addEventListener('click', () => {
  gsap
    .timeline()
    .to('.go', { autoAlpha: 0, duration: 0.18 }, 0)
    .to('[data-acopy]', { yPercent: 30, autoAlpha: 0, duration: 0.28, ease: 'power2.in', stagger: 0.04 }, T_COPY)
    .to(planks, {
      yPercent: 135,
      rotation: (i) => (i % 2 ? 5 : -4),
      duration: PLANK_DROP,
      ease: 'power2.in',
      stagger: { each: PLANK_STAGGER },
    }, T_PLANKS)
    .to(planks, { autoAlpha: 0, duration: 0.16, ease: 'power1.in', stagger: { each: PLANK_STAGGER } }, T_PLANKS + 0.34)
    .fromTo(dust, { opacity: 0.55 }, { opacity: 0, duration: 0.55, ease: 'power1.out', immediateRender: false }, T_PLANKS + 0.2)
    .to(viewB, { yPercent: 0, scale: 1, duration: 0.7, ease: 'power2.out' }, T_RISE)
    .to('[data-bcopy]', { autoAlpha: 1, y: 0, duration: 0.26, ease: 'power3.out', stagger: 0.06 }, T_BCOPY);
});

document.querySelector('.ret').addEventListener('click', () => window.location.reload());
