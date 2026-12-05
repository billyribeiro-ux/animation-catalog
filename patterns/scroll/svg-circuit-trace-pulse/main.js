/**
 * Circuit trace pulse. A pinned PCB schematic scrubs with scroll: copper traces draw
 * themselves down their routes (DrawSVG keyed to a single timeline), vias and component
 * silhouettes pop in as the copper reaches them, pad barrels fill at route completion,
 * pulse dots ride each trace's draw front, and mint probe dots travel the finished runs.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the board lags behind the scroll
const FIRST_DRAWN = 0.12; // share of trace 1 already routed at scroll 0
// trace windows on the 0–1 timeline: [start, end]
const WINDOWS = {
  t1: [0, 0.16],
  t2: [0.1, 0.28],
  t5: [0.22, 0.36],
  t3: [0.34, 0.55],
  t4: [0.48, 0.68],
  t6: [0.52, 0.72],
};
const PAD_FILLS = { t1: 0.16, t2: 0.28, t5: 0.36, t3: 0.55, t6: 0.72 };
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

const board = document.querySelector('[data-board]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const path = (id) => board.querySelector(`#${id}`);
const lengths = {};
for (const id of Object.keys(WINDOWS)) lengths[id] = path(id).getTotalLength();

const riders = [...board.querySelectorAll('[data-dot]')].map((dot) => {
  const id = dot.dataset.ride;
  return { dot, halo: dot.previousElementSibling, path: path(id), id };
});
const probes = [...board.querySelectorAll('[data-probe]')].map((el) => ({
  el,
  path: path(el.dataset.probe),
  id: el.dataset.probe,
}));

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function placeDots(p) {
  for (const r of riders) {
    const [t0, t1] = WINDOWS[r.id];
    const head = r.id === 't1' ? FIRST_DRAWN : 0;
    const frac = head + (1 - head) * clamp01((p - t0) / (t1 - t0));
    const pt = r.path.getPointAtLength(Math.min(frac, 1) * lengths[r.id]);
    const fade = frac >= 1 ? Math.max(0, 1 - (p - t1) / 0.05) : 1;
    r.dot.setAttribute('cx', pt.x);
    r.dot.setAttribute('cy', pt.y);
    r.halo.setAttribute('cx', pt.x);
    r.halo.setAttribute('cy', pt.y);
    r.dot.setAttribute('opacity', fade.toFixed(3));
    r.halo.setAttribute('opacity', (fade * 0.9).toFixed(3));
  }
  for (const pr of probes) {
    const [t0, t1] = WINDOWS[pr.id];
    const f = clamp01((p - t0) / (t1 - t0));
    const pt = pr.path.getPointAtLength(f * lengths[pr.id]);
    pr.el.setAttribute('cx', pt.x);
    pr.el.setAttribute('cy', pt.y);
    pr.el.setAttribute('opacity', (Math.sin(Math.PI * f) * 0.9).toFixed(3));
  }
}

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      placeDots(self.progress);
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      fill.style.transform = `scaleX(${self.progress.toFixed(4)})`;
    },
  },
});

// components start unmounted; a plain set keeps them off the board at scroll 0
['#comp-r1', '#comp-u1', '#comp-c1', '#comp-r2', '#comp-d1'].forEach((sel) => {
  gsap.set(sel, { scale: 0 });
});

// copper draws route by route
timeline
  .fromTo('#t1', { drawSVG: `${FIRST_DRAWN * 100}%` }, { drawSVG: '100%', duration: 0.16 }, 0)
  .fromTo('#t2', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.18 }, 0.1)
  .fromTo('#t5', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.14 }, 0.22)
  .fromTo('#t3', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.21 }, 0.34)
  .fromTo('#t4', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.2 }, 0.48)
  .fromTo('#t6', { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.2 }, 0.52);

// pad barrels fill as each route completes
const pads = [...board.querySelectorAll('[data-pf]')];
const padOrder = ['t1', 't2', 't5', 't3', 't6'];
pads.forEach((pad, i) => {
  timeline.fromTo(
    pad,
    { opacity: 0 },
    { opacity: 1, duration: 0.02, immediateRender: false },
    PAD_FILLS[padOrder[i]]
  );
});

// vias pop along the routes as the copper wave passes
timeline.fromTo(
  '.via',
  { opacity: 0 },
  { opacity: 1, duration: 0.02, stagger: 0.03, immediateRender: false },
  0.06
);

// components seat onto the board as the copper reaches them
timeline
  .to('#comp-r1', { scale: 1, duration: 0.045, ease: 'back.out(1.7)' }, 0.1)
  .to('#comp-u1', { scale: 1, duration: 0.05, ease: 'back.out(1.7)' }, 0.3)
  .to('#comp-c1', { scale: 1, duration: 0.045, ease: 'back.out(1.7)' }, 0.46)
  .to('#comp-r2', { scale: 1, duration: 0.045, ease: 'back.out(1.7)' }, 0.58)
  .to('#comp-d1', { scale: 1, duration: 0.045, ease: 'back.out(1.7)' }, 0.66)
  .fromTo('[data-dhalo]', { opacity: 0 }, { opacity: 0.5, duration: 0.1, immediateRender: false }, 0.68);

placeDots(0);
