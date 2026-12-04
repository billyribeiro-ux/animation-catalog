/**
 * Sankey flow with luminous particles. Nodes stack into three columns, links draw as
 * cubic-bezier ribbons whose thickness is the megawatt value, and a fixed particle pool
 * rides the ribbons with additive glow sprites. Geometry is rebuilt on resize; the pool
 * itself never reallocates, so the frame loop only integrates and blits.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL = 870;          // total MW in the system
const PARTICLES = 640;      // pool size
const SPEED_PX = 82;        // average particle speed along a ribbon, px/s
const BAR_W = 11;           // node bar width, px
const MID_BAR_W = 14;       // intermediate column bar width, px
const GAP = 24;             // px between stacked nodes in a column
const PLOT_TOP = 0.5;       // diagram top, fraction of viewport height
const PLOT_H = 0.38;        // diagram height, fraction of viewport height
// ---------------------------------------------------------------------------------------------

const TEAL = '#4fd8eb';
const AMBER = '#ffb454';
const VIOLET = '#9d8cff';

const NODE_DEFS = [
  { name: 'GRID MIX', col: 0, value: 420 },
  { name: 'SOLAR', col: 0, value: 190 },
  { name: 'WIND', col: 0, value: 260 },
  { name: 'CONVERSION', col: 1, value: 640 },
  { name: 'STORAGE', col: 1, value: 230 },
  { name: 'INDUSTRY', col: 2, value: 330 },
  { name: 'HOMES', col: 2, value: 310 },
  { name: 'TRANSIT', col: 2, value: 120 },
  { name: 'EXPORT', col: 2, value: 110 },
];
// s, t: node indices. v: MW. c: ribbon colour.
const LINK_DEFS = [
  { s: 0, t: 3, v: 330, c: TEAL }, { s: 0, t: 4, v: 90, c: TEAL },
  { s: 1, t: 3, v: 120, c: AMBER }, { s: 1, t: 4, v: 70, c: AMBER },
  { s: 2, t: 3, v: 190, c: VIOLET }, { s: 2, t: 4, v: 70, c: VIOLET },
  { s: 3, t: 5, v: 330, c: TEAL }, { s: 3, t: 6, v: 210, c: AMBER }, { s: 3, t: 7, v: 100, c: VIOLET },
  { s: 4, t: 6, v: 100, c: VIOLET }, { s: 4, t: 7, v: 20, c: AMBER }, { s: 4, t: 8, v: 110, c: TEAL },
];

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = '"Inter Var", sans-serif';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, bgGrad = null;
const nodes = NODE_DEFS.map((d) => ({ ...d, x: 0, y0: 0, h: 0 }));
const links = LINK_DEFS.map((d) => {
  const rgb = hexRgb(d.c);
  return { ...d, sx: 0, sy: 0, tx: 0, ty: 0, mx: 0, th: 0, fill: `rgba(${rgb},0.10)` };
});
const sprites = new Map();
let pLi = null, pT = null, pSp = null, pLn = null, pSz = null, PCOUNT = 0;

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

function makeGlow(rgb) {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, `rgba(${rgb},0.85)`);
  grad.addColorStop(0.35, `rgba(${rgb},0.28)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#081420');
  bgGrad.addColorStop(1, '#0a1c2a');

  const colX = [W * 0.14, W * 0.47, W * 0.8];
  const top = H * PLOT_TOP;
  const scale = (H * PLOT_H - 3 * GAP) / TOTAL;
  for (let c = 0; c < 3; c++) {
    let y = top;
    for (const node of nodes) {
      if (node.col !== c) continue;
      node.x = colX[c];
      node.y0 = y;
      node.h = Math.max(12, node.value * scale);
      y += node.h + GAP;
    }
  }
  const outOff = new Float32Array(nodes.length);
  const inOff = new Float32Array(nodes.length);
  for (const link of links) {
    const s = nodes[link.s];
    const t = nodes[link.t];
    link.th = link.v * scale;
    link.sx = s.x + (s.col === 1 ? MID_BAR_W : BAR_W);
    link.tx = t.x;
    link.sy = s.y0 + outOff[link.s] + link.th / 2;
    link.ty = t.y0 + inOff[link.t] + link.th / 2;
    link.mx = (link.sx + link.tx) / 2;
    outOff[link.s] += link.th;
    inOff[link.t] += link.th;
  }
  for (const link of links) {
    const key = link.c;
    if (!sprites.has(key)) sprites.set(key, makeGlow(hexRgb(key)));
  }
}

function initParticles() {
  const share = [];
  let sum = 0;
  for (const link of links) sum += link.v;
  for (const link of links) share.push(Math.round((link.v / sum) * PARTICLES));
  PCOUNT = Math.min(PARTICLES, share.reduce((a, b) => a + b, 0));
  pLi = new Uint8Array(PARTICLES);
  pT = new Float32Array(PARTICLES);
  pSp = new Float32Array(PARTICLES);
  pLn = new Float32Array(PARTICLES);
  pSz = new Float32Array(PARTICLES);
  let p = 0;
  for (let li = 0; li < links.length && p < PCOUNT; li++) {
    const link = links[li];
    const len = Math.abs(link.tx - link.sx) * 1.12 + Math.abs(link.ty - link.sy) * 0.3;
    for (let k = 0; k < share[li] && p < PCOUNT; k++, p++) {
      pLi[p] = li;
      pT[p] = rand();
      pLn[p] = rand() * 2 - 1;
      pSp[p] = (SPEED_PX + rand() * 26) / len;
      pSz[p] = 7 + rand() * 6;
    }
  }
}

function render(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, (t - (render.last || t)) || 0.016);
  render.last = t;

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Ribbons.
  for (const link of links) {
    const top0 = link.sy - link.th / 2;
    const top1 = link.ty - link.th / 2;
    ctx.beginPath();
    ctx.moveTo(link.sx, top0);
    ctx.bezierCurveTo(link.mx, top0, link.mx, top1, link.tx, top1);
    ctx.lineTo(link.tx, top1 + link.th);
    ctx.bezierCurveTo(link.mx, top1 + link.th, link.mx, top0 + link.th, link.sx, top0 + link.th);
    ctx.closePath();
    ctx.fillStyle = link.fill;
    ctx.fill();
  }

  // Node bars.
  for (const node of nodes) {
    const w = node.col === 1 ? MID_BAR_W : BAR_W;
    ctx.beginPath();
    ctx.roundRect(node.x, node.y0, w, node.h, 3);
    ctx.fillStyle = node.col === 1 ? 'rgba(190,222,232,0.92)' : 'rgba(208,232,240,0.88)';
    ctx.fill();
  }

  // Labels.
  ctx.font = `600 11px ${SANS}`;
  ctx.fillStyle = '#d7ecf2';
  for (const node of nodes) {
    const w = node.col === 1 ? MID_BAR_W : BAR_W;
    const midY = node.y0 + node.h / 2;
    if (node.col === 0) {
      ctx.textAlign = 'right';
      ctx.fillText(node.name, node.x - 14, midY - 2);
      ctx.font = `500 10px ${MONO}`;
      ctx.fillStyle = '#7fa0ac';
      ctx.fillText(`${node.value} MW`, node.x - 14, midY + 12);
      ctx.font = `600 11px ${SANS}`;
      ctx.fillStyle = '#d7ecf2';
    } else if (node.col === 1) {
      ctx.textAlign = 'center';
      ctx.fillText(node.name, node.x + w / 2, node.y0 - 12);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(node.name, node.x + w + 14, midY - 2);
      ctx.font = `500 10px ${MONO}`;
      ctx.fillStyle = '#7fa0ac';
      ctx.fillText(`${node.value} MW`, node.x + w + 14, midY + 12);
      ctx.font = `600 11px ${SANS}`;
      ctx.fillStyle = '#d7ecf2';
    }
  }

  // Particles with additive glow.
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.8;
  for (let p = 0; p < PCOUNT; p++) {
    const link = links[pLi[p]];
    let tt = pT[p] + pSp[p] * dt;
    if (tt >= 1) tt -= Math.floor(tt);
    pT[p] = tt;
    const u = 1 - tt;
    const a = u * u * u;
    const b = 3 * u * u * tt;
    const c = 3 * u * tt * tt;
    const d = tt * tt * tt;
    const x = a * link.sx + (b + c) * link.mx + d * link.tx;
    const y = (a + b) * link.sy + (c + d) * link.ty + pLn[p] * (link.th * 0.5 - 4);
    const s = pSz[p];
    ctx.drawImage(sprites.get(link.c), x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // Telemetry.
  const mw = 870 + Math.sin(t * 1.6) * 2.4;
  ctx.textAlign = 'right';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(160,200,210,0.85)';
  ctx.fillText(`${mw.toFixed(0)} MW ACROSS ${links.length} FLOWS · ${PCOUNT} PARTICLES`, W - 44, H - 66);
  ctx.fillStyle = 'rgba(79,216,235,0.9)';
  ctx.fillText('NORDPOOL LIVE · 5 MIN RESOLUTION', W - 44, H - 44);
  ctx.textAlign = 'left';
}

layout();
initParticles();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) document.fonts.load('600 11px "Inter Var"');

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
