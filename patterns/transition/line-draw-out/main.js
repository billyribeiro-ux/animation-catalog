/**
 * Line draw out: architectural SVG construction lines, rules, and arcs retract cleanly along
 * their stroke paths via DrawSVGPlugin to exit the view before the next sheet draws in.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_OUT_DURATION = 1.12; // seconds for an outgoing line to retract out of view
const LINE_STAGGER = 0.058; // seconds between successive strokes drawing out
const DRAW_IN_DELAY = 0.96; // seconds before the incoming view's lines trace in
const DRAW_IN_DURATION = 0.56; // seconds for incoming strokes to draw in
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const sheets = [0, 1].map((idx) => {
  const el = document.querySelector(`[data-sheet="${idx}"]`);
  const svg = document.querySelector(`[data-svg="${idx}"]`);
  return {
    el,
    copy: el.querySelector('[data-copy]'),
    plate: el.querySelector('[data-plate]'),
    svg,
    lines: gsap.utils.toArray(svg.querySelectorAll('[data-line]')),
  };
});

const triggerBtn = document.querySelector('[data-trigger]');
const backBtn = document.querySelector('[data-back]');

// Initial state: sheet 0 fully drawn, sheet 1 hidden with strokes retracted to 0%.
gsap.set(sheets[0].lines, { drawSVG: '0% 100%' });
gsap.set(sheets[1].lines, { drawSVG: '0% 0%' });
gsap.set(sheets[1].el, { autoAlpha: 0 });

let active = 0;
let busy = false;

function switchSheet(next) {
  if (busy || active === next) return;
  busy = true;

  const outS = sheets[active];
  const inS = sheets[next];
  active = next;

  gsap.set(inS.el, { autoAlpha: 1, pointerEvents: 'none' });
  gsap.set(inS.copy, { autoAlpha: 0, y: 24 });
  gsap.set(inS.plate, { autoAlpha: 0, scale: 0.96 });
  gsap.set(inS.lines, { drawSVG: '0% 0%' });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(outS.el, { autoAlpha: 0, pointerEvents: 'none' });
      outS.el.setAttribute('aria-hidden', 'true');
      gsap.set(outS.copy, { autoAlpha: 1, y: 0 });
      gsap.set(outS.plate, { autoAlpha: 1, scale: 1 });
      inS.el.style.pointerEvents = 'auto';
      inS.el.setAttribute('aria-hidden', 'false');
      busy = false;
    },
  });

  // Outgoing lines draw out by pulling their start edge forward to 100% (or end back to 0%).
  outS.lines.forEach((line, i) => {
    const target = i % 2 === 0 ? '100% 100%' : '0% 0%';
    tl.to(
      line,
      {
        drawSVG: target,
        duration: DRAW_OUT_DURATION,
        ease: EASE,
      },
      i * LINE_STAGGER
    );
  });

  tl.to(outS.copy, { autoAlpha: 0, y: -20, duration: 0.48, ease: 'power2.in' }, 0.34);
  tl.to(outS.plate, { autoAlpha: 0, scale: 0.95, duration: 0.5, ease: 'power2.in' }, 0.38);

  // Incoming architectural sheet and vector lines draw in.
  tl.to(
    inS.lines,
    {
      drawSVG: '0% 100%',
      duration: DRAW_IN_DURATION,
      stagger: 0.03,
      ease: 'power2.out',
    },
    DRAW_IN_DELAY
  );
  tl.to(inS.copy, { autoAlpha: 1, y: 0, duration: 0.46, ease: 'power3.out' }, DRAW_IN_DELAY + 0.08);
  tl.to(inS.plate, { autoAlpha: 1, scale: 1, duration: 0.48, ease: 'power3.out' }, DRAW_IN_DELAY + 0.05);
}

triggerBtn.addEventListener('click', () => switchSheet(1));
backBtn.addEventListener('click', () => switchSheet(0));
