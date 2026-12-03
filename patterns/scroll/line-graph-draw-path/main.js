/**
 * Line graph draw path. The revenue curve is a Catmull-Rom spline through eight data
 * points, so it stays crisp at any size. DrawSVG scrubs the stroke from 0% to 100% as
 * the page scrolls; a faint dashed ghost of the target path sits underneath from the
 * start, glowing milestone dots pop as the pen passes them, and a translucent area wash
 * fades in under the finished line.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the draw lags behind the scroll
const DRAW_SPAN = 0.82; // share of the scroll timeline spent drawing the curve
const VALUES = [0.6, 0.9, 1.1, 1.9, 2.1, 3.0, 3.4, 4.3]; // $M at each milestone
const DATA = [
  [86, 477],
  [230, 450],
  [374, 431],
  [518, 358],
  [662, 340],
  [806, 257],
  [950, 220],
  [1114, 138],
];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const curve = document.querySelector('[data-curve]');
const ghost = document.querySelector('[data-ghost]');
const area = document.querySelector('[data-area]');
const milestones = document.querySelector('[data-milestones]');
const value = document.querySelector('[data-value]');
const fill = document.querySelector('[data-fill]');

// Catmull-Rom through the data points, emitted as cubic Béziers.
function splinePath(points) {
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

const d = splinePath(DATA);
curve.setAttribute('d', d);
ghost.setAttribute('d', d);
area.setAttribute('d', `${d} L ${DATA[DATA.length - 1][0]} 532 L ${DATA[0][0]} 532 Z`);

// One milestone group per point: halo, dot, value label.
const SVG_NS = 'http://www.w3.org/2000/svg';
const groups = DATA.map(([x, y], i) => {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'mile');
  const halo = document.createElementNS(SVG_NS, 'circle');
  halo.setAttribute('cx', x);
  halo.setAttribute('cy', y);
  halo.setAttribute('r', 12);
  halo.setAttribute('fill', '#c24e2a');
  halo.setAttribute('opacity', 0.16);
  const dot = document.createElementNS(SVG_NS, 'circle');
  dot.setAttribute('class', 'dot');
  dot.setAttribute('cx', x);
  dot.setAttribute('cy', y);
  dot.setAttribute('r', 5.5);
  dot.setAttribute('fill', '#c24e2a');
  dot.setAttribute('stroke', '#f4efe5');
  dot.setAttribute('stroke-width', 2);
  const label = document.createElementNS(SVG_NS, 'text');
  label.setAttribute('class', 'value');
  label.setAttribute('x', x);
  label.setAttribute('y', y - 18);
  label.setAttribute('text-anchor', 'middle');
  label.textContent = `$${VALUES[i].toFixed(1)}M`;
  g.append(halo, dot, label);
  milestones.appendChild(g);
  return g;
});

// Where each milestone sits along the curve's length, by chord approximation.
const chords = DATA.slice(1).map((p, i) => Math.hypot(p[0] - DATA[i][0], p[1] - DATA[i][1]));
const total = chords.reduce((sum, c) => sum + c, 0);
let walked = 0;
const fractions = [0, ...chords.map((c) => {
  walked += c;
  return walked / total;
})];

gsap.set(groups, { scale: 0, autoAlpha: 0, transformOrigin: '50% 50%' });
gsap.set(groups[0], { scale: 1, autoAlpha: 1 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const idx = self.progress * (VALUES.length - 1);
      const lo = Math.floor(idx);
      const hi = Math.min(VALUES.length - 1, lo + 1);
      const cur = VALUES[lo] + (VALUES[hi] - VALUES[lo]) * (idx - lo);
      value.textContent = `$${cur.toFixed(2)}M`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.fromTo(curve, { drawSVG: '0% 2%' }, { drawSVG: '0% 100%', ease: 'none', duration: DRAW_SPAN }, 0);
groups.slice(1).forEach((g, i) => {
  timeline.to(g, { scale: 1, autoAlpha: 1, duration: 0.05, ease: 'back.out(2.2)' }, fractions[i + 1] * DRAW_SPAN * 0.96);
});
timeline.to(area, { opacity: 0.55, duration: 0.16, ease: 'power1.out' }, DRAW_SPAN);
