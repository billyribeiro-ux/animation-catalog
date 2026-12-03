/**
 * Staggered line mask skew: four lines of bold editorial copy rise sequentially from angled
 * masked baselines, un-skewing smoothly under a cubic-bezier deceleration curve.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(ScrollTrigger, CustomEase);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the line reveal lags behind native scroll
const SKEW_DEG = 10.5; // starting baseline tilt angle in degrees as each line emerges
const START_Y_PCT = 122; // starting vertical offset percentage beneath the mask edge
const LINE_DURATION = 0.54; // timeline share for one line to decelerate into place
const LINE_STAGGER = 0.15; // timeline stagger between consecutive lines
const BEZIER_PATH = 'M0,0 C0.25,0.85 0.35,1 1,1'; // smooth cubic-bezier deceleration curve
// ---------------------------------------------------------------------------------------------

const editorialEase = CustomEase.create('editorialDecel', BEZIER_PATH);
const lines = gsap.utils.toArray('[data-line]');
const angleEl = document.querySelector('[data-angle]');
const progressEl = document.querySelector('[data-progress]');

lines.forEach((line, index) => {
  const initialY = index === 0 ? 48 : index === 1 ? 86 : START_Y_PCT;
  const initialSkew = index === 0 ? SKEW_DEG * 0.68 : index === 1 ? SKEW_DEG * 0.9 : SKEW_DEG;
  gsap.set(line, { yPercent: initialY, skewY: initialSkew });
});

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const maxRemainingSkew = Math.max(0, (1 - p) * SKEW_DEG);
      angleEl.textContent = `SKEW +${maxRemainingSkew.toFixed(1).padStart(4, '0')}°`;
      progressEl.textContent = `REVEAL ${String(Math.round(p * 100)).padStart(3, '0')}%`;
    },
  },
});

lines.forEach((line, index) => {
  timeline.to(
    line,
    {
      yPercent: 0,
      skewY: 0,
      duration: LINE_DURATION,
      ease: editorialEase,
    },
    index * LINE_STAGGER,
  );
});
