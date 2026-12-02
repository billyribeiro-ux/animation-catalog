/**
 * Horizontal timeline. The section stays sticky while the page scrolls and a run of events
 * slides across a fixed focal point. Whichever event rests there lights up: its year turns to
 * accent, its node glows and it comes up to full size while the neighbours recede. The rail
 * fills behind the run, and a large year readout rolls through the years between stops.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RUN = 2400; // px of scroll spent travelling the timeline
const SCRUB = 0.8; // seconds the run lags behind the scroll
const FOCAL = 0.38; // fraction of the viewport width where the current event rests
const FOCUS = 0.6; // how far, in events, the highlight reaches either side of the focal point
const DIM = 0.38; // opacity of events that are not current
const SHRINK = 0.9; // scale of events that are not current
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const run = document.querySelector('[data-run]');
const fill = document.querySelector('[data-fill]');
const bar = document.querySelector('[data-progress]');
const yearOut = document.querySelector('[data-year]');
const indexOut = document.querySelector('[data-index]');
const events = gsap.utils.toArray('.event');
const years = events.map((event) => Number(event.dataset.year));
const last = events.length - 1;
const pitch = events[1].offsetLeft - events[0].offsetLeft; // one event plus its gap

// The page scrolls for RUN pixels on top of one viewport. The first event rests at the focal
// point, with the photo tile in the slot before it hanging off the left edge.
track.style.height = `calc(100vh + ${RUN}px)`;
run.style.left = `calc(${FOCAL * 100}vw - ${events[0].offsetWidth / 2 + pitch}px)`;
fill.style.width = `${last * pitch}px`;

// The event under the focal point is lit; the light falls off with distance.
function highlight(pos) {
  events.forEach((event, index) => {
    const on = gsap.utils.clamp(0, 1, 1 - Math.abs(index - pos) / FOCUS);
    event.style.setProperty('--on', on.toFixed(3));
    gsap.set(event, { opacity: DIM + (1 - DIM) * on, scale: SHRINK + (1 - SHRINK) * on });
  });
}

// The readout rolls through the years between one event and the next.
function readout(progress) {
  const pos = progress * last;
  const index = Math.min(last - 1, Math.floor(pos));
  const frac = pos - index;
  yearOut.textContent = String(Math.round(years[index] + (years[index + 1] - years[index]) * frac));
  indexOut.textContent = String(index + (frac >= 0.5 ? 2 : 1)).padStart(2, '0');
}

const walk = gsap.timeline({
  defaults: { ease: 'none' },
  onUpdate() {
    const progress = walk.progress();
    highlight(progress * last);
    readout(progress);
    gsap.set(fill, { scaleX: progress });
    gsap.set(bar, { scaleX: progress });
  },
  scrollTrigger: { trigger: track, start: 'top top', end: 'bottom bottom', scrub: SCRUB, invalidateOnRefresh: true },
});
walk.fromTo(run, { x: 0 }, { x: () => -last * pitch, duration: 1 }, 0);
highlight(0);
readout(0);
