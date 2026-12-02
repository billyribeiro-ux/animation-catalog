/**
 * Command palette: the app behind blurs and dims while the palette panel arrives out of focus,
 * scaling up and sharpening, and its commands stagger in from the left a beat later.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL = 0.4; // seconds for the panel to arrive
const FROM_BLUR = 14; // px of blur the panel starts with
const FROM_SCALE = 0.96; // scale the panel starts at
const FROM_Y = 14; // px below its resting place the panel starts
const EASE = 'power3.out'; // arrival curve of the panel and the commands
const SCRIM = 0.35; // seconds for the app behind to dim and blur
const ROW_START = 0.1; // seconds before the first command begins
const ROW_DURATION = 0.35; // seconds for one command to arrive
const ROW_STAGGER = 0.035; // seconds between successive commands
const ROW_SLIDE = 10; // px to the left of its resting place each command starts
const CLOSE = 0.16; // seconds for the palette to leave
// ---------------------------------------------------------------------------------------------

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.globalTimeline.timeScale(100);

const trigger = document.querySelector('[data-trigger]');
const scrim = document.querySelector('[data-scrim]');
const panel = document.querySelector('[data-palette]');
const rows = gsap.utils.toArray('.palette__section, .cmd');

const open = gsap
  .timeline({
    paused: true,
    // Leave no filter behind once the panel is sharp, so its text renders normally.
    onComplete: () => gsap.set(panel, { clearProps: 'filter' }),
  })
  .set(panel, { visibility: 'visible' }, 0)
  .fromTo(scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: SCRIM, ease: 'power2.out' }, 0)
  .fromTo(
    panel,
    { autoAlpha: 0, y: FROM_Y, scale: FROM_SCALE, filter: `blur(${FROM_BLUR}px)` },
    { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: PANEL, ease: EASE },
    0.04,
  )
  .fromTo(
    rows,
    { autoAlpha: 0, x: -ROW_SLIDE },
    { autoAlpha: 1, x: 0, duration: ROW_DURATION, stagger: ROW_STAGGER, ease: EASE },
    ROW_START,
  );

const close = gsap
  .timeline({ paused: true })
  .to(panel, { autoAlpha: 0, duration: CLOSE, ease: 'power2.in' }, 0)
  .to(scrim, { autoAlpha: 0, duration: CLOSE, ease: 'power2.in' }, 0)
  .to(rows, { autoAlpha: 0, duration: CLOSE, ease: 'power1.in' }, 0);

let isOpen = false;
function setOpen(next) {
  isOpen = next;
  trigger.setAttribute('aria-expanded', String(next));
  if (next) {
    close.pause();
    open.restart();
  } else {
    open.pause();
    close.restart();
  }
}

trigger.addEventListener('click', () => setOpen(!isOpen));
scrim.addEventListener('click', () => setOpen(false));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setOpen(false);
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    setOpen(!isOpen);
  }
});
