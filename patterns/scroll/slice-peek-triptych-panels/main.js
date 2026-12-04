/**
 * Slice peek triptych panels. A pinned frame printed as one continuous photograph splits into
 * three vertical slices: the outer two part sideways first, then the middle lifts away, each
 * opening a peek onto a different scene behind it while its caption rises into place.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SIDE_EXIT = 104; // xPercent the outer slices travel to leave the frame
const MIDDLE_EXIT = 106; // yPercent the middle slice travels upward
const MIDDLE_DEPART = 0.45; // timeline moment the middle slice starts moving
const COVER_FADE = 0.14; // the cover title is gone by this moment
// ---------------------------------------------------------------------------------------------

const slices = [...document.querySelectorAll('.slice')];
const track = document.querySelector('[data-track]');

// Each slice shows its third of one continuous print: cover-fit the artwork across the
// stage, then shift the background a slice-width left per column. The asset is 1600x1000.
const ART_W = 1600;
const ART_H = 1000;

function layoutSlices() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const scale = Math.max(w / ART_W, h / ART_H);
  const dw = ART_W * scale;
  const dh = ART_H * scale;
  const ox = (w - dw) / 2;
  const oy = (h - dh) / 2;
  slices.forEach((el, i) => {
    el.style.backgroundSize = `${dw}px ${dh}px`;
    el.style.backgroundPosition = `${ox - i * (w / 3)}px ${oy}px`;
  });
}

layoutSlices();

const timeline = gsap.timeline({
  defaults: { ease: 'power1.inOut' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
  },
});

timeline
  .to('[data-slice="l"]', { xPercent: -SIDE_EXIT, duration: 0.42 }, 0)
  .to('[data-slice="r"]', { xPercent: SIDE_EXIT, duration: 0.42 }, 0)
  .to('[data-cover-title]', { autoAlpha: 0, duration: COVER_FADE }, 0)
  .fromTo(
    '[data-panel="0"] .panel-cap',
    { autoAlpha: 0, y: 24 },
    { autoAlpha: 1, y: 0, duration: 0.2 },
    0.18
  )
  .fromTo(
    '[data-panel="2"] .panel-cap',
    { autoAlpha: 0, y: 24 },
    { autoAlpha: 1, y: 0, duration: 0.2 },
    0.22
  )
  .to('[data-slice="c"]', { yPercent: -MIDDLE_EXIT, duration: 0.5 }, MIDDLE_DEPART)
  .fromTo(
    '[data-panel="1"] .panel-cap',
    { autoAlpha: 0, y: 24 },
    { autoAlpha: 1, y: 0, duration: 0.2 },
    MIDDLE_DEPART + 0.12
  );

window.addEventListener('resize', layoutSlices);
