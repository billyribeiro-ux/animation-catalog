/**
 * Ken Burns slideshow. Four plates are stacked full-bleed; one repeating timeline gives each
 * slide a slow pan-and-zoom drift, crossfades into the next, and wraps seamlessly (the first
 * plate drifts back to its opening state during the wrap dissolve). A caption block and a
 * per-slide progress bar ride along on the same clock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 5.2; // seconds one slide owns the frame
const XFADE = 1.1; // seconds of crossfade into the next slide
const START = 'power1.inOut'; // ease of the crossfade
const SLIDES = [
  {
    name: 'Dune light',
    title: 'Every frame breathes',
    credit: 'Each plate drifts under its own pan and zoom, then dissolves into the next.',
    from: { scale: 1.06, xPercent: 0, yPercent: 0 },
    to: { scale: 1.18, xPercent: -2.4, yPercent: 1.4 },
  },
  {
    name: 'Circle field',
    title: 'Slow zoom, patient cut',
    credit: 'Zooming out reads as withdrawal: the image lets go of you gradually.',
    from: { scale: 1.18, xPercent: 2.2, yPercent: -1.2 },
    to: { scale: 1.07, xPercent: 0, yPercent: 0 },
  },
  {
    name: 'Arc study',
    title: 'The pan carries the eye',
    credit: 'A lateral drift mimics a glance across the frame, so cuts feel earned.',
    from: { scale: 1.08, xPercent: -2.8, yPercent: 0.8 },
    to: { scale: 1.16, xPercent: 0.6, yPercent: -1.2 },
  },
  {
    name: 'Interference',
    title: 'Hold, then dissolve',
    credit: 'Drifts run the full hold, so the frame is never still between dissolves.',
    from: { scale: 1.15, xPercent: 1.6, yPercent: 2.2 },
    to: { scale: 1.08, xPercent: -1.2, yPercent: -0.6 },
  },
];
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')].map((el, index) => ({ el, img: el.querySelector('img'), data: SLIDES[index] }));
const indexReadout = document.querySelector('[data-index]');
const nameReadout = document.querySelector('[data-name]');
const titleEl = document.querySelector('[data-title]');
const creditEl = document.querySelector('[data-credit]');
const fill = document.querySelector('[data-fill]');

const STEP = HOLD - XFADE;
const TOTAL = (slides.length - 1) * STEP + HOLD;
// Caption switch points sit halfway through each dissolve, plus the wrap dissolve.
const SWITCHES = slides.slice(1).map((_, index) => index * STEP + STEP + XFADE / 2);
SWITCHES.push(TOTAL - XFADE / 2);

// Initial states, set outside the timeline so the first frame is already correct.
slides.forEach((slide, index) => {
  gsap.set(slide.el, { autoAlpha: index === 0 ? 1 : 0 });
  gsap.set(slide.img, slide.data.from);
});

const timeline = gsap.timeline({ repeat: -1 });

slides.forEach((slide, index) => {
  const begins = index * STEP;
  timeline.fromTo(
    slide.img,
    { ...slide.data.from },
    { ...slide.data.to, duration: HOLD, ease: 'none', immediateRender: false },
    begins,
  );
  timeline.to(slide.el, { autoAlpha: 0, duration: XFADE, ease: START }, begins + HOLD - XFADE);
  const enters = index === 0 ? TOTAL - XFADE : begins; // the first slide returns during the wrap dissolve
  timeline.fromTo(slide.el, { autoAlpha: 0 }, { autoAlpha: 1, duration: XFADE, ease: START, immediateRender: false }, enters);
  timeline.fromTo(
    fill,
    { scaleX: 0 },
    { scaleX: 1, duration: HOLD, ease: 'none', immediateRender: false },
    begins,
  );
});

// While the first slide dissolves back in, its drift runs to exactly its opening state, so the
// loop point is invisible.
timeline.fromTo(
  slides[0].img,
  { scale: 1.24, xPercent: -3.4, yPercent: 1.9 },
  { ...slides[0].data.from, duration: XFADE + 1, ease: 'none', immediateRender: false },
  TOTAL - XFADE - 1,
);

// Captions swap on the same clock.
let current = -1;
function syncCaptions() {
  const time = timeline.time() % TOTAL;
  const index = SWITCHES.reduce((count, at) => (time >= at ? count + 1 : count), 0) % slides.length;
  if (index === current) return;
  current = index;
  const slide = slides[index];
  indexReadout.textContent = String(index + 1).padStart(2, '0');
  nameReadout.textContent = slide.data.name;
  gsap.to('[data-caption]', {
    autoAlpha: 0,
    y: 10,
    duration: 0.22,
    ease: 'power1.in',
    overwrite: true,
    onComplete() {
      titleEl.textContent = slide.data.title;
      creditEl.textContent = slide.data.credit;
      gsap.to('[data-caption]', { autoAlpha: 1, y: 0, duration: 0.34, ease: 'power1.out' });
    },
  });
}
timeline.eventCallback('onUpdate', syncCaptions);
syncCaptions();
