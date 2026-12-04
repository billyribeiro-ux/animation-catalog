/**
 * Noir contrast sweep. A high-contrast monochrome grade sits on a copy of the photograph
 * above the colour original, and scroll drives a diagonal clip-path wipe that carries the
 * grade across the frame, with a vermilion hairline marking the boundary. Grain and a
 * vignette ride inside the graded layer, so the sweep visibly changes the film stock,
 * not just the colours.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const EDGE_SKEW = 0.08; // horizontal run of the diagonal boundary, share of panel width
const GRAIN = 0.45; // opacity of the grain that rides behind the edge
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('.panel');
const graded = document.querySelector('[data-graded]');
const lineEl = document.querySelector('[data-line]');
const sweepEl = document.querySelector('[data-sweep]');

panel.querySelector('.graded .grain').style.opacity = String(GRAIN);

let w = 1;
let h = 1;
let last = 0;

const measure = () => {
  w = Math.max(1, panel.clientWidth);
  h = Math.max(1, panel.clientHeight);
};

const apply = (p) => {
  last = p;
  // Graded region runs from the left edge up to the travelling diagonal boundary.
  const top = (-0.1 + 1.1 * p) * w;
  const bot = top + EDGE_SKEW * w;
  graded.style.clipPath =
    `polygon(0px 0px, ${top.toFixed(1)}px 0px, ` +
    `${bot.toFixed(1)}px ${h.toFixed(1)}px, 0px ${h.toFixed(1)}px)`;
  lineEl.setAttribute('x1', top.toFixed(1));
  lineEl.setAttribute('y1', '0');
  lineEl.setAttribute('x2', bot.toFixed(1));
  lineEl.setAttribute('y2', h.toFixed(1));
  lineEl.style.opacity = p > 0.002 && p < 0.998 ? '0.9' : '0';
  sweepEl.textContent = `GRADED ${String(Math.round(p * 100)).padStart(3, '0')}%`;
};

measure();
apply(0);

window.addEventListener('resize', () => {
  measure();
  apply(last);
});

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    apply(self.progress);
  },
});
