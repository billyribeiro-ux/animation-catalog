/**
 * Gradient sweep. Each display heading carries a vibrant diagonal band clipped to its
 * glyphs; scroll scrubs the band's background-position across the glyph box, so the colour
 * sweeps through the letters while everything it has not reached stays graphite.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8;           // seconds the sweep lags behind the scroll
const BAND_START = '35% 0%'; // the hero opens with the band already crossing the letters
const BAND_OUT = '100% 0%';  // band fully past the glyphs
const ENTER = 'top 110%';    // a heading starts sweeping just before it enters the fold
const EXIT = 'top 10%';      // ... and finishes while it is still high on screen
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  gsap.utils.toArray('[data-sweep]').forEach((head, index) => {
    const first = index === 0;
    gsap.fromTo(
      head,
      { backgroundPosition: first ? BAND_START : '0% 0%' },
      {
        backgroundPosition: BAND_OUT,
        ease: 'none',
        scrollTrigger: first
          ? { trigger: head.closest('section'), start: 'top top', end: 'bottom 55%', scrub: SCRUB }
          : { trigger: head, start: ENTER, end: EXIT, scrub: SCRUB },
      }
    );
  });
});
