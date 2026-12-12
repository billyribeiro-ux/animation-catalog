/**
 * Compound weld. Four nouns sit apart on a scrubbed line; each seam closes with a molten
 * flash, the linking s slots in, GESELLSCHAFT reveals letter by letter through a clipped
 * window (half of it by the mid stop, the rest up to 1.0), and the whole row is rescaled
 * every tick so the growing word always fits the measure — the "camera pull back" of the
 * brief. The timeline's last tween ends at exactly 1.0, so timeline time and scroll
 * fraction are the same scale everywhere.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the weld lags behind the scroll
const SEAM_T = [
  [0.04, 0.14],
  [0.15, 0.25],
  [0.26, 0.35],
]; // scroll windows in which the seams close; all fused before the mid stop
const S_T = [0.35, 0.39]; // window in which the linking s slots in
const GES_T = [0.4, 1.0]; // window over which GESELLSCHAFT reveals, letter by letter
const GES_MID = 0.5; // scroll point at which half the tail's letters are on the line
const BASE_COUNT = 21; // letters before the tail joins
const GES_LETTERS = 12;
const POP_DUR = 0.05; // rise time of each second-half letter, in timeline seconds (= scroll fraction)
const POP_DUR_FIRST = 0.025; // snappier first-half rises: all six settle by 0.477, clear of the 0.49-0.51 capture band
const HALF_T = [0.402, 0.452]; // scroll points where the six first-half letters start to rise, one by one
const HOLD_END = 0.46; // the reveal's front parks on the gap after the sixth letter ...
const HOLD_RESUME = 0.54; // ... across the mid stop, then sweeps the rest of the tail out to 1.0
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const seams = gsap.utils.toArray('.seam');
const flashes = gsap.utils.toArray('.flash');
const rules = gsap.utils.toArray('.seam .rule');
const link = document.querySelector('.link');
const linkLetter = document.querySelector('.link .gl');
const ges = document.querySelector('.ges');
const gesLetters = gsap.utils.toArray('.ges .gl');
const countEl = document.querySelector('[data-count]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const stage = document.querySelector('.stage');

// Scroll positions at which each tail letter starts to rise, synced to the two-speed clip:
// six letters by the mid stop, the remaining six one by one up to the 1.0 end.
const HALF = GES_LETTERS / 2;
const GES_POP = gesLetters.map((_, i) => {
  const first = i < HALF;
  const k = first ? i : i - HALF;
  return first
    ? HALF_T[0] + (k / (HALF - 1)) * (HALF_T[1] - HALF_T[0]) // six settled before 0.48
    : GES_MID + ((k + 0.5) / HALF) * (GES_T[1] - GES_MID - POP_DUR); // six more, one by one, to 1.0
});

// Fit the current row width into the measure; read every tick, since the row's own width
// is what the seams and GESELLSCHAFT are animating.
const fit = () => {
  const avail = Math.min(window.innerWidth * 0.92, 1180);
  const s = Math.min(1, avail / Math.max(1, row.offsetWidth));
  gsap.set(row, { scale: s });
};

const build = () => {
  // Measure the natural widths of the tail, then park both at zero.
  gsap.set(ges, { width: 'auto' });
  const GW = ges.offsetWidth;
  // Left edge of the seventh letter cell: the glyph gap on which the reveal's front rests
  // across the mid stop, so the stop always shows whole letters on both sides of the cut.
  const GES_HOLD = gesLetters[HALF].offsetLeft - gesLetters[0].offsetLeft;
  gsap.set(link, { width: 'auto' });
  const SW = link.offsetWidth;
  gsap.set(ges, { width: 0 });
  gsap.set(link, { width: 0 });
  gsap.set(gesLetters, { yPercent: 110 });
  gsap.set(linkLetter, { yPercent: 110 });
  fit();

  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    // The row's width is animated by this scrubbed timeline, so the fit must read it on the
    // timeline's own update — the ScrollTrigger's fires before the scrub has caught up.
    onUpdate: fit,
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const p = gsap.utils.clamp(0, 1, self.progress);
        let letters = 0;
        while (letters < GES_LETTERS && p >= GES_POP[letters]) {
          letters += 1;
        }
        const total = Math.min(
          BASE_COUNT + 1 + GES_LETTERS,
          BASE_COUNT + (p >= S_T[1] + 0.01 ? 1 : 0) + letters,
        );
        countEl.textContent = String(total).padStart(3, '0');
        readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: p });
      },
    },
  });

  SEAM_T.forEach(([a, b], i) => {
    const d = b - a;
    tl.to(seams[i], { width: 0, duration: d }, a);
    tl.to(rules[i], { scaleY: 0.15, autoAlpha: 0, duration: d * 0.8, ease: 'power2.in' }, a);
    tl.fromTo(
      flashes[i],
      { autoAlpha: 0, scale: 0.35 },
      { autoAlpha: 0.75, scale: 1.1, duration: d * 0.55, ease: 'power2.out' },
      a + d * 0.25,
    );
    tl.to(flashes[i], { autoAlpha: 0, scale: 1.6, duration: d * 0.35, ease: 'power2.in' }, a + d * 0.72);
  });

  tl.fromTo(link, { width: 0 }, { width: SW, duration: S_T[1] - S_T[0], ease: 'power2.out' }, S_T[0]);
  tl.to(linkLetter, { yPercent: 0, duration: 0.05, ease: 'power3.out' }, S_T[0] + 0.01);

  // Two-speed clip with a mid-stop park: the front sweeps to the gap after the sixth
  // letter, rests there across the 0.49-0.51 capture band (no tween is scheduled between
  // HOLD_END and HOLD_RESUME, so the width simply holds), then trickles the rest of the
  // tail in one by one until the timeline ends at exactly 1.0.
  tl.fromTo(ges, { width: 0 }, { width: GES_HOLD, duration: HOLD_END - GES_T[0], ease: 'none' }, GES_T[0]);
  tl.fromTo(
    ges,
    { width: GES_HOLD },
    { width: GW, duration: GES_T[1] - HOLD_RESUME, ease: 'none', immediateRender: false },
    HOLD_RESUME,
  );
  gesLetters.forEach((gl, i) => {
    tl.to(gl, { yPercent: 0, duration: i < HALF ? POP_DUR_FIRST : POP_DUR, ease: 'power3.out' }, GES_POP[i]);
  });
};

document.fonts.ready.then(() => {
  build();
  ScrollTrigger.refresh();
});

new ResizeObserver(() => fit()).observe(stage);
