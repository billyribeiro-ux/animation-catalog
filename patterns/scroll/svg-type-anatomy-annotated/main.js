/**
 * Type anatomy diagram scrubbed by scroll. A giant Lora "g" sits on an SVG stage; canvas
 * TextMetrics locate its true baseline, x-height and descender, scroll draws each measuring
 * rule across the stage, then leader lines grow out to terms (bowl, counter, terminal,
 * overshoot) with a dot popped on the exact part of the glyph.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the diagram lags behind the scroll
const TRACK_VH = 560; // scroll track length, in viewport heights
const GLYPH = 'g';
const CX = 0.46; // glyph centre, as a fraction of stage width
const CY = 0.55; // glyph centre, as a fraction of stage height
const MARGIN = 0.03; // rules span this margin to 1 - margin of the stage width
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const svg = document.querySelector('[data-svg]');
const marksEl = document.querySelector('[data-marks]');
const ratioEl = document.querySelector('[data-ratio]');
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs) => {
  const node = document.createElementNS(NS, tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  return node;
};

let F = 100;
let base = 0;
let xh = 0;
let desc = 0;
let fontAsc = 0;
let inkL = 0;
let inkR = 0;
let rules = [];
let anns = [];
let tl = null;
let marksDone = 0;

// rules draw in this order; pick() returns the rule's offset from the measured baseline
const RULES = [
  { id: 'baseline', pick: () => 0, width: 2 },
  { id: 'x-height', pick: () => -xh, width: 1.2 },
  { id: 'descender', pick: () => desc, width: 1.2 },
  { id: 'ascender', pick: () => -fontAsc, width: 1.2 },
];
// annotations: target points as fractions of the ink box
const ANNS = [
  { id: 'bowl', fx: 0.06, fy: () => base - xh * 0.52, side: 'left' },
  { id: 'counter', fx: 0.42, fy: () => base - xh * 0.28, side: 'left' },
  { id: 'terminal', fx: 0.97, fy: () => base - xh * 0.78, side: 'right' },
  { id: 'overshoot', fx: 0.3, fy: () => base + xh * 0.055, side: 'left' },
];

function build() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  svg.innerHTML = '';
  rules = [];
  anns = [];

  F = Math.min(h * 0.6, w * 0.4);
  const c = document.createElement('canvas').getContext('2d');
  c.font = '400 ' + F + 'px "Lora Var"';
  const m = c.measureText(GLYPH);
  xh = m.actualBoundingBoxAscent;
  desc = m.actualBoundingBoxDescent;
  fontAsc = m.fontBoundingBoxAscent;
  const gx = w * CX;
  const cy = h * CY;
  base = cy + (xh - desc) / 2;
  inkL = gx - m.actualBoundingBoxLeft;
  inkR = gx + m.actualBoundingBoxRight;

  // the glyph itself; y is its exact baseline
  const text = el('text', {
    x: gx,
    y: base.toFixed(1),
    'text-anchor': 'middle',
    'font-family': 'Lora Var',
    'font-size': F,
    'font-weight': 400,
    fill: '#16120a',
  });
  text.textContent = GLYPH;
  svg.appendChild(text);

  const x1 = w * MARGIN;
  const xEnd = w * (1 - MARGIN);
  for (const r of RULES) {
    const y = base + r.pick();
    const line = el('line', { x1, y1: y.toFixed(1), x2: x1, y2: y.toFixed(1), class: 'rule' });
    line.setAttribute('stroke-width', r.width);
    svg.appendChild(line);
    const label = el('text', { x: w * 0.97, y: (y - 7).toFixed(1), 'text-anchor': 'end', class: 'r-label' });
    label.textContent = r.id;
    svg.appendChild(label);
    gsap.set(label, { autoAlpha: 0 });
    rules.push({ line, x1, xEnd });
  }

  for (const a of ANNS) {
    const tx = inkL + (inkR - inkL) * a.fx;
    const ty = a.fy();
    const label = el('text', {
      x: a.side === 'left' ? w * 0.045 : w * 0.955,
      y: ty.toFixed(1),
      'text-anchor': a.side === 'left' ? 'start' : 'end',
      'dominant-baseline': 'middle',
      class: 'a-label',
    });
    label.textContent = a.id;
    svg.appendChild(label);
    const lw = label.getComputedTextLength();
    const endX = a.side === 'left' ? w * 0.045 + lw + 14 : w * 0.955 - lw - 14;
    const line = el('line', {
      x1: tx.toFixed(1),
      y1: ty.toFixed(1),
      x2: tx.toFixed(1),
      y2: ty.toFixed(1),
      class: 'leader',
    });
    svg.appendChild(line);
    const dot = el('circle', { cx: tx.toFixed(1), cy: ty.toFixed(1), r: 0, class: 'ann-dot' });
    svg.appendChild(dot);
    gsap.set(label, { autoAlpha: 0 });
    anns.push({ line, dot, label, endX });
  }
}

function buildTimeline() {
  if (tl) {
    tl.scrollTrigger.kill();
    tl.kill();
  }
  tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const p = self.progress;
        let n = 0;
        for (let i = 0; i < rules.length; i++) if (p >= (i + 1) * 0.11) n++;
        for (let j = 0; j < anns.length; j++) if (p >= 0.44 + (j + 1) * 0.14) n++;
        marksEl.textContent = n + '/8';
      },
    },
  });
  rules.forEach((r, i) => {
    tl.to(r.line, { attr: { x2: r.xEnd }, duration: 0.075 }, i * 0.11);
    tl.to(svg.querySelectorAll('.r-label')[i], { autoAlpha: 1, duration: 0.035 }, i * 0.11 + 0.075);
  });
  anns.forEach((a, j) => {
    const t0 = 0.44 + j * 0.14;
    tl.to(a.line, { attr: { x2: a.endX }, duration: 0.085 }, t0);
    tl.to(a.dot, { attr: { r: 3.5 }, duration: 0.02 }, t0 + 0.06);
    tl.to(a.label, { autoAlpha: 1, duration: 0.05 }, t0 + 0.085);
  });
}

async function init() {
  try {
    await document.fonts.load('400 80px "Lora Var"');
  } catch (e) {
    /* fall back to whatever metrics the canvas reports */
  }
  await document.fonts.ready;
  build();
  buildTimeline();
  ratioEl.textContent = (xh / F).toFixed(2) + ' EM';
}

init();
window.addEventListener('resize', init);
