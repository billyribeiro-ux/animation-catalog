/**
 * Logo revealed through an angled SVG louver mask. A faint architectural wireframe sits behind
 * the lockup at all times while five tilted SVG mask bands widen across the artboard, revealing
 * the solid bone and brass mark slice by slice. A guide line and percentage bar track the sweep.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAND_WIDTH = 186; // width of each tilted louver band once fully open (viewBox units)
const OPEN_DURATION = 1.65; // seconds each band takes to open
const OPEN_STAGGER = 0.14; // seconds between successive louver bands
const HOLD = 0.75; // seconds the revealed mark rests before resetting
const CLOSE_DURATION = 1.2; // seconds to wipe closed before the next pass
// ---------------------------------------------------------------------------------------------

const bands = gsap.utils.toArray('[data-band]');
const guide = document.querySelector('[data-guide]');
const pct = document.querySelector('[data-pct]');
const bar = document.querySelector('[data-bar]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = { progress: 0 };
function syncReadout() {
  const p = Math.max(0, Math.min(1, state.progress));
  pct.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  gsap.set(bar, { scaleX: p });
}

if (reduced) {
  gsap.set(bands, { attr: { width: BAND_WIDTH } });
  gsap.set(guide, { opacity: 0 });
  state.progress = 1;
  syncReadout();
} else {
  const openSpan = OPEN_DURATION + OPEN_STAGGER * (bands.length - 1);
  const closeAt = openSpan + HOLD;
  const closeSpan = CLOSE_DURATION + OPEN_STAGGER * (bands.length - 1);

  gsap.set(bands, { attr: { width: 0 } });
  gsap.set(guide, { x: -20, opacity: 0.85 });

  const tl = gsap.timeline({ repeat: -1 });

  // Open the five diagonal mask bands left-to-right.
  tl.to(bands, { attr: { width: BAND_WIDTH }, duration: OPEN_DURATION, stagger: OPEN_STAGGER, ease: 'power3.inOut' }, 0)
    .to(guide, { x: 740, duration: openSpan, ease: 'power2.inOut' }, 0)
    .to(guide, { opacity: 0, duration: 0.25, ease: 'power1.out' }, openSpan - 0.2)
    .to(state, { progress: 1, duration: openSpan, ease: 'power2.inOut', onUpdate: syncReadout }, 0);

  // Close the louvers cleanly from the right edge so the next pass begins fresh.
  tl.to(bands, { attr: { width: 0 }, duration: CLOSE_DURATION, stagger: { each: OPEN_STAGGER, from: 'end' }, ease: 'power2.inOut' }, closeAt)
    .to(state, { progress: 0, duration: closeSpan, ease: 'power2.inOut', onUpdate: syncReadout }, closeAt)
    .set(guide, { x: -20, opacity: 0.85 }, closeAt + closeSpan);

  // Start slightly into the sweep so the opening frame already shows the louver edge cutting across the mark.
  tl.progress(0.08);
}
