/**
 * Illuminated drop cap. One scrubbed timeline finishes a manuscript leaf as it is pinned:
 * the ornate double frame draws itself stroke by stroke, gold is wiped down the initial,
 * and the first paragraph rises line by line out of the parchment.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the illumination lags behind the scroll
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const lines = [];
  document.querySelectorAll('[data-para]').forEach((para) => {
    lines.push(...SplitText.create(para, { type: 'lines', mask: 'lines' }).lines);
  });

  gsap.set('[data-gold]', { clipPath: 'inset(0% 0% 100% 0%)' });
  gsap.set(lines, { yPercent: 115 });
  gsap.set('[data-glow]', { opacity: 0 });
  gsap.set('[data-incipit]', { autoAlpha: 0 });

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '[data-leafwrap]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });

  tl.fromTo('[data-rect]', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.26, stagger: 0.07, ease: 'power1.inOut' }, 0.02)
    .fromTo('[data-corner]', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.1, stagger: 0.025 }, 0.2)
    .fromTo('[data-tick]', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.06, stagger: 0.015 }, 0.24)
    .to('[data-glow]', { opacity: 0.6, duration: 0.18 }, 0.3)
    .to('[data-gold]', { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.24, ease: 'power1.inOut' }, 0.32)
    .fromTo(lines, { yPercent: 115 }, { yPercent: 0, duration: 0.3, stagger: 0.02, ease: 'power2.out' }, 0.42)
    .to('[data-incipit]', { autoAlpha: 1, duration: 0.08 }, 0.88);
});
