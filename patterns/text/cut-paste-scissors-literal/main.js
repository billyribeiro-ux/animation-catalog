/**
 * Cut and paste, made physical. A newsprint spread holds a highlighted phrase in column
 * one. The scroll snips it (scissors close), lifts it free as a torn paper clipping, sweeps
 * a paste brush across a spot in column two, then slaps the clipping into place slightly
 * askew with a glue shine and paste squeeze-out at the edges. Everything is measured from
 * the live layout, so the clipping always lands exactly where the copy says it should.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the collage lags behind the scroll
const SNIP_AT = 0.1; // scroll progress where the scissors close
const CUT_AT = 0.17; // when the phrase leaves column one
const HOVER_SHARE = 0.45; // how far toward column two the clipping hovers
const HOVER_RISE = -54; // px above its slot while airborne
const TRAVEL_T = [0.54, 0.78]; // travel window into column two
const SLAP_AT = 0.79; // impact squish + glue shine
const FINAL_ROT = -2.5; // the askew angle, degrees
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('.sheet');
const snippet = document.querySelector('[data-slot]');
const target = document.querySelector('[data-target]');
const scrap = document.querySelector('[data-scrap]');
const scrapText = document.querySelector('[data-scrap-text]');
const liftshade = document.querySelector('[data-liftshade]');
const shineband = document.querySelector('[data-shineband]');
const scissors = document.querySelector('[data-scissors]');
const brush = document.querySelector('[data-brush]');
const smears = gsap.utils.toArray('[data-smear]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

let dims = null;

function measure() {
  const sheetRect = sheet.getBoundingClientRect();
  const s = snippet.getBoundingClientRect();
  const t = target.getBoundingClientRect();
  const slot = { x: s.left - sheetRect.left, y: s.top - sheetRect.top };
  const dest = { x: t.left - sheetRect.left, y: t.top - sheetRect.top };
  const w = s.width;
  const h = s.height;
  dims = {
    slot,
    dest,
    w,
    h,
    dx: dest.x - slot.x + 8,
    dy: dest.y - slot.y + 2,
  };

  scrapText.textContent = snippet.textContent;
  gsap.set(scrap, { left: slot.x, top: slot.y, width: w, height: h, x: 0, y: 0, rotation: 0, scale: 1, autoAlpha: 0 });
  gsap.set(liftshade, { autoAlpha: 0 });
  gsap.set(scissors, { left: 16, top: slot.y + h / 2 - 13, rotation: 0 });
  gsap.set(brush, { left: dest.x - 46, top: dest.y + 46, x: 300, y: 0, rotation: -16, autoAlpha: 0 });
  const corners = [
    [-16, -10],
    [w - 64, -12],
    [-18, h - 14],
    [w - 78, h - 10],
  ];
  const rot = [-6, 4, -3, 7];
  smears.forEach((el, i) => {
    gsap.set(el, {
      left: slot.x + dims.dx + corners[i][0],
      top: slot.y + dims.dy + corners[i][1],
      width: [92, 62, 108, 70][i],
      height: [22, 17, 20, 16][i],
      rotation: rot[i],
      scale: 0.55,
      autoAlpha: 0,
    });
  });
}

function build() {
  const { dx, dy } = dims;
  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const p = gsap.utils.clamp(0, 1, self.progress);
        readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: p });
      },
    },
  });

  // Snip: the scissors close on the cut line.
  tl.to(scissors, { rotation: 24, duration: 0.045, ease: 'power2.in' }, SNIP_AT);
  tl.to(scissors, { rotation: 0, duration: 0.05, ease: 'power2.out' }, SNIP_AT + 0.055);

  // The phrase leaves column one and a paper clipping takes its place.
  tl.to(snippet, { color: 'transparent', backgroundColor: 'rgba(226, 192, 100, 0)', duration: 0.07 }, CUT_AT);
  tl.to(snippet, { outlineColor: 'rgba(178, 52, 24, 0.25)', duration: 0.07 }, CUT_AT);
  tl.fromTo(scrap, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06, ease: 'none' }, CUT_AT + 0.01);

  // Lift toward the gutter.
  tl.fromTo(liftshade, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.08, ease: 'none' }, 0.2);
  tl.to(scrap, { x: dx * HOVER_SHARE, y: HOVER_RISE, rotation: -6, scale: 1.05, duration: 0.22 }, 0.2);

  // The brush sweeps paste across the landing spot; squeeze-out wells up behind it.
  tl.fromTo(brush, { autoAlpha: 0, x: 300 }, { autoAlpha: 1, duration: 0.04, ease: 'none' }, 0.3);
  tl.to(brush, { x: -4, duration: 0.14, ease: 'power1.inOut' }, 0.32);
  tl.fromTo(
    smears,
    { autoAlpha: 0, scale: 0.55 },
    { autoAlpha: 1, scale: 1, duration: 0.05, stagger: 0.03, ease: 'power2.out' },
    0.36,
  );

  // Travel into column two and slap down, slightly askew.
  tl.to(scrap, { x: dx, y: dy, rotation: FINAL_ROT, scale: 1, duration: TRAVEL_T[1] - TRAVEL_T[0] }, TRAVEL_T[0]);
  tl.to(scrap, { scale: 0.965, duration: 0.035, ease: 'power2.in' }, SLAP_AT);
  tl.to(scrap, { scale: 1, duration: 0.05, ease: 'power2.out' }, SLAP_AT + 0.035);
  tl.fromTo(shineband, { xPercent: -190 }, { xPercent: 560, duration: 0.09, ease: 'power1.in' }, SLAP_AT + 0.01);

  // The glue dries; hold to the end of the scroll so the last frame is the finished page.
  tl.to(liftshade, { autoAlpha: 0.45, duration: 0.14, ease: 'none' }, 0.86);
}

let tl = null;
let resizeTimer = 0;
const rebuild = () => {
  if (tl) {
    tl.scrollTrigger.kill();
    tl.kill();
  }
  measure();
  build();
};

document.fonts.ready.then(() => {
  rebuild();
  ScrollTrigger.refresh();
});

window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    rebuild();
    ScrollTrigger.refresh();
  }, 160);
});
