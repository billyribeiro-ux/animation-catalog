/**
 * Blueprint grid draw: orthogonal architectural grid lines, cantilevered elevation geometry,
 * and exterior dimension ticks draft cleanly across a Prussian-blue sheet as scroll progresses.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the drafting stroke lags behind scroll
const GRID_START_DRAW = '0% 18%'; // initial stroke fraction already sketched on scroll zero
const GRID_SPAN = 0.38; // scroll fraction over which orthogonal grid lines complete
const STRUCT_START = 0.24; // scroll fraction when elevation geometry starts drawing
const DIMS_START = 0.62; // scroll fraction when dimension rails and ticks draw in
// ---------------------------------------------------------------------------------------------

const gridLines = gsap.utils.toArray('[data-grid] line');
const structPaths = gsap.utils.toArray('[data-structure] path, [data-structure] line, [data-structure] circle');
const dimLines = gsap.utils.toArray('[data-dims] line');
const notes = gsap.utils.toArray('[data-notes] text');
const progressText = document.querySelector('[data-progress-text]');
const phaseEl = document.querySelector('[data-phase]');

// Initialize stroke segments outside the timeline so scroll 0 renders deterministically.
gsap.set(gridLines, { drawSVG: GRID_START_DRAW });
gsap.set(structPaths, { drawSVG: '0%' });
gsap.set(dimLines, { drawSVG: '0%' });
gsap.set(notes, { opacity: 0.14 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(self.progress * 100);
      progressText.textContent = `PLOT COMPLETE · ${String(pct).padStart(2, '0')}%`;
      if (self.progress < 0.34) phaseEl.textContent = 'PHASE 01 · ORTHOGONAL GRID';
      else if (self.progress < 0.72) phaseEl.textContent = 'PHASE 02 · STRUCTURAL ELEVATION';
      else phaseEl.textContent = 'PHASE 03 · DIMENSION TICKS & CALLOUTS';
    },
  },
});

const proxy = { value: 0 };
timeline.to(proxy, { value: 1, duration: 1 }, 0);

// 1. Orthogonal structural grid lines draw in a crisp stagger.
timeline.to(
  gridLines,
  {
    drawSVG: '100%',
    duration: GRID_SPAN * 0.65,
    stagger: (GRID_SPAN * 0.35) / Math.max(1, gridLines.length - 1),
    ease: 'power1.inOut',
  },
  0,
);

// 2. Pavilion elevation lines and compass geometry draft next.
timeline.to(
  structPaths,
  {
    drawSVG: '100%',
    duration: 0.24,
    stagger: 0.24 / Math.max(1, structPaths.length - 1),
    ease: 'power1.out',
  },
  STRUCT_START,
);

// 3. Exterior dimension rails, witness ticks, and annotation callouts finish the drawing.
timeline.to(
  dimLines,
  {
    drawSVG: '100%',
    duration: 0.2,
    stagger: 0.16 / Math.max(1, dimLines.length - 1),
    ease: 'power1.out',
  },
  DIMS_START,
);

timeline.to(
  notes,
  {
    opacity: 1,
    duration: 0.16,
    stagger: 0.16 / Math.max(1, notes.length - 1),
  },
  DIMS_START + 0.04,
);
