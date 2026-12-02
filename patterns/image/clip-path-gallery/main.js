/**
 * Clip-path gallery. Three framed artworks sit in a pinned museum grid while a single
 * scrubbed ScrollTrigger timeline morphs each plate's CSS clip-path geometry (inset arch,
 * 8-vertex polygon morphs, circular aperture and a secondary diagonal wipe layer).
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the clip-path morph lags behind scroll
const IMAGE_SCALE_MIN = 1.02; // resting image scale inside an open frame
const IMAGE_SCALE_MAX = 1.24; // zoomed image scale inside a tight aperture
const SHAPES = {
  archOpen: 'inset(0% 0% 0% 0% round 240px 240px 14px 14px)',
  pillTight: 'inset(14% 12% 14% 12% round 180px 180px 180px 180px)',
  rectFrame: 'inset(2% 2% 2% 2% round 12px 12px 12px 12px)',
  diamond: 'polygon(50% 4%, 73% 27%, 96% 50%, 73% 73%, 50% 96%, 27% 73%, 4% 50%, 27% 27%)',
  chamfer: 'polygon(14% 0%, 86% 0%, 100% 14%, 100% 86%, 86% 100%, 14% 100%, 0% 86%, 0% 14%)',
  slant: 'polygon(18% 4%, 58% 4%, 98% 4%, 90% 50%, 82% 96%, 42% 96%, 2% 96%, 10% 50%)',
  circleTight: 'circle(34% at 50% 50%)',
  circleMid: 'circle(44% at 50% 50%)',
  circleOpen: 'circle(72% at 50% 50%)',
  wipeClosed: 'polygon(0% 100%, 0% 100%, 0% 100%, 0% 100%)',
  wipeMid: 'polygon(0% 100%, 55% 45%, 100% 100%, 0% 100%)',
  wipeOpen: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)',
};
// ---------------------------------------------------------------------------------------------

const clips = [0, 1, 2].map((i) => document.querySelector(`[data-clip="${i}"]`));
const imgs = [0, 1, 2].map((i) => document.querySelector(`[data-img="${i}"]`));
const cards = [0, 1, 2].map((i) => document.querySelector(`[data-card="${i}"]`));
const labels = [0, 1, 2].map((i) => document.querySelector(`[data-label="${i}"]`));
const acts = [0, 1, 2].map((i) => document.querySelector(`[data-act="${i}"]`));
const revealLayer = document.querySelector('[data-reveal-layer]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const pct = document.querySelector('[data-pct]');

const ACT_META = [
  { headline: 'ACT 01 · ARCH / DIAMOND / CIRCLE', labels: ['ARCH', 'DIAMOND', 'CIRCLE'] },
  { headline: 'ACT 02 · PILL / CHAMFER / ORB', labels: ['CAPSULE', 'CHAMFER', 'LENS'] },
  { headline: 'ACT 03 · WIPE / SLANT / FULL', labels: ['DIAGONAL WIPE', 'PARALLELOGRAM', 'APERTURE'] },
];

// Set initial states outside the scrubbed timeline so scroll 0 renders cleanly immediately.
gsap.set(clips[0], { clipPath: SHAPES.archOpen });
gsap.set(clips[1], { clipPath: SHAPES.diamond });
gsap.set(clips[2], { clipPath: SHAPES.circleTight });
gsap.set(revealLayer, { clipPath: SHAPES.wipeClosed });
gsap.set(imgs[0], { scale: IMAGE_SCALE_MIN });
gsap.set(imgs[1], { scale: IMAGE_SCALE_MAX });
gsap.set(imgs[2], { scale: IMAGE_SCALE_MAX });

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      gsap.set(fill, { scaleX: p });
      pct.textContent = String(Math.round(p * 100)).padStart(3, '0');
      const stageIndex = p < 0.34 ? 0 : p < 0.72 ? 1 : 2;
      readout.textContent = ACT_META[stageIndex].headline;
      labels.forEach((el, i) => {
        el.textContent = ACT_META[stageIndex].labels[i];
      });
      cards.forEach((card, i) => card.classList.toggle('is-active', i === stageIndex));
      acts.forEach((act, i) => act.classList.toggle('is-current', i === stageIndex));
    },
  },
});

// First half (0 -> 0.5): Plate 0 contracts to capsule, Plate 1 opens to chamfered octagon, Plate 2 expands orb.
tl.to(clips[0], { clipPath: SHAPES.pillTight, duration: 0.5 }, 0)
  .to(imgs[0], { scale: IMAGE_SCALE_MAX, duration: 0.5 }, 0)
  .to(clips[1], { clipPath: SHAPES.chamfer, duration: 0.5 }, 0)
  .to(imgs[1], { scale: IMAGE_SCALE_MIN, duration: 0.5 }, 0)
  .to(clips[2], { clipPath: SHAPES.circleMid, duration: 0.5 }, 0)
  .to(imgs[2], { scale: 1.12, duration: 0.5 }, 0)
  .to(revealLayer, { clipPath: SHAPES.wipeMid, duration: 0.5 }, 0);

// Second half (0.5 -> 1.0): Plate 0 reveals second artwork in framed rect, Plate 1 tilts to slant, Plate 2 opens full.
tl.to(clips[0], { clipPath: SHAPES.rectFrame, duration: 0.5 }, 0.5)
  .to(imgs[0], { scale: IMAGE_SCALE_MIN, duration: 0.5 }, 0.5)
  .to(revealLayer, { clipPath: SHAPES.wipeOpen, duration: 0.5 }, 0.5)
  .to(clips[1], { clipPath: SHAPES.slant, duration: 0.5 }, 0.5)
  .to(imgs[1], { scale: IMAGE_SCALE_MAX, duration: 0.5 }, 0.5)
  .to(clips[2], { clipPath: SHAPES.circleOpen, duration: 0.5 }, 0.5)
  .to(imgs[2], { scale: IMAGE_SCALE_MIN, duration: 0.5 }, 0.5);
