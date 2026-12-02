/**
 * Gantt bars growing along a timeline.
 *
 * Eight roadmap tasks expand horizontally from their scheduled start week to their end
 * week in staggered sequence, accompanied by inner completion fills, drawing dependency
 * elbows, a sweeping sprint playhead, and a launch milestone diamond.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROW_STAGGER = 0.44; // seconds between consecutive Gantt bars starting growth
const BAR_DURATION = 1.0; // seconds each bar takes to grow to full duration
const REPEAT_DELAY = 3.2; // seconds to hold the completed roadmap before replaying
const START_TIME = 0.12; // initial timeline offset so opening bars are visible at first paint
const TASKS = [
  { name: 'Schema & API Spec', owner: 'MK · 2.5w', start: 0, end: 2.6, done: 1.0, phase: 'arch', dep: -1 },
  { name: 'Design Token Audit', owner: 'AL · 3.2w', start: 0.8, end: 4.0, done: 1.0, phase: 'design', dep: -1 },
  { name: 'Core Sync Engine', owner: 'JR · 4.2w', start: 2.2, end: 6.4, done: 0.86, phase: 'runtime', dep: 0 },
  { name: 'Component Kit v4', owner: 'AL · 4.0w', start: 3.4, end: 7.4, done: 0.72, phase: 'design', dep: 1 },
  { name: 'Offline Storage Layer', owner: 'TN · 3.6w', start: 5.2, end: 8.8, done: 0.5, phase: 'runtime', dep: 2 },
  { name: 'Accessibility Sweep', owner: 'SR · 2.8w', start: 6.8, end: 9.6, done: 0.35, phase: 'design', dep: 3 },
  { name: 'Failover & Load QA', owner: 'DK · 2.6w', start: 8.2, end: 10.8, done: 0.2, phase: 'launch', dep: 4 },
  { name: 'Production Cutover', owner: 'All · 1.8w', start: 10.0, end: 11.8, done: 0.0, phase: 'launch', dep: 6 },
];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const COLORS = {
  arch: { track: 'rgba(124, 138, 255, 0.28)', fill: '#7c8aff' },
  design: { track: 'rgba(242, 124, 84, 0.28)', fill: '#f27c54' },
  runtime: { track: 'rgba(45, 212, 191, 0.26)', fill: '#2dd4bf' },
  launch: { track: 'rgba(245, 184, 65, 0.28)', fill: '#f5b841' },
};

const WEEKS = 12;
const LABEL_W = 248;
const GRID_LEFT = 266;
const GRID_RIGHT = 1084;
const HEADER_H = 38;
const ROW_H = 49;
const BAR_H = 26;

const gridGroup = document.querySelector('[data-grid]');
const depsGroup = document.querySelector('[data-deps]');
const barsGroup = document.querySelector('[data-bars]');
const milestoneGroup = document.querySelector('[data-milestone]');
const headLine = document.querySelector('[data-head-line]');
const headPill = document.querySelector('[data-head-pill]');
const headText = document.querySelector('[data-head-text]');
const weekEl = document.querySelector('[data-week]');
const countEl = document.querySelector('[data-count]');

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
};

const weekW = (GRID_RIGHT - GRID_LEFT) / WEEKS;
const xWeek = (w) => GRID_LEFT + w * weekW;
const yRowCenter = (i) => HEADER_H + i * ROW_H + ROW_H / 2;

// Header divider and vertical week gridlines.
gridGroup.appendChild(el('line', { class: 'divider', x1: 0, y1: HEADER_H, x2: 1100, y2: HEADER_H }));
gridGroup.appendChild(el('line', { class: 'divider', x1: LABEL_W, y1: 0, x2: LABEL_W, y2: HEADER_H + TASKS.length * ROW_H }));

for (let w = 0; w <= WEEKS; w++) {
  const x = xWeek(w);
  gridGroup.appendChild(el('line', { class: 'week-line', x1: x, y1: HEADER_H, x2: x, y2: HEADER_H + TASKS.length * ROW_H }));
  if (w < WEEKS) {
    const lbl = el('text', { class: 'week-lbl', x: x + weekW / 2, y: 24, 'text-anchor': 'middle' });
    lbl.textContent = `W${String(w + 1).padStart(2, '0')}`;
    gridGroup.appendChild(lbl);
  }
}

// Build alternating row bands, task labels, bars, fills, and dependency paths.
const rowNodes = TASKS.map((task, i) => {
  const rowTop = HEADER_H + i * ROW_H;
  const cy = yRowCenter(i);
  if (i % 2 === 1) {
    gridGroup.appendChild(el('rect', { class: 'row-band', x: 0, y: rowTop, width: 1100, height: ROW_H, rx: 4 }));
  }

  const title = el('text', { class: 'task-title', x: 14, y: cy - 3 });
  title.textContent = task.name;
  const meta = el('text', { class: 'task-meta', x: 14, y: cy + 14 });
  meta.textContent = task.owner;
  gridGroup.appendChild(title);
  gridGroup.appendChild(meta);

  const sx = xWeek(task.start);
  const ex = xWeek(task.end);
  const fullW = ex - sx;
  const doneW = fullW * task.done;
  const palette = COLORS[task.phase];
  const barY = cy - BAR_H / 2;

  const track = el('rect', {
    x: sx,
    y: barY,
    width: 0,
    height: BAR_H,
    rx: 7,
    fill: palette.track,
    stroke: palette.fill,
    'stroke-width': 1,
    'stroke-opacity': 0.55,
    opacity: 0,
  });
  const fill = el('rect', {
    x: sx,
    y: barY,
    width: 0,
    height: BAR_H,
    rx: 7,
    fill: palette.fill,
    opacity: 0,
  });
  const pctText = el('text', {
    class: 'bar-lbl',
    x: sx + 10,
    y: cy + 4,
    opacity: 0,
  });
  pctText.textContent = task.done > 0 ? `${Math.round(task.done * 100)}%` : 'Queued';
  if (task.done === 0) pctText.setAttribute('fill', '#e8ecf4');

  barsGroup.appendChild(track);
  barsGroup.appendChild(fill);
  barsGroup.appendChild(pctText);

  let depPath = null;
  let depLen = 0;
  if (task.dep >= 0) {
    const parent = TASKS[task.dep];
    const px = xWeek(parent.end);
    const py = yRowCenter(task.dep);
    const turnX = Math.min(px + 14, sx - 10);
    const d = `M ${px.toFixed(1)} ${py.toFixed(1)} L ${(px + 12).toFixed(1)} ${py.toFixed(1)} L ${(px + 12).toFixed(1)} ${(cy - 14).toFixed(1)} L ${turnX.toFixed(1)} ${(cy - 14).toFixed(1)} L ${turnX.toFixed(1)} ${cy.toFixed(1)} L ${(sx - 2).toFixed(1)} ${cy.toFixed(1)}`;
    depPath = el('path', { class: 'dep-line', d });
    depsGroup.appendChild(depPath);
    depLen = depPath.getTotalLength();
    depPath.setAttribute('stroke-dasharray', `${depLen} ${depLen}`);
    depPath.setAttribute('stroke-dashoffset', String(depLen));
  }

  return { task, sx, ex, fullW, doneW, track, fill, pctText, depPath, depLen };
});

// Launch milestone diamond at the end of Week 12.
const launchX = xWeek(11.82);
const launchY = yRowCenter(TASKS.length - 1);
const diamond = el('polygon', {
  points: `${launchX},${launchY - 11} ${launchX + 11},${launchY} ${launchX},${launchY + 11} ${launchX - 11},${launchY}`,
  fill: '#f5b841',
  stroke: '#0f1218',
  'stroke-width': 2,
  opacity: 0,
});
milestoneGroup.appendChild(diamond);

headLine.setAttribute('stroke-dasharray', '4 4');

const playhead = { week: 0.4 };
function syncPlayhead() {
  const x = xWeek(playhead.week);
  const wNum = Math.min(WEEKS, Math.max(1, Math.ceil(playhead.week)));
  const label = `W${String(wNum).padStart(2, '0')}`;
  headLine.setAttribute('x1', x.toFixed(1));
  headLine.setAttribute('x2', x.toFixed(1));
  headPill.setAttribute('x', (x - 22).toFixed(1));
  headText.setAttribute('x', x.toFixed(1));
  headText.textContent = label;
  weekEl.textContent = label;
}

const totalBuild = (TASKS.length - 1) * ROW_STAGGER + BAR_DURATION + 0.15;

const tl = gsap.timeline({
  repeat: -1,
  repeatDelay: REPEAT_DELAY,
  onUpdate() {
    syncPlayhead();
    const visible = Math.min(TASKS.length, Math.max(1, Math.floor((tl.time() + 0.08) / ROW_STAGGER) + 1));
    countEl.textContent = `${visible} / ${TASKS.length}`;
  },
});

tl.fromTo(
  playhead,
  { week: 0.5 },
  { week: 7.4, duration: totalBuild, ease: 'power1.inOut' },
  0
);

rowNodes.forEach((row, i) => {
  const at = i * ROW_STAGGER;
  if (row.depPath) {
    tl.fromTo(
      row.depPath,
      { attr: { 'stroke-dashoffset': row.depLen } },
      { attr: { 'stroke-dashoffset': 0 }, duration: 0.28, ease: 'power2.out' },
      Math.max(0, at - 0.14)
    );
  }
  tl.fromTo(
    row.track,
    { attr: { width: 0 }, opacity: 0 },
    { attr: { width: row.fullW }, opacity: 1, duration: BAR_DURATION, ease: 'power3.out' },
    at
  );
  if (row.doneW > 0) {
    tl.fromTo(
      row.fill,
      { attr: { width: 0 }, opacity: 0 },
      { attr: { width: row.doneW }, opacity: 1, duration: BAR_DURATION * 0.9, ease: 'power2.out' },
      at + 0.08
    );
  }
  tl.fromTo(
    row.pctText,
    { opacity: 0 },
    { opacity: 1, duration: 0.24, ease: 'power2.out' },
    at + BAR_DURATION * 0.45
  );
});

tl.fromTo(
  diamond,
  { opacity: 0 },
  { opacity: 1, duration: 0.3, ease: 'back.out(2)' },
  totalBuild - 0.16
);

tl.time(START_TIME);
syncPlayhead();

document.querySelector('[data-replay]').addEventListener('click', () => {
  tl.restart();
});
