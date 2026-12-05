/**
 * Skeleton resolve enter.
 *
 * Each section arrives as a charcoal skeleton whose violet sheen sweeps continuously
 * (a CSS loop, so the shimmer is always alive), then resolves on a scrubbed timeline as
 * its trigger range is crossed: the bones lift away blurred, a luminous scan line sweeps
 * down the frame, and the real card — gradient artwork, headline, stats — fades up into
 * the exact space the skeleton held. One card is always mid-morph near the middle of the
 * page, so a still of the journey shows skeleton, morph and resolved content at once.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.25; // seconds the section lags behind the scroll
const SHEEN_SHARE = 0.16; // share of the trigger range spent on the pure skeleton
const RESOLVE_IN = 0.22; // share of the range the skeleton takes to leave
const RESOLVE_OUT = 0.26; // share of the range the card takes to arrive
const RESOLVE_DONE = SHEEN_SHARE + Math.max(RESOLVE_IN, RESOLVE_OUT); // timeline progress at which a card counts as resolved
// ---------------------------------------------------------------------------------------------

const statusEl = document.querySelector('[data-status]');
const timelines = [];

gsap.utils.toArray('[data-block]').forEach((block) => {
  const skeleton = block.querySelector('[data-skel]');
  const content = block.querySelector('[data-content]');
  const scan = block.querySelector('[data-scan]');

  gsap.set(content, { autoAlpha: 0 });

  const timeline = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: {
      trigger: block,
      start: 'top 86%',
      end: 'bottom 42%',
      scrub: SCRUB,
    },
  });

  timeline.to(
    skeleton,
    { autoAlpha: 0, y: -16, filter: 'blur(8px)', duration: RESOLVE_IN, ease: 'power2.in' },
    SHEEN_SHARE
  );
  timeline.fromTo(
    scan,
    { top: '-6%' },
    { top: '106%', duration: RESOLVE_IN + RESOLVE_OUT, ease: 'none' },
    SHEEN_SHARE
  );
  timeline.fromTo(
    content,
    { autoAlpha: 0, y: 26, scale: 0.985, filter: 'blur(14px)' },
    { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: RESOLVE_OUT, ease: 'power3.out' },
    SHEEN_SHARE
  );
  timelines.push(timeline);
});

// The counter rides the gsap ticker rather than trigger callbacks: scrubbed timelines
// converge asynchronously, and this keeps the tally exact with a DOM write only on change.
let lastTally = '';
function updateStatus() {
  const resolved = timelines.filter((tl) => tl.progress() >= RESOLVE_DONE).length;
  const tally = `RESOLVED <b>${resolved}</b> / ${timelines.length}`;
  if (statusEl && tally !== lastTally) {
    statusEl.innerHTML = tally;
    lastTally = tally;
  }
}
gsap.ticker.add(updateStatus);
ScrollTrigger.addEventListener('refresh', updateStatus);
updateStatus();
