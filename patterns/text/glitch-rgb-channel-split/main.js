/**
 * RGB channel split. The wordmark is mirrored by two absolutely stacked ghosts, one cyan
 * and one magenta, sitting behind the base text. A repeating schedule shears the two
 * channels apart in hard stepped jumps, holds the split for a few frames and snaps it
 * back; a live readout reports each channel's offset and a running frame counter.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 2.8; // seconds for one pass of the burst schedule
const BURSTS = [
  // at: start time in the loop; cx/mx: cyan/magenta x offsets in px; cy/my: small y offsets;
  // dur: seconds to reach the offset; hold: seconds the split stays before snapping back
  { at: 0.3, cx: -7, mx: 6, cy: 1, my: -1, dur: 0.11, hold: 0.1 },
  { at: 0.95, cx: 3, mx: -3, dur: 0.07, hold: 0.05 },
  { at: 1.55, cx: -11, mx: 9, cy: 2, my: 2, dur: 0.12, hold: 0.14, shake: true },
  { at: 2.2, cx: 4, mx: -5, dur: 0.08, hold: 0.06 },
];
const STEPS = 'steps(3)'; // stepped easing: the shear lands as discrete pixels, like dropped signal
// ---------------------------------------------------------------------------------------------

const wordmark = document.querySelector('[data-split]');
const chA = document.querySelector('[data-ch-a]');
const chB = document.querySelector('[data-ch-b]');
const frameEl = document.querySelector('[data-frame]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Two ghost copies of the headline, behind the base text, one per colour channel.
const label = wordmark.innerHTML;
wordmark.setAttribute('aria-label', wordmark.textContent.trim());
const ghosts = {};
for (const [key, cls] of [['c', 'ghost c'], ['m', 'ghost m']]) {
  const span = document.createElement('span');
  span.className = cls;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = label;
  wordmark.prepend(span);
  ghosts[key] = span;
}

if (reduced) {
  // No bursts: hold a gentle, permanent registration error instead.
  gsap.set(ghosts.c, { x: -3 });
  gsap.set(ghosts.m, { x: 3 });
} else {
  const tl = gsap.timeline({ repeat: -1, defaults: { ease: STEPS } });
  BURSTS.forEach((b) => {
    tl.set([ghosts.c, ghosts.m], { x: 0, y: 0 }, b.at)
      .to(ghosts.c, { x: b.cx, y: b.cy || 0, duration: b.dur }, b.at)
      .to(ghosts.m, { x: b.mx, y: b.my || 0, duration: b.dur }, b.at)
      .to(ghosts.c, { x: 0, y: 0, duration: b.dur }, b.at + b.dur + b.hold)
      .to(ghosts.m, { x: 0, y: 0, duration: b.dur }, b.at + b.dur + b.hold);
    if (b.shake) {
      // The strongest burst also knocks the whole wordmark before it recovers.
      tl.to(wordmark, { x: 2, skewX: -6, duration: 0.07 }, b.at).to(
        wordmark,
        { x: 0, skewX: 0, duration: 0.06 },
        b.at + 0.16,
      );
    }
  });
}

// Live telemetry: each channel's current offset and a frame counter tick on every tick,
// so the readouts move even between bursts.
let frame = 41873;
const fmt = (v) => (v < 0 ? '\u2212' : '+') + Math.abs(v).toFixed(1).padStart(4, '0') + 'PX';
gsap.ticker.add(() => {
  frame += 1;
  frameEl.textContent = 'FRAME ' + String(frame % 1000000).padStart(6, '0');
  chA.textContent = 'CH-A ' + fmt(gsap.getProperty(ghosts.c, 'x'));
  chB.textContent = 'CH-B ' + fmt(gsap.getProperty(ghosts.m, 'x'));
});
