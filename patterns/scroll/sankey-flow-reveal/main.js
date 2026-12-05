/**
 * Sankey flow reveal. A budget sankey thickens and draws its ribbons stage by stage as the
 * scroll traces the money: the paycheck splits into four streams first, then taxes itemise,
 * then living costs split, then savings divide. Every ribbon is a bezier stroke that grows
 * from a hairline to its full value-proportional width while it draws, and node labels fade
 * in as their flow arrives. One scrubbed timeline spans the whole 0–1 story.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the diagram lags behind the scroll
const SCALE = 3.2; // px of node height per $100 of flow
const STAGES = [
  { at: 0.04, note: 'tracing the paycheck' },
  { at: 0.32, note: 'itemizing taxes' },
  { at: 0.54, note: 'splitting daily living' },
  { at: 0.74, note: 'funding the future' },
];
const FLOW_DURATION = 0.1; // timeline seconds for one ribbon
const FLOW_STAGGER = 0.05; // timeline seconds between ribbons of a stage
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const flowsGroup = document.querySelector('[data-flows]');
const nodesGroup = document.querySelector('[data-nodes]');
const labelsGroup = document.querySelector('[data-labels]');
const stageEl = document.querySelector('[data-stage]');

// Budget model: one unit = $100. Leaves list their parent so colours and stacking follow.
const NODES = {
  income: { x: 80, y: 200, units: 100, color: '#e8e2d4', kind: 'source' },
  taxes: { x: 590, units: 24, color: '#ff7a59', parent: 'income' },
  housing: { x: 590, units: 33, color: '#6db3f2', parent: 'income' },
  living: { x: 590, units: 26, color: '#62d0a8', parent: 'income' },
  savings: { x: 590, units: 17, color: '#ffc857', parent: 'income' },
  federal: { x: 1140, units: 16, color: '#ff7a59', parent: 'taxes' },
  state: { x: 1140, units: 8, color: '#ff7a59', parent: 'taxes' },
  homesink: { x: 1140, units: 33, color: '#6db3f2', parent: 'housing' },
  groceries: { x: 1140, units: 12, color: '#62d0a8', parent: 'living' },
  transport: { x: 1140, units: 8, color: '#62d0a8', parent: 'living' },
  utilities: { x: 1140, units: 6, color: '#62d0a8', parent: 'living' },
  emergency: { x: 1140, units: 7, color: '#ffc857', parent: 'savings' },
  index: { x: 1140, units: 10, color: '#ffc857', parent: 'savings' },
};
const NODE_W = 14;
const GAP1 = 26; // px gap between first-level nodes
const GAP2 = 22; // px gap between leaves

const el = (name, attrs, text) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
};
const dollar = (units) => `$${(units * 100).toLocaleString('en-US')}`;

// Stack the first-level nodes and the leaves so every column sums to the same height.
const midOrder = ['taxes', 'housing', 'living', 'savings'];
const leafOrder = ['federal', 'state', 'homesink', 'groceries', 'transport', 'utilities', 'emergency', 'index'];
const height = (node) => node.units * SCALE;
const midTotal = midOrder.reduce((s, key) => s + height(NODES[key]), 0) + GAP1 * (midOrder.length - 1);
const leafTotal = leafOrder.reduce((s, key) => s + height(NODES[key]), 0) + GAP2 * (leafOrder.length - 1);
let cursor = (720 - midTotal) / 2;
for (const key of midOrder) {
  NODES[key].y = cursor;
  cursor += height(NODES[key]) + GAP1;
}
cursor = (720 - leafTotal) / 2;
for (const key of leafOrder) {
  NODES[key].y = cursor;
  cursor += height(NODES[key]) + GAP2;
}

// Flows: stage 1 links the source to the mid column, stages 2–4 fan the mid column out.
const FLOWS = [
  { from: 'income', to: 'taxes', stage: 0 },
  { from: 'income', to: 'housing', stage: 0 },
  { from: 'income', to: 'living', stage: 0 },
  { from: 'income', to: 'savings', stage: 0 },
  { from: 'housing', to: 'homesink', stage: 1 },
  { from: 'taxes', to: 'federal', stage: 1 },
  { from: 'taxes', to: 'state', stage: 1 },
  { from: 'living', to: 'groceries', stage: 2 },
  { from: 'living', to: 'transport', stage: 2 },
  { from: 'living', to: 'utilities', stage: 2 },
  { from: 'savings', to: 'emergency', stage: 3 },
  { from: 'savings', to: 'index', stage: 3 },
];

// Per-side stacking cursors keep ribbons flush inside their nodes.
const sideCursor = {};
for (const key of Object.keys(NODES)) sideCursor[key] = { out: 0, in: 0 };

const flowPaths = [];
for (const flow of FLOWS) {
  const a = NODES[flow.from];
  const b = NODES[flow.to];
  const w = flow.to === 'income' ? 0 : height(b); // ribbons keep the target's thickness
  const h = Math.min(height(a), height(b));
  const y0 = a.y + sideCursor[flow.from].out + h / 2;
  const y1 = b.y + sideCursor[flow.to].in + h / 2;
  sideCursor[flow.from].out += h;
  sideCursor[flow.to].in += h;
  const x0 = a.x + NODE_W;
  const x1 = b.x;
  const k = (x1 - x0) * 0.5;
  const path = el('path', {
    d: `M ${x0} ${y0} C ${x0 + k} ${y0}, ${x1 - k} ${y1}, ${x1} ${y1}`,
    fill: 'none',
    stroke: a.color,
    'stroke-opacity': 0.62,
    'stroke-width': 1,
    'stroke-dasharray': 0,
    'stroke-dashoffset': 0,
  });
  flowsGroup.appendChild(path);
  flowPaths.push({ path, width: w, stage: flow.stage, to: flow.to });
}

// Node bars and labels. The source is visible from the first frame; everything else arrives
// with its flow.
const source = NODES.income;
nodesGroup.appendChild(el('rect', { x: source.x, y: source.y, width: NODE_W, height: height(source), fill: source.color, rx: 2 }));
labelsGroup.appendChild(el('text', { x: source.x - 12, y: source.y + height(source) / 2 - 8, 'text-anchor': 'end', class: 'incomename' }, 'Monthly income'));
labelsGroup.appendChild(el('text', { x: source.x - 12, y: source.y + height(source) / 2 + 20, 'text-anchor': 'end', class: 'incomeamount' }, dollar(source.units)));

const nodeRects = {};
const nodeLabels = {};
for (const key of [...midOrder, ...leafOrder]) {
  const node = NODES[key];
  const rect = el('rect', { x: node.x, y: node.y, width: NODE_W, height: height(node), fill: node.color, rx: 2, opacity: 0 });
  nodesGroup.appendChild(rect);
  nodeRects[key] = rect;

  const isMid = node.x === 590;
  const labelY = isMid ? node.y - 20 : node.y + height(node) / 2 - 3;
  const amountY = isMid ? node.y - 6 : node.y + height(node) / 2 + 14;
  const name = el('text', { x: node.x + NODE_W + 12, y: labelY, class: 'nodename', opacity: 0 }, key === 'homesink' ? 'Housing' : key.charAt(0).toUpperCase() + key.slice(1));
  const amount = el('text', { x: node.x + NODE_W + 12, y: amountY, class: 'nodeamount', opacity: 0 }, dollar(node.units));
  labelsGroup.appendChild(name);
  labelsGroup.appendChild(amount);
  nodeLabels[key] = [name, amount];
}

// Wire the scrubbed timeline: each ribbon draws while it thickens, its node bar and labels
// fade in a beat ahead of it.
const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      let stage = 0;
      for (let i = 0; i < STAGES.length; i++) if (self.progress >= STAGES[i].at) stage = i;
      stageEl.textContent = `stage ${stage + 1}/4 · ${STAGES[stage].note}`;
    },
  },
});

const seenNodes = new Set();
const stageCounter = {};
for (const flow of flowPaths) {
  const len = flow.path.getTotalLength();
  flow.path.setAttribute('stroke-dasharray', len);
  flow.path.setAttribute('stroke-dashoffset', len);
  const within = stageCounter[flow.stage] || 0;
  stageCounter[flow.stage] = within + 1;
  const start = STAGES[flow.stage].at + within * FLOW_STAGGER;
  if (!seenNodes.has(flow.to)) {
    seenNodes.add(flow.to);
    timeline.to(nodeRects[flow.to], { opacity: 1, duration: 0.04 }, Math.max(0, start - 0.02));
    timeline.to(nodeLabels[flow.to], { opacity: 1, duration: 0.04 }, start);
  }
  timeline.to(flow.path, { attr: { 'stroke-dashoffset': 0, 'stroke-width': Math.max(2, flow.width) }, duration: FLOW_DURATION }, start);
}
stageEl.textContent = `stage 1/4 · ${STAGES[0].note}`;
