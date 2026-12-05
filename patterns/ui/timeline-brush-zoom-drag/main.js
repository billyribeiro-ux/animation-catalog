/**
 * Range-brush zoom: the overview strip holds a brush window with two handles; dragging
 * a handle or the window retargets the visible date range and the detail timeline
 * reflows to the new scale through a lerped window, so blocks glide into place.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WEEKS = 12; // domain length in weeks
const START = { s: 1.2, e: 8.8 }; // initial brush window, weeks
const MIN_SPAN = 2; // narrowest window, weeks
const LERP = 0.28; // reflow smoothing per frame
const DETAIL_PAD = [128, 22]; // left/right insets of the detail plot
const OV_PAD = 10; // overview side inset
const LANES = [
  { name: 'Web', top: 62 },
  { name: 'API', top: 152 },
  { name: 'Mobile', top: 242 },
];
const BLOCKS = [
  { lane: 0, s: 1.5, e: 2.6, name: 'v2.1', kind: 'release' },
  { lane: 0, s: 3.4, e: 4.3, name: 'Perf budget', kind: 'infra' },
  { lane: 0, s: 5.0, e: 6.4, name: 'Docs refresh', kind: 'feature' },
  { lane: 0, s: 7.0, e: 8.1, name: 'v2.2', kind: 'release' },
  { lane: 0, s: 9.2, e: 10.2, name: 'A11y sweep', kind: 'feature' },
  { lane: 1, s: 0.5, e: 3.2, name: 'Billing rewrite', kind: 'feature' },
  { lane: 1, s: 4.0, e: 5.6, name: 'Rate limits', kind: 'infra' },
  { lane: 1, s: 6.2, e: 7.6, name: 'Webhooks', kind: 'feature' },
  { lane: 1, s: 8.0, e: 9.4, name: 'Graph API v2', kind: 'release' },
  { lane: 1, s: 10.0, e: 11.6, name: 'Cache layer', kind: 'infra' },
  { lane: 2, s: 1.8, e: 3.8, name: 'Offline mode', kind: 'feature' },
  { lane: 2, s: 4.6, e: 6.4, name: 'Push pipeline', kind: 'infra' },
  { lane: 2, s: 7.2, e: 9.4, name: 'Onboarding flow', kind: 'feature' },
  { lane: 2, s: 10.2, e: 11.6, name: 'Widgets', kind: 'release' },
];
const TICKS = [
  { t: 0, label: 'Jan 5' },
  { t: 3.86, label: 'Feb' },
  { t: 7.86, label: 'Mar' },
  { t: 11.86, label: 'Apr' },
];
// ---------------------------------------------------------------------------------------------

const detail = document.querySelector('[data-detail]');
const ovInner = document.querySelector('[data-ov-inner]');
const win = document.querySelector('[data-win]');
const handleL = document.querySelector('[data-handle-l]');
const handleR = document.querySelector('[data-handle-r]');
const shadeL = document.querySelector('[data-shade-l]');
const shadeR = document.querySelector('[data-shade-r]');
const range = document.querySelector('[data-range]');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const fmtT = (t) => {
  const d = new Date(2026, 0, 5 + t * 7);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};

// Static lane labels; blocks, ticks and mini blocks.
LANES.forEach((lane) => {
  const el = document.createElement('span');
  el.className = 'lane-name';
  el.textContent = lane.name;
  el.style.top = `${lane.top + 13}px`;
  detail.appendChild(el);
});

const tickEls = TICKS.map((tk) => {
  const line = document.createElement('div');
  line.className = 'tick';
  const label = document.createElement('span');
  label.className = 'tick-label';
  label.textContent = tk.label;
  detail.append(line, label);
  return { t: tk.t, line, label };
});

const blockEls = BLOCKS.map((b) => {
  const el = document.createElement('div');
  el.className = `block ${b.kind}`;
  el.textContent = b.name;
  el.style.top = `${LANES[b.lane].top}px`;
  detail.appendChild(el);
  return { ...b, el };
});

const miniEls = BLOCKS.map((b) => {
  const el = document.createElement('div');
  el.className = `mini ${b.kind}`;
  el.style.top = `${16 + b.lane * 28}px`;
  ovInner.appendChild(el);
  return { ...b, el };
});

// The visible window: target (what the brush sets) and current (what is drawn).
const tgt = { ...START };
const cur = { ...START };

const render = () => {
  const W = detail.clientWidth;
  const xDetail = (t) => DETAIL_PAD[0] + (t / WEEKS) * (W - DETAIL_PAD[0] - DETAIL_PAD[1]);
  blockEls.forEach((b) => {
    const x1 = Math.max(xDetail(b.s), DETAIL_PAD[0] - 60);
    const x2 = Math.min(xDetail(b.e), W - 10);
    const w = x2 - x1;
    b.el.style.left = `${x1}px`;
    b.el.style.width = `${Math.max(0, w)}px`;
    b.el.style.opacity = w > 8 ? 1 : 0;
  });
  tickEls.forEach((tk) => {
    tk.line.style.left = `${xDetail(tk.t)}px`;
    tk.label.style.left = `${xDetail(tk.t)}px`;
  });

  const ovW = ovInner.clientWidth;
  const xOv = (t) => OV_PAD + (t / WEEKS) * (ovW - OV_PAD * 2);
  miniEls.forEach((b) => {
    b.el.style.left = `${xOv(b.s)}px`;
    b.el.style.width = `${xOv(b.e) - xOv(b.s)}px`;
  });
  win.style.left = `${xOv(cur.s)}px`;
  win.style.width = `${xOv(cur.e) - xOv(cur.s)}px`;
  shadeL.style.left = '0px';
  shadeL.style.width = `${xOv(cur.s)}px`;
  shadeR.style.left = `${xOv(cur.e)}px`;
  shadeR.style.width = `${Math.max(0, ovW - xOv(cur.e))}px`;
  range.textContent = `${fmtT(cur.s)} → ${fmtT(cur.e)} · ${(cur.e - cur.s).toFixed(1)} wk`;
};

const tick = () => {
  cur.s += (tgt.s - cur.s) * LERP;
  cur.e += (tgt.e - cur.e) * LERP;
  render();
  requestAnimationFrame(tick);
};
render();
requestAnimationFrame(tick);

// Brush interaction: handles resize, window body pans.
let mode = null;
let panFrom = null;

const weekAt = (clientX) => {
  const box = ovInner.getBoundingClientRect();
  return ((clientX - box.left - OV_PAD) / (box.width - OV_PAD * 2)) * WEEKS;
};

handleR.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  handleR.setPointerCapture(e.pointerId);
  mode = 'r';
});
handleL.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  handleL.setPointerCapture(e.pointerId);
  mode = 'l';
});
win.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.handle')) return;
  e.preventDefault();
  win.setPointerCapture(e.pointerId);
  mode = 'pan';
  panFrom = { x: e.clientX, s: tgt.s, span: tgt.e - tgt.s };
});
window.addEventListener('pointermove', (e) => {
  if (mode === 'r') tgt.e = Math.min(Math.max(weekAt(e.clientX), tgt.s + MIN_SPAN), WEEKS);
  else if (mode === 'l') tgt.s = Math.min(Math.max(weekAt(e.clientX), 0), tgt.e - MIN_SPAN);
  else if (mode === 'pan') {
    const box = ovInner.getBoundingClientRect();
    const shift = ((e.clientX - panFrom.x) / (box.width - OV_PAD * 2)) * WEEKS;
    tgt.s = Math.min(Math.max(panFrom.s + shift, 0), WEEKS - panFrom.span);
    tgt.e = tgt.s + panFrom.span;
  }
});
window.addEventListener('pointerup', () => {
  mode = null;
  panFrom = null;
});

// Entrance.
gsap.from(blockEls.map((b) => b.el), { autoAlpha: 0, y: 12, duration: 0.6, stagger: 0.035, ease: 'power2.out', delay: 0.15 });
