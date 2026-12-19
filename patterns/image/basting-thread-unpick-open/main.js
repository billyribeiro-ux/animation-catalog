/**
 * Basting-thread unpick. Six scarlet basting seams hold five linen panels over a photograph.
 * Scroll scrubs one timeline: first each seam's thread is pulled out (the dashed stitch line
 * crawls along itself and is erased from one end by a shrinking clip), then each panel folds
 * away on its left edge and falls open to the photograph beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the motion lags behind the scroll
const UNPICK_START = 0.22; // timeline time when the first seam starts pulling
const SEAM_STAGGER = 0.05; // gap between successive seams starting to pull
const SEAM_PULL = 0.22; // duration of one seam's pull
const DASH_CRAWL = 287; // dashoffset travel along the 15+10 dash pattern
const FOLD_START = 0.6; // timeline time when the first panel folds away
const FOLD_STAGGER = 0.07; // gap between successive panel folds
const FOLD_TIME = 0.11; // duration of one panel's fold
const FOLD_ANGLE = -104; // first panel's fold angle; each next folds 5 degrees further
const VIEW_W = 640; // stitch svg viewBox width
const VIEW_H = 562; // stitch svg viewBox height
// ---------------------------------------------------------------------------------------------

const seams = [...document.querySelectorAll('.seam')];
const panels = [...document.querySelectorAll('.panel')];
const photo = document.querySelector('.photo img');
const stateOut = document.querySelector('[data-state]');
const seamsOut = document.querySelector('[data-seams]');
const panelsOut = document.querySelector('[data-panels]');

panels.forEach((panel) => gsap.set(panel, { transformOrigin: 'left center' }));

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout(self.progress * timeline.duration());
    },
  },
});

// Seams pull in order: the two horizontal basting rows first, then the four verticals.
seams.forEach((line, i) => {
  const rect = document.querySelector(`${line.dataset.clip} rect`);
  const at = UNPICK_START + i * SEAM_STAGGER;
  tl_to_seam(line, rect, at, i >= 2);
});

function tl_to_seam(line, rect, at, vertical) {
  timeline.to(line, { strokeDashoffset: DASH_CRAWL, duration: SEAM_PULL }, at);
  if (vertical) timeline.to(rect, { attr: { y: VIEW_H, height: 0 }, duration: SEAM_PULL }, at);
  else timeline.to(rect, { attr: { x: VIEW_W, width: 0 }, duration: SEAM_PULL }, at);
}

// Panels fold away left-to-right, each on its left edge, falling open like a calendar page.
panels.forEach((panel, i) => {
  timeline.to(
    panel,
    { rotationY: FOLD_ANGLE - i * 5, yPercent: 4, duration: FOLD_TIME, ease: 'power1.in' },
    FOLD_START + i * FOLD_STAGGER,
  );
});
timeline.to(photo, { scale: 1.035, duration: 0.4 }, FOLD_START);

function readout(time) {
  const started = seams.filter((_, i) => time >= UNPICK_START + i * SEAM_STAGGER).length;
  const out = seams.filter((_, i) => time >= UNPICK_START + i * SEAM_STAGGER + SEAM_PULL).length;
  const open = panels.filter((_, i) => time >= FOLD_START + i * FOLD_STAGGER + FOLD_TIME).length;
  const done = open === panels.length;
  stateOut.textContent = done ? 'Unpicked' : started > 0 ? 'Pulling' : 'Basted';
  seamsOut.textContent = `${out}/${seams.length}`;
  panelsOut.textContent = `${open}/${panels.length}`;
}

readout(0);
