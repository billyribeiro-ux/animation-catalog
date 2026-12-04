/**
 * Vine growth. A hand-drawn tendril path draws itself across the section as the reader
 * scrolls; leaves unfurl at fixed fractions of the path and small serif words sprout at
 * the leaf nodes as the tip passes them. Everything on the stage is a pure function of
 * the scrubbed progress, so seeking and resizing stay clean.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LEAVES = [
  { f: 0.08, side: 1, word: 'sow' },
  { f: 0.22, side: -1, word: 'soak' },
  { f: 0.38, side: 1, word: 'tend' },
  { f: 0.54, side: -1, word: 'bud' },
  { f: 0.68, side: 1, word: 'open' },
  { f: 0.82, side: -1, word: 'ripen' },
];
const LEAF_SPAN = 0.1; // share of the scroll a leaf takes to unfurl
const WORD_SPAN = 0.12; // share of the scroll a word takes to sprout
const WORD_GAP = 0.05; // after a leaf starts, the fraction before its word begins
const SCRUB = 0.6; // seconds the tendril lags behind the scroll
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-vine]');
const mainPath = document.querySelector('[data-tendril]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const el = (name, attrs = {}, parent = svg) => {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  parent.appendChild(node);
  return node;
};

const clamp01 = (u) => Math.max(0, Math.min(1, u));
const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);
const easeOutBack = (u) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return Math.max(0, 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2));
};

// Main tendril: one meandering path across the viewBox.
const TENDRIL_D =
  'M 70 452 C 190 400 244 306 372 330 C 504 354 512 470 646 452 C 780 434 786 318 912 338 C 1012 354 1058 430 1136 398';
mainPath.setAttribute('d', TENDRIL_D);
const LENGTH = mainPath.getTotalLength();
mainPath.setAttribute('stroke-dasharray', `${LENGTH}`);
mainPath.setAttribute('stroke-dashoffset', `${LENGTH}`);

// Growing tip, visible until the tendril completes.
const bud = el('circle', { r: 7, fill: '#3f6b3f', opacity: '0' });

const sprouts = LEAVES.map((leaf) => {
  const at = leaf.f * LENGTH;
  const p = mainPath.getPointAtLength(at);
  const ahead = mainPath.getPointAtLength(Math.min(LENGTH, at + 4));
  const tangent = Math.atan2(ahead.y - p.y, ahead.x - p.x);
  const angle = ((tangent + leaf.side * 62) * 180) / Math.PI;

  const group = el('g', {});
  el(
    'path',
    {
      d: 'M 0 0 C 10 -16 30 -25 54 -17 C 59 -15 59 -10 54 -8 C 34 0 12 4 0 0 Z',
      fill: leaf.side < 0 ? '#4d7c4a' : '#3f6b3f',
    },
    group
  );
  group.setAttribute('opacity', '0');

  const node = el('circle', { cx: p.x, cy: p.y, r: 0, fill: '#2f5233', opacity: '0' });

  const wx = p.x + 20;
  const wy = p.y + (leaf.side < 0 ? -58 : 68);
  const word = el(
    'text',
    { class: 'sprout', 'text-anchor': 'middle', opacity: '0' },
    svg
  );
  word.textContent = leaf.word;

  return { p, angle, wx, wy, group, node, word };
});

function render(progress) {
  const g = clamp01(progress);
  mainPath.setAttribute('stroke-dashoffset', `${LENGTH * (1 - g)}`);

  const tip = mainPath.getPointAtLength(g * LENGTH);
  bud.setAttribute('cx', tip.x.toFixed(1));
  bud.setAttribute('cy', tip.y.toFixed(1));
  bud.setAttribute('opacity', g > 0.995 ? '0' : '0.9');

  sprouts.forEach((s, i) => {
    const f = LEAVES[i].f;

    const leafU = clamp01((g - f) / LEAF_SPAN);
    s.group.setAttribute('opacity', leafU > 0 ? '1' : '0');
    s.group.setAttribute(
      'transform',
      `translate(${s.p.x.toFixed(1)} ${s.p.y.toFixed(1)}) rotate(${s.angle.toFixed(1)}) scale(${Math.max(0.001, easeOutBack(leafU)).toFixed(3)})`
    );

    const nodeU = clamp01((g - (f - 0.02)) / 0.06);
    s.node.setAttribute('r', (4.5 * nodeU).toFixed(2));
    s.node.setAttribute('opacity', nodeU.toFixed(2));

    const wordU = clamp01((g - f - WORD_GAP) / WORD_SPAN);
    s.word.setAttribute('opacity', wordU.toFixed(3));
    s.word.setAttribute(
      'transform',
      `translate(${s.wx.toFixed(1)} ${s.wy.toFixed(1)}) translate(0 ${((1 - easeOutCubic(wordU)) * 12).toFixed(2)}) scale(${(0.55 + 0.45 * easeOutCubic(wordU)).toFixed(3)})`
    );
  });

  readout.textContent = `${String(Math.round(g * 100)).padStart(3, '0')}%`;
  gsap.set(fill, { scaleX: g });
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  scrub: SCRUB,
  onUpdate(self) {
    render(self.progress);
  },
});

render(0);
