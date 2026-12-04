/**
 * Lines press drum roll. Each headline line is hinged at the top of its own
 * clipped mask and starts folded away like a sheet on a printing drum. A
 * scroll-scrubbed timeline rolls the lines down one after another while a
 * roller bar sweeps the block, a shade lifts off each line as it flattens, and
 * the last few degrees snap the sheet flat with a short overshoot.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the press lags behind the scroll
const ROLL_LEN = 0.46; // one line's roll length on the 0–1 timeline
const ROLL_STAGGER = 0.26; // seconds between successive lines starting
const ROLL_FROM = -88; // starting fold, degrees around the top hinge
const SNAP_TO = 4; // overshoot the flat state, then snap the rest
const TRAVEL_END = 0.92; // timeline time the roller finishes its sweep
// ---------------------------------------------------------------------------------------------

const press = document.querySelector('.press');
const roller = document.querySelector('[data-roller]');
const stamp = document.querySelector('[data-stamp]');
const readout = document.querySelector('[data-readout]');
const lines = [...document.querySelectorAll('.line')];
const shades = [...document.querySelectorAll('.shade')];

let tl = null;

function build() {
  if (tl) {
    tl.scrollTrigger.kill();
    tl.kill();
  }
  // Starting states live outside the scrubbed timeline so frame zero is exact.
  gsap.set(lines, { rotationX: ROLL_FROM });
  gsap.set(shades, { opacity: 0.45 });
  gsap.set(stamp, { opacity: 0, scale: 1.25, rotation: -4 });
  gsap.set(roller, { y: -70, opacity: 1 });
  const travel = press.offsetHeight + 80;

  tl = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: {
      trigger: '.hero',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = `INK ${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      },
    },
  });

  lines.forEach((line, i) => {
    const s = i * ROLL_STAGGER;
    // The drum unrolls the sheet; the last few degrees snap it flat.
    tl.to(line, { rotationX: SNAP_TO, duration: ROLL_LEN * 0.9, ease: 'power2.inOut' }, s);
    tl.to(line, { rotationX: 0, duration: ROLL_LEN * 0.1, ease: 'power4.out' }, s + ROLL_LEN * 0.9);
    tl.to(shades[i], { opacity: 0, duration: ROLL_LEN, ease: 'power2.out' }, s);
  });

  // The roller sweeps the whole block while the lines roll in under it.
  tl.to(roller, { y: travel, duration: TRAVEL_END, ease: 'none' }, 0);
  tl.to(roller, { opacity: 0, duration: 0.06 }, TRAVEL_END);

  // The proofing stamp lands once every sheet is flat.
  tl.to(stamp, { opacity: 1, scale: 1, rotation: -7, duration: 0.05, ease: 'power3.out' }, 0.94);
}

document.fonts.ready.then(build);

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(build, 220);
});
