/**
 * Mask shrink exit: as each editorial photograph travels toward the top edge of the viewport,
 * its clip-path inset closes inward while the image inside counter-scales subtly, leaving the
 * quiet ghost frame behind to mark the original footprint.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the clip mask lags behind the scroll
const EXIT_INSET_X = 28; // horizontal clip-path inset (%) at full exit
const EXIT_INSET_TOP = 18; // top clip-path inset (%) at full exit
const EXIT_INSET_BOTTOM = 10; // bottom clip-path inset (%) at full exit
const EXIT_RADIUS = 22; // corner radius (px) as the mask shrinks
const IMAGE_ZOOM = 1.16; // counter-scale on the image inside the shrinking mask
// ---------------------------------------------------------------------------------------------

const plates = document.querySelectorAll('[data-plate]');

plates.forEach((plate) => {
  const mask = plate.querySelector('[data-mask]');
  const img = plate.querySelector('[data-img]');
  const readout = plate.querySelector('[data-state]');

  // Set explicit open state before constructing the scrubbed timeline.
  gsap.set(mask, { clipPath: 'inset(0% 0% 0% 0% round 0px)' });
  gsap.set(img, { scale: 1, yPercent: 0 });

  const tl = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: plate,
      start: 'top 22%',
      end: 'bottom top',
      scrub: SCRUB,
      onUpdate(self) {
        const openPct = Math.round((1 - self.progress * 0.56) * 100);
        readout.textContent = self.progress > 0.04 ? `MASKED · ${openPct}%` : 'OPEN · 100%';
      },
    },
  });

  tl.to(
    mask,
    {
      clipPath: `inset(${EXIT_INSET_TOP}% ${EXIT_INSET_X}% ${EXIT_INSET_BOTTOM}% ${EXIT_INSET_X}% round ${EXIT_RADIUS}px)`,
    },
    0,
  ).to(
    img,
    {
      scale: IMAGE_ZOOM,
      yPercent: -6,
    },
    0,
  );
});
