/**
 * Sunburst drill-down.
 *
 * A three-level revenue hierarchy is drawn as a sunburst: the focused node is the
 * hub, its children form the first ring and their children the second. Clicking an
 * arc re-roots the chart on that node; every arc tweens from where it is to where
 * the new layout wants it with an ease-out cubic, arcs leaving the chart collapse
 * into their midpoint and fade, and entering arcs grow out of their parent. The
 * hub centre sits just right of the viewport centre, so a click in the middle of
 * the page lands on the first ring and drills a level in.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRILL_SECONDS = 1.0; // duration of one drill or step-back morph
const R_HUB = 64; // hub radius, units
const R1_IN = 72; // first ring inner radius
const R1_OUT = 126; // first ring outer radius
const R2_IN = 132; // second ring inner radius
const R2_OUT = 188; // second ring outer radius
const GAP = 0.016; // radians of gap between arcs
const START0 = -Math.PI / 2; // angle the layout starts from
// ----------------------------------------------------------------------------------------------

const TWO_PI = Math.PI * 2;
const PAPER = '#f5efe3';
const INK = '#241a10';
const CAT_COLORS = ['#b4471f', '#c98a2c', '#6f8f3c', '#33707e', '#6a4f9e'];

let seed = 23;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixHex = (a, b, t) => {
  const x = hex(a);
  const y = hex(b);
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * t)}, ${Math.round(x[1] + (y[1] - x[1]) * t)}, ${Math.round(
    x[2] + (y[2] - x[2]) * t,
  )})`;
};

const CAT_DEFS = [
  ['Retail', 24.8, [['Stores', 0.46], ['Online', 0.34], ['Wholesale', 0.2]]],
  ['Cloud', 19.4, [['Platform', 0.52], ['API', 0.28], ['Support', 0.2]]],
  ['Media', 15.2, [['Streaming', 0.48], ['Licensing', 0.3], ['Live', 0.22]]],
  ['Energy', 13.6, [['Solar', 0.42], ['Storage', 0.33], ['Grid', 0.25]]],
  ['Logistics', 11.2, [['Freight', 0.44], ['Last-mile', 0.31], ['Warehousing', 0.25]]],
];
const REGIONS = ['Americas', 'EMEA', 'APAC'];

const allNodes = [];
const rootValue = CAT_DEFS.reduce((a, [, v]) => a + v, 0);
const root = makeNode('Revenue FY25', rootValue, 0, null, INK);
function makeNode(name, value, depth, parent, color) {
  const n = {
    name,
    value,
    depth,
    parent,
    children: [],
    color,
    from: { a0: START0 + Math.PI, a1: START0 + Math.PI, r0: 0, r1: 0, al: 0 },
    to: { a0: START0 + Math.PI, a1: START0 + Math.PI, r0: 0, r1: 0, al: 0 },
    cur: { a0: START0 + Math.PI, a1: START0 + Math.PI, r0: 0, r1: 0, al: 0 },
    t0: 0,
    dur: DRILL_SECONDS * 1000,
  };
  allNodes.push(n);
  return n;
}
CAT_DEFS.forEach(([name, value, subs], i) => {
  const cat = makeNode(name, value, 1, root, CAT_COLORS[i]);
  root.children.push(cat);
  subs.forEach(([subName, share]) => {
    const sub = makeNode(subName, value * share, 2, cat, mixHex(CAT_COLORS[i], PAPER, 0.22));
    cat.children.push(sub);
    const raw = REGIONS.map(() => 0.35 + rnd());
    const sum = raw.reduce((a, b) => a + b, 0);
    REGIONS.forEach((region, ri) => {
      const leaf = makeNode(region, (value * share * raw[ri]) / sum, 3, sub, mixHex(CAT_COLORS[i], PAPER, 0.42));
      sub.children.push(leaf);
    });
  });
});

let focus = root;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const crumbsBox = document.querySelector('[data-crumbs]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let cx = 0;
let cy = 0;

function snap(n) {
  return { a0: n.cur.a0, a1: n.cur.a1, r0: n.cur.r0, r1: n.cur.r1, al: n.cur.al };
}

function parentRing(parent) {
  if (parent.depth === 0) return [10, R_HUB];
  if (parent.depth === 1) return [R1_IN, R1_OUT];
  return [R2_IN, R2_OUT];
}

function assign(n, a0, a1, r0, r1, al, now) {
  if (n.cur.al < 0.03 && n.parent) {
    const [pin, pout] = parentRing(n.parent);
    n.from = { a0: n.parent.cur.a0, a1: n.parent.cur.a1, r0: pin, r1: pout, al: 0 };
  } else {
    n.from = snap(n);
  }
  n.to = { a0, a1, r0, r1, al };
  n.t0 = now;
}

function assignOut(n, now) {
  n.from = snap(n);
  const mid = (n.cur.a0 + n.cur.a1) / 2;
  n.to = { a0: mid, a1: mid, r0: n.cur.r0, r1: n.cur.r1, al: 0 };
  n.t0 = now;
}

function rebuild(now) {
  const shown = new Set();
  let a = START0;
  for (const k of focus.children) {
    const span = (k.value / focus.value) * TWO_PI;
    assign(k, a, a + span, R1_IN, R1_OUT, 1, now);
    shown.add(k);
    let b = a;
    for (const g of k.children) {
      const s2 = (g.value / k.value) * span;
      assign(g, b, b + s2, R2_IN, R2_OUT, 0.6, now);
      shown.add(g);
      b += s2;
    }
    a += span;
  }
  for (const n of allNodes) {
    if (!shown.has(n)) assignOut(n, now);
  }
  renderCrumbs();
}

function renderCrumbs() {
  crumbsBox.textContent = '';
  const chain = [];
  for (let n = focus; n; n = n.parent) chain.unshift(n);
  chain.forEach((n, i) => {
    if (i > 0) {
      const sep = document.createElement('span');
      sep.className = 'sep';
      sep.textContent = '/';
      crumbsBox.appendChild(sep);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = n.name;
    if (i === chain.length - 1) b.className = 'current';
    else b.addEventListener('click', () => stepTo(n));
    crumbsBox.appendChild(b);
  });
}

function stepTo(n) {
  focus = n;
  rebuild(performance.now());
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.62, Math.min(1.3, Math.min(width / 1280, height / 720)));
  cx = width * 0.565;
  cy = height * 0.52;
}

function advance(now) {
  for (const n of allNodes) {
    const p = Math.min(1, Math.max(0, (now - n.t0) / n.dur));
    const k = 1 - Math.pow(1 - p, 3);
    const f = n.from;
    const o = n.to;
    n.cur.a0 = f.a0 + (o.a0 - f.a0) * k;
    n.cur.a1 = f.a1 + (o.a1 - f.a1) * k;
    n.cur.r0 = f.r0 + (o.r0 - f.r0) * k;
    n.cur.r1 = f.r1 + (o.r1 - f.r1) * k;
    n.cur.al = f.al + (o.al - f.al) * k;
  }
}

function render(now) {
  const t = now / 1000;
  advance(now);

  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  const visible = [];
  for (const n of allNodes) {
    if (n !== focus && n.cur.al > 0.015 && n.cur.a1 - n.cur.a0 > 0.004) visible.push(n);
  }
  visible.sort((a, b) => b.depth - a.depth);

  for (const n of visible) {
    const a0 = n.cur.a0 + GAP / 2;
    const a1 = Math.max(a0 + 0.004, n.cur.a1 - GAP / 2);
    const breathe = 1.5 * unit * Math.sin(t * 1.2 + n.cur.a0 * 2.5);
    ctx.globalAlpha = n.cur.al;
    ctx.fillStyle = n.color;
    ctx.beginPath();
    ctx.arc(cx, cy, n.cur.r1 * unit + breathe, a0, a1);
    ctx.arc(cx, cy, n.cur.r0 * unit, a1, a0, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Labels on the inner ring
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const n of visible) {
    if (n.depth !== 1 || n.cur.al < 0.7) continue;
    const span = n.cur.a1 - n.cur.a0;
    if (span < 0.45) continue;
    const midA = (n.cur.a0 + n.cur.a1) / 2;
    const rr = ((n.cur.r0 + n.cur.r1) / 2) * unit;
    ctx.globalAlpha = n.cur.al;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.font = `600 ${Math.round(12 * unit)}px 'Inter Var'`;
    ctx.fillText(n.name, cx + Math.cos(midA) * rr, cy + Math.sin(midA) * rr);
    ctx.font = `400 ${Math.round(10.5 * unit)}px 'Inter Var'`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillText(n.value.toFixed(1), cx + Math.cos(midA) * rr, cy + Math.sin(midA) * rr + 14 * unit);
  }

  // Hub
  const hubR = R_HUB * unit;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#b4471f';
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 2);
  ctx.beginPath();
  ctx.arc(cx, cy, hubR * (1.12 + 0.045 * Math.sin(t * 2)), 0, TWO_PI);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.arc(cx, cy, hubR, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(36, 26, 16, 0.4)';
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.round(11 * unit)}px 'Inter Var'`;
  ctx.globalAlpha = 0.6;
  ctx.fillText(focus.name.toUpperCase(), cx, cy - 16 * unit);
  ctx.globalAlpha = 1;
  ctx.font = `600 ${Math.round(24 * unit)}px 'Inter Var'`;
  ctx.fillText(`${focus.value.toFixed(1)}B`, cx, cy + 8 * unit);
  ctx.font = `400 ${Math.round(10 * unit)}px 'Inter Var'`;
  ctx.globalAlpha = 0.5;
  ctx.fillText(focus.depth === 0 ? 'FY25 total' : `${focus.children.length} segments`, cx, cy + 26 * unit);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const dx = x - cx;
  const dy = y - cy;
  const r = Math.hypot(dx, dy);
  if (r < R_HUB * unit * 1.08) {
    if (focus.parent) stepTo(focus.parent);
    return;
  }
  let a = Math.atan2(dy, dx);
  while (a < START0) a += TWO_PI;
  while (a >= START0 + TWO_PI) a -= TWO_PI;
  let hit = null;
  for (const n of allNodes) {
    if (n === focus || n.cur.al < 0.5 || !n.children.length) continue;
    if (r >= n.cur.r0 * unit && r <= n.cur.r1 * unit && a >= n.cur.a0 && a <= n.cur.a1) {
      if (!hit || n.depth > hit.depth) hit = n;
    }
  }
  if (hit) stepTo(hit);
});

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

try {
  await Promise.all([
    document.fonts.load('600 24px "Inter Var"'),
    document.fonts.load('600 11px "Inter Var"'),
    document.fonts.load('400 10.5px "Inter Var"'),
  ]);
} catch {
  /* fonts are optional */
}

new ResizeObserver(layout).observe(hero);
layout();
rebuild(performance.now());
requestAnimationFrame(frame);
