/**
 * Contact-sheet grease selects. One SVG contact sheet is built at load; every grease-pencil
 * mark is a pure function of scroll progress — strokes draw themselves by dash-offset,
 * stamps pop in by scale — and the counter only counts marks whose window has fully closed,
 * so the readout always agrees with the drawing.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 5;            // frames across the sheet
const ROWS = 4;            // frames down the sheet
const TRACK_VH = 560;      // scroll track height, in vh
const GREASE = '#e03524';  // china-pencil red
const MARK_PLAN = [
  { kind: 'circle',  cell: 4,  a: 0.06, b: 0.16 },
  { kind: 'note',    cell: 4,  text: 'LEAD',      a: 0.13, b: 0.19 },
  { kind: 'corners', cell: 4,  a: 0.16, b: 0.24 },
  { kind: 'circle',  cell: 9,  a: 0.22, b: 0.32 },
  { kind: 'note',    cell: 9,  text: 'TONE DOWN', a: 0.29, b: 0.35 },
  { kind: 'x',       cell: 3,  a: 0.33, b: 0.41 },
  { kind: 'circle',  cell: 15, a: 0.40, b: 0.49 },
  { kind: 'corners', cell: 15, a: 0.50, b: 0.58 },
  { kind: 'note',    cell: 15, text: 'CROP 3:2',  a: 0.56, b: 0.62 },
  { kind: 'x',       cell: 13, a: 0.60, b: 0.67 },
  { kind: 'strike',  cell: 16, span: 5, a: 0.66, b: 0.77 },
  { kind: 'hero',    cell: 9,  a: 0.80, b: 0.92 },
  { kind: 'note',    cell: 9,  text: 'HERO', inside: true, a: 0.89, b: 0.95 },
];
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-sheet]');
const readout = document.querySelector('[data-readout]');
const NS = 'http://www.w3.org/2000/svg';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const backOut = (k) => {
  const x = clamp01(k);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const win = (m, p) => clamp01((p - m.a) / (m.b - m.a));

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const el = (name, attrs = {}, parent = svg) => {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent.appendChild(node);
  return node;
};

// Geometry (viewBox units; the whole sheet scales with its box).
const VB = { w: 764, h: 560 };
const STRIP = { x: 16, w: 34 };
const GRID = { x: 66, y: 22, w: 678, h: 516, gut: 14 };
const cellW = (GRID.w - (COLS - 1) * GRID.gut) / COLS;
const cellH = (GRID.h - (ROWS - 1) * GRID.gut) / ROWS;
const cellBox = (n) => {
  const col = (n - 1) % COLS;
  const row = Math.floor((n - 1) / COLS);
  const x = GRID.x + col * (cellW + GRID.gut);
  const y = GRID.y + row * (cellH + GRID.gut);
  return { x, y, w: cellW, h: cellH, px: x + 5, py: y + 5, pw: cellW - 10, ph: cellH - 19 };
};

// Paper, film strip, sprocket holes and edge code.
const defs = el('defs');
const GRADS = [
  ['#39435a', '#12161f'],
  ['#7a6248', '#33261c'],
  ['#c9a25e', '#6b4c26'],
  ['#d9cdb2', '#5c544a'],
  ['#4e5f6b', '#202a32'],
  ['#93a35f', '#3a4826'],
];
GRADS.forEach(([a, b], i) => {
  const g = el('linearGradient', { id: `ph${i}`, x1: 0, y1: 0, x2: 0.35, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': a }, g);
  el('stop', { offset: 1, 'stop-color': b }, g);
});
el('rect', { x: 0.5, y: 0.5, width: VB.w - 1, height: VB.h - 1, rx: 7, fill: '#eae0cb', stroke: 'rgba(28,22,14,0.35)' });
el('rect', { x: STRIP.x, y: 16, width: STRIP.w, height: VB.h - 32, rx: 4, fill: '#241f18' });
for (let i = 0; i < 21; i++) {
  el('rect', { x: STRIP.x + 6, y: 26 + i * 24.2, width: 13, height: 9, rx: 2.5, fill: '#0d0b08' });
}
const code = el('text', {
  x: STRIP.x + STRIP.w - 5, y: VB.h / 2, fill: '#b3a384', 'font-size': 9.5,
  'letter-spacing': 2, 'font-family': 'ui-monospace, Menlo, monospace', 'text-anchor': 'middle',
  transform: `rotate(-90 ${STRIP.x + STRIP.w - 5} ${VB.h / 2})`,
});
code.textContent = 'HP5 PLUS 400 · ROLL 07A · 20 EXP';

// The twenty developed frames.
const cells = {};
for (let n = 1; n <= COLS * ROWS; n++) {
  const c = cellBox(n);
  const g = el('g');
  el('rect', { x: c.x, y: c.y, width: c.w, height: c.h, rx: 2.5, fill: '#1b1712' }, g);
  el('rect', { x: c.px, y: c.py, width: c.pw, height: c.ph, fill: `url(#ph${n % 6})` }, g);
  const variant = Math.floor(rnd() * 4);
  if (variant === 0) {
    el('rect', { x: c.px, y: c.py + c.ph * 0.62, width: c.pw, height: c.ph * 0.38, fill: 'rgba(12,14,18,0.55)' }, g);
    el('circle', { cx: c.px + c.pw * (0.3 + rnd() * 0.4), cy: c.py + c.ph * 0.3, r: 9 + rnd() * 7, fill: 'rgba(244,232,208,0.55)' }, g);
  } else if (variant === 1) {
    const fx = c.px + c.pw * (0.35 + rnd() * 0.3);
    const fy = c.py + c.ph * 0.42;
    el('circle', { cx: fx, cy: fy, r: 8, fill: 'rgba(16,12,9,0.7)' }, g);
    el('rect', { x: fx - 11, y: fy + 8, width: 22, height: c.ph * 0.4, rx: 6, fill: 'rgba(16,12,9,0.7)' }, g);
  } else if (variant === 2) {
    el('polygon', {
      points: `${c.px},${c.py + c.ph} ${c.px + c.pw * 0.55},${c.py} ${c.px + c.pw * 0.8},${c.py} ${c.px + c.pw * 0.22},${c.py + c.ph}`,
      fill: 'rgba(10,8,6,0.38)',
    }, g);
  } else {
    const wx = c.px + c.pw * (0.2 + rnd() * 0.5);
    const wy = c.py + c.ph * (0.2 + rnd() * 0.35);
    el('rect', { x: wx - 8, y: wy - 8, width: 26, height: 26, fill: 'rgba(250,240,214,0.16)' }, g);
    el('rect', { x: wx, y: wy, width: 11, height: 14, fill: 'rgba(252,244,220,0.85)' }, g);
  }
  const label = el('text', {
    x: c.x + 6, y: c.y + c.h - 4.5, fill: '#93866a', 'font-size': 8.5,
    'font-family': 'ui-monospace, Menlo, monospace',
  }, g);
  label.textContent = String(n).padStart(2, '0');
  cells[n] = c;
}

// Grease marks, each a pure function of scroll progress.
const marksLayer = el('g', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' });
const renderers = [];
const dash = (path) => {
  path.setAttribute('pathLength', '1');
  path.setAttribute('stroke-dasharray', '1');
  path.setAttribute('stroke-dashoffset', '1');
};
const wobbledRing = (cx, cy, rx, ry) => {
  const N = 9;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const wr = 1 - 0.018 + rnd() * 0.036;
    pts.push([cx + Math.cos(a) * rx * wr, cy + Math.sin(a) * ry * wr]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i <= N; i++) {
    const p0 = pts[i % N];
    const p1 = pts[(i + 1) % N];
    d += ` Q ${p0[0].toFixed(1)} ${p0[1].toFixed(1)} ${((p0[0] + p1[0]) / 2).toFixed(1)} ${((p0[1] + p1[1]) / 2).toFixed(1)}`;
  }
  return `${d} Z`;
};

for (const m of MARK_PLAN) {
  const c = cells[m.cell];
  if (m.kind === 'circle') {
    const cx = c.px + c.pw / 2;
    const cy = c.py + c.ph / 2;
    const wash = el('ellipse', { cx, cy, rx: c.pw / 2 + 12, ry: c.ph / 2 + 3, fill: GREASE, opacity: 0 }, marksLayer);
    const main = el('path', { d: wobbledRing(cx, cy, c.pw / 2 + 15, c.ph / 2 + 4.5), stroke: GREASE, 'stroke-width': 5.2 }, marksLayer);
    dash(main);
    const echo = el('path', { d: wobbledRing(cx + 2.5, cy - 2, c.pw / 2 + 18, c.ph / 2 + 6.5), stroke: GREASE, 'stroke-width': 3, opacity: 0.45 }, marksLayer);
    dash(echo);
    renderers.push((p) => {
      const k = win(m, p);
      wash.setAttribute('opacity', (easeOut(k) * 0.14).toFixed(3));
      main.style.strokeDashoffset = String(1 - easeOut(k));
      echo.style.strokeDashoffset = String(1 - easeOut(clamp01(k * 1.15)));
    });
  } else if (m.kind === 'corners') {
    const g = el('g', { stroke: GREASE, 'stroke-width': 3.8, opacity: 0 }, marksLayer);
    const L = 20;
    const m2 = 3;
    [[c.px - m2, c.py - m2, 1, 1], [c.px + c.pw + m2, c.py - m2, -1, 1], [c.px - m2, c.py + c.ph + m2, 1, -1], [c.px + c.pw + m2, c.py + c.ph + m2, -1, -1]]
      .forEach(([x, y, sx, sy]) => el('path', { d: `M ${x + sx * L} ${y} L ${x} ${y} L ${x} ${y + sy * L}` }, g));
    const cx = c.px + c.pw / 2;
    const cy = c.py + c.ph / 2;
    renderers.push((p) => {
      const k = win(m, p);
      const s = 0.55 + 0.45 * backOut(k);
      g.setAttribute('opacity', String(Math.min(1, k * 2.4)));
      g.setAttribute('transform', `translate(${cx} ${cy}) scale(${s.toFixed(3)}) translate(${-cx} ${-cy})`);
    });
  } else if (m.kind === 'note') {
    const nx = m.inside ? c.px + c.pw / 2 : c.x + 2;
    const ny = m.inside ? c.py + c.ph / 2 + 34 : m.below ? c.y + c.h + 11.5 : c.y - 4.5;
    const g = el('g', { opacity: 0, transform: `rotate(-3 ${nx} ${ny})` }, marksLayer);
    if (m.inside) {
      el('rect', { x: nx - 27, y: ny - 13.5, width: 54, height: 18, rx: 2.5, fill: '#17110d', stroke: GREASE, 'stroke-width': 1.4 }, g);
    }
    const t = el('text', {
      x: nx, y: ny, fill: GREASE, 'font-size': 12.5, 'font-weight': 800,
      'font-family': "'Mona Sans Var', 'Inter Var', sans-serif", 'letter-spacing': 1,
      'text-anchor': m.inside ? 'middle' : 'start',
      'paint-order': 'stroke', stroke: '#1a120c', 'stroke-width': m.inside ? 0 : 3.2,
    }, g);
    t.textContent = m.text;
    renderers.push((p) => {
      const k = win(m, p);
      const s = 0.6 + 0.4 * backOut(k);
      g.setAttribute('opacity', String(Math.min(1, k * 2.2)));
      g.setAttribute('transform', `rotate(-3 ${nx} ${ny}) translate(${nx} ${ny}) scale(${s.toFixed(3)}) translate(${-nx} ${-ny})`);
    });
  } else if (m.kind === 'x') {
    const veil = el('rect', { x: c.px, y: c.py, width: c.pw, height: c.ph, fill: '#160907', opacity: 0 }, marksLayer);
    const i2 = 9;
    const l1 = el('line', { x1: c.px + i2, y1: c.py + i2, x2: c.px + c.pw - i2, y2: c.py + c.ph - i2, stroke: GREASE, 'stroke-width': 6.4 }, marksLayer);
    dash(l1);
    const l2 = el('line', { x1: c.px + c.pw - i2, y1: c.py + i2, x2: c.px + i2, y2: c.py + c.ph - i2, stroke: GREASE, 'stroke-width': 6.4 }, marksLayer);
    dash(l2);
    renderers.push((p) => {
      const k = win(m, p);
      veil.setAttribute('opacity', (easeOut(k) * 0.46).toFixed(3));
      l1.style.strokeDashoffset = String(1 - clamp01(k * 2));
      l2.style.strokeDashoffset = String(1 - clamp01(k * 2 - 1));
    });
  } else if (m.kind === 'strike') {
    const c1 = cells[m.cell + m.span - 1];
    const rowWash = el('rect', { x: c.x - 4, y: c.y - 2, width: c1.x + c1.w - c.x + 8, height: c.h + 4, rx: 3, fill: '#180a08', opacity: 0 }, marksLayer);
    const y = c.py + c.ph * 0.52;
    const midx = (c.px + c1.px + c1.pw) / 2;
    const main = el('path', { d: `M ${c.px - 10} ${y} Q ${midx} ${y + 9} ${c1.px + c1.pw + 10} ${y - 3}`, stroke: GREASE, 'stroke-width': 7 }, marksLayer);
    dash(main);
    const echo = el('path', { d: `M ${c.px - 6} ${y + 8} L ${c1.px + c1.pw + 4} ${y + 5}`, stroke: GREASE, 'stroke-width': 3.2, opacity: 0.48 }, marksLayer);
    dash(echo);
    renderers.push((p) => {
      const k = easeOut(win(m, p));
      rowWash.setAttribute('opacity', (k * 0.44).toFixed(3));
      main.style.strokeDashoffset = String(1 - k);
      echo.style.strokeDashoffset = String(1 - k);
    });
  } else if (m.kind === 'hero') {
    const cx = c.px + c.pw / 2;
    const cy = c.py + c.ph / 2;
    const halo = el('ellipse', { cx, cy, rx: c.pw / 2 + 23, ry: c.ph / 2 + 12, fill: GREASE, opacity: 0 }, marksLayer);
    const outer = el('path', { d: wobbledRing(cx, cy, c.pw / 2 + 24, c.ph / 2 + 12), stroke: GREASE, 'stroke-width': 5.8 }, marksLayer);
    dash(outer);
    const inner = el('path', { d: wobbledRing(cx, cy, c.pw / 2 + 14, c.ph / 2 + 7.5), stroke: GREASE, 'stroke-width': 4.2 }, marksLayer);
    dash(inner);
    renderers.push((p) => {
      const k = win(m, p);
      halo.setAttribute('opacity', (easeOut(k) * 0.16).toFixed(3));
      outer.style.strokeDashoffset = String(1 - easeOut(clamp01(k * 2)));
      inner.style.strokeDashoffset = String(1 - easeOut(clamp01(k * 2 - 1)));
    });
  }
}

function render(p) {
  for (const fn of renderers) fn(p);
  const done = MARK_PLAN.filter((m) => win(m, p) >= 1).length;
  readout.textContent = `${String(done).padStart(2, '0')}/${MARK_PLAN.length}`;
}

const st = ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => render(self.progress),
});
render(st.progress);
window.addEventListener('resize', () => render(st.progress));
