/**
 * Progress thumb on a horizontal gallery. The page's scroll progress is copied into a nested
 * horizontal scroller (a nested scroller never moves on its own when the window scrolls, so
 * a few lines bridge the two — this is also how headless capture drives the gallery). The
 * brass thumb then reads its position from the scroller's own scrollLeft, so it stays honest
 * whichever of the two sources moved last.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GALLERY_LAG = 0.14; // share of the remaining distance the gallery covers per frame
const ROMAN = ['I', 'II', 'III', 'IV', 'V']; // one label per plate
// ---------------------------------------------------------------------------------------------

const run = document.querySelector('[data-run]');
const scroller = document.querySelector('[data-scroller]');
const thumb = document.querySelector('[data-thumb]');
const readout = document.querySelector('[data-readout]');
const rail = document.querySelector('.rail');

const st = ScrollTrigger.create({
  trigger: run,
  start: 'top top',
  end: 'bottom bottom',
});

function maxScroll() {
  return Math.max(1, scroller.scrollWidth - scroller.clientWidth);
}

gsap.ticker.add(() => {
  // Bridge: page scroll decides where the gallery should be; it glides there.
  const target = st.progress * maxScroll();
  const diff = target - scroller.scrollLeft;
  if (Math.abs(diff) > 0.5) scroller.scrollLeft += diff * GALLERY_LAG;
  else scroller.scrollLeft = target;

  // The thumb and the readout always follow the gallery's actual position.
  const progress = scroller.scrollLeft / maxScroll();
  const travel = rail.clientWidth - thumb.clientWidth;
  gsap.set(thumb, { x: progress * travel });
  const index = gsap.utils.clamp(0, ROMAN.length - 1, Math.round(progress * (ROMAN.length - 1)));
  readout.textContent = `Plate ${ROMAN[index]}`;
});
