/**
 * Blueprint dimension callout: measures a geometric display wordmark at runtime, builds pixel-exact
 * SVG witness lines, dimension arrows and tracking brackets, and drafts them in while numeric
 * cap-height, tracking and width metrics tick up to their measured values.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'MODULAR';
const CYCLE = 5.6; // total seconds for draw-in, inspection hold and retract
const DRAW_END = 3.3; // seconds into cycle when drafting finishes
const HOLD_END = 4.75; // seconds into cycle when lines begin retracting
const WARMUP = 0.75; // initial cycle offset in seconds
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const stage = document.querySelector('[data-stage]');
const wordmark = document.querySelector('[data-wordmark]');
const svg = document.querySelector('[data-svg]');

const lblWidth = document.querySelector('[data-lbl-width]');
const lblCap = document.querySelector('[data-lbl-cap]');
const lblTrack = document.querySelector('[data-lbl-track]');
const valWidth = document.querySelector('[data-val-width]');
const valCap = document.querySelector('[data-val-cap]');
const valTrack = document.querySelector('[data-val-track]');
const footCap = document.querySelector('[data-foot-cap]');
const footTrack = document.querySelector('[data-foot-track]');

const letterEls = [...WORD].map((ch) => {
  const s = document.createElement('span');
  s.textContent = ch;
  wordmark.appendChild(s);
  return s;
});

function el(tag, attrs) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  svg.appendChild(node);
  return node;
}

function lineItem(x1, y1, x2, y2, stroke, width, delay, span) {
  const len = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
  const node = el('line', {
    x1: x1.toFixed(1),
    y1: y1.toFixed(1),
    x2: x2.toFixed(1),
    y2: y2.toFixed(1),
    stroke,
    'stroke-width': width,
    'stroke-dasharray': len.toFixed(1),
    'stroke-dashoffset': len.toFixed(1),
  });
  return { node, len, delay, span };
}

function arrowItem(x, y, dx, dy, color, delay) {
  const px = -dy;
  const py = dx;
  const pts = [
    `${x.toFixed(1)},${y.toFixed(1)}`,
    `${(x - dx * 9 + px * 4).toFixed(1)},${(y - dy * 9 + py * 4).toFixed(1)}`,
    `${(x - dx * 9 - px * 4).toFixed(1)},${(y - dy * 9 - py * 4).toFixed(1)}`,
  ].join(' ');
  const node = el('polygon', { points: pts, fill: color, opacity: 0 });
  return { node, delay };
}

let lines = [];
let arrows = [];
let metrics = { width: 720, cap: 120, trackEm: 0.06 };

function buildGeometry() {
  svg.innerHTML = '';
  lines = [];
  arrows = [];

  const sr = stage.getBoundingClientRect();
  const wr = wordmark.getBoundingClientRect();
  const w = Math.max(1, sr.width);
  const h = Math.max(1, sr.height);
  svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);

  const left = wr.left - sr.left;
  const right = wr.right - sr.left;
  const top = wr.top - sr.top;
  const bottom = wr.bottom - sr.top;
  const capTop = top + wr.height * 0.12;
  const baseline = bottom - wr.height * 0.12;
  const capHeight = baseline - capTop;
  const wordWidth = right - left;

  metrics = { width: wordWidth, cap: capHeight, trackEm: 0.06 };

  const dimCyan = '#78c5ff';
  const witness = 'rgba(140, 196, 255, 0.55)';
  const guide = 'rgba(140, 196, 255, 0.28)';

  // Top overall width dimension + left/right witness lines.
  const dimY = capTop - 54;
  lines.push(lineItem(left, capTop - 6, left, dimY - 12, witness, 1, 0.0, 0.22));
  lines.push(lineItem(right, capTop - 6, right, dimY - 12, witness, 1, 0.05, 0.22));
  lines.push(lineItem(left, dimY, right, dimY, dimCyan, 1.5, 0.14, 0.36));
  arrows.push(arrowItem(left, dimY, -1, 0, dimCyan, 0.45));
  arrows.push(arrowItem(right, dimY, 1, 0, dimCyan, 0.48));

  // Cap-height horizontal guides extending past wordmark + right vertical dimension bar.
  const dimX = right + 58;
  lines.push(lineItem(left - 28, capTop, dimX + 12, capTop, guide, 1, 0.12, 0.3));
  lines.push(lineItem(left - 28, baseline, dimX + 12, baseline, guide, 1, 0.18, 0.3));
  lines.push(lineItem(dimX, capTop, dimX, baseline, dimCyan, 1.5, 0.34, 0.34));
  arrows.push(arrowItem(dimX, capTop, 0, -1, dimCyan, 0.65));
  arrows.push(arrowItem(dimX, baseline, 0, 1, dimCyan, 0.68));

  // Tracking callout between letters 3 and 4 ('U' and 'L').
  const lA = letterEls[3].getBoundingClientRect();
  const lB = letterEls[4].getBoundingClientRect();
  const tLeft = lA.right - sr.left - 4;
  const tRight = lB.left - sr.left + 4;
  const tY = baseline + 52;
  lines.push(lineItem(tLeft, baseline + 6, tLeft, tY + 10, witness, 1, 0.46, 0.22));
  lines.push(lineItem(tRight, baseline + 6, tRight, tY + 10, witness, 1, 0.5, 0.22));
  lines.push(lineItem(tLeft - 28, tY, tRight + 28, tY, dimCyan, 1.4, 0.6, 0.28));
  arrows.push(arrowItem(tLeft, tY, 1, 0, dimCyan, 0.82));
  arrows.push(arrowItem(tRight, tY, -1, 0, dimCyan, 0.85));

  // Left vertical centerline crosshair tick.
  const midY = (capTop + baseline) * 0.5;
  lines.push(lineItem(left - 46, midY, left - 16, midY, dimCyan, 1.2, 0.28, 0.2));
  lines.push(lineItem(left - 31, midY - 14, left - 31, midY + 14, dimCyan, 1.2, 0.32, 0.2));

  // Position floating metric badges cleanly relative to the measured lines.
  lblWidth.style.left = `${((left + right) * 0.5).toFixed(1)}px`;
  lblWidth.style.top = `${(dimY - 22).toFixed(1)}px`;

  lblCap.style.left = `${(dimX + 64).toFixed(1)}px`;
  lblCap.style.top = `${midY.toFixed(1)}px`;

  lblTrack.style.left = `${((tLeft + tRight) * 0.5).toFixed(1)}px`;
  lblTrack.style.top = `${(tY + 26).toFixed(1)}px`;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(x) {
  return 1 - (1 - x) ** 3;
}

const origin = performance.now();

function render(nowMs) {
  const t = ((nowMs - origin) / 1000 + WARMUP) % CYCLE;

  // Compute global drafting progress: 0 -> 1 during draw-in, hold at 1, retract 1 -> 0 at end.
  let p = 1;
  if (t < DRAW_END) {
    p = t / DRAW_END;
  } else if (t > HOLD_END) {
    p = 1 - easeOutCubic((t - HOLD_END) / (CYCLE - HOLD_END));
  }

  for (let i = 0; i < lines.length; i++) {
    const item = lines[i];
    const lp = easeOutCubic(clamp01((p - item.delay) / item.span));
    item.node.setAttribute('stroke-dashoffset', ((1 - lp) * item.len).toFixed(1));
  }

  for (let i = 0; i < arrows.length; i++) {
    const a = arrows[i];
    const op = clamp01((p - a.delay) / 0.12);
    a.node.setAttribute('opacity', op.toFixed(2));
  }

  const metricP = easeOutCubic(clamp01(p * 1.05));
  const curW = (metrics.width * metricP).toFixed(1).padStart(5, '0');
  const curCap = (metrics.cap * metricP).toFixed(1).padStart(5, '0');
  const curTrack = (metrics.trackEm * metricP).toFixed(2);

  valWidth.textContent = `${curW} PX`;
  valCap.textContent = `${curCap} PX`;
  valTrack.textContent = `+${curTrack} EM`;
  footCap.textContent = `${Math.round(metrics.cap * metricP)} PX`;
  footTrack.textContent = `+${curTrack} EM`;

  lblWidth.style.opacity = clamp01((p - 0.12) / 0.2).toFixed(2);
  lblCap.style.opacity = clamp01((p - 0.3) / 0.2).toFixed(2);
  lblTrack.style.opacity = clamp01((p - 0.52) / 0.2).toFixed(2);

  requestAnimationFrame(render);
}

window.addEventListener('resize', buildGeometry);

document.fonts.ready.then(() => {
  buildGeometry();
  render(origin);
  requestAnimationFrame(render);
});
