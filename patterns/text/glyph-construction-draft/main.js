/**
 * Glyph construction draft. One serif lowercase g drafts itself the way a type designer
 * drafts it: construction guides and circles ghost in, the skeleton stroke draws through
 * them, weight fattens around the line, serifs snap on at the terminals, and anatomy labels
 * pin the finished glyph. The whole sheet is a pure function of a looped clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const T = {
  guidesIn: [0.1, 1.05], // construction ghosts in
  guidesDim: [3.0, 3.7], // they sink as the skeleton takes over
  skeleton: [2.6, 4.3], // the stroke draws
  weight: [4.45, 5.55], // the line fattens
  serifs: [5.6, 6.0], // terminals snap on
  labels: [5.95, 6.42], // anatomy labels pin on
  fade: [12.4, 13.0], // the sheet clears before the next draft
};
const LOOP = 13.4; // seconds for the full drafting cycle
const WEIGHT = 28; // final stroke weight around the skeleton, px
const XH = 0.3; // x-height as a share of viewport height
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const stepEl = document.querySelector('[data-step]');
const phEl = document.querySelector('[data-ph]');

let W = 1;
let H = 1;
let YX = 0;
let YB = 0;
let YD = 0;
let bx = 0;
let bcy = 0;
let r = 0;
let lcx = 0;
let lcy = 0;
let lrx = 0;
let lry = 0;
let segs = [];
let slabs = [];
let labels = [];
let t0 = 0;
let chipKey = '';
let panel = null;

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const norm = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const ease = (k) => k * k * (3 - 2 * k);
const back = (k) => {
  const c = 1.7;
  const q = k - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
};
const mix = (a, b, k) =>
  `rgb(${Math.round(lerp(a[0], b[0], k))}, ${Math.round(lerp(a[1], b[1], k))}, ${Math.round(lerp(a[2], b[2], k))})`;

function chainLen(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len;
}

function partial(pts, frac) {
  if (frac >= 1) return pts;
  const target = chainLen(pts) * frac;
  const out = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + seg >= target) {
      const k = seg > 0 ? (target - acc) / seg : 0;
      out.push([lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]);
      return out;
    }
    acc += seg;
    out.push(pts[i]);
  }
  return out;
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const xh = H * XH;
  YB = H * 0.6;
  YX = YB - xh;
  YD = YB + xh * 0.61;
  r = xh / 2;
  bx = W * 0.65;
  bcy = YB - r;
  lcx = bx - 0.06 * xh;
  lcy = YB + 0.3 * xh;
  lrx = 0.4 * xh;
  lry = 0.31 * xh;
  panel = { x: bx - 260, y: YX - 120, w: 570, h: YD + 110 - (YX - 120) };

  const bowl = [];
  for (let i = 0; i <= 44; i++) {
    const a = -2.53 + (i / 44) * Math.PI * 2;
    bowl.push([bx + Math.cos(a) * r, bcy + Math.sin(a) * r]);
  }
  const ear = [
    [bx + 0.64 * r, bcy - 0.77 * r],
    [bx + 1.3 * r, YX - 0.01 * xh],
    [bx + 1.68 * r, YX + 0.06 * xh],
  ];
  const linkLoop = [
    [bx + 0.86 * r, YB - 0.16 * xh],
    [bx + 0.94 * r, YB + 0.1 * xh],
    [bx + 0.68 * r, lcy],
  ];
  for (let i = 1; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    linkLoop.push([lcx + Math.cos(a) * lrx, lcy + Math.sin(a) * lry]);
  }
  segs = [
    { pts: bowl, share: 0.42 },
    { pts: ear, share: 0.14 },
    { pts: linkLoop, share: 0.44 },
  ];

  const a0 = -2.53;
  slabs = [
    { x: bowl[0][0], y: bowl[0][1], rot: Math.atan2(Math.cos(a0), -Math.sin(a0)), len: xh * 0.34, w: xh * 0.09 },
    { x: ear[2][0], y: ear[2][1], rot: 0, len: xh * 0.36, w: xh * 0.09 },
    { x: lcx + lrx, y: lcy, rot: 0, len: xh * 0.3, w: xh * 0.09 },
  ];

  labels = [
    { text: 'x-height', x: bx - 186, y: YX - 12, dot: [bx - 150, YX] },
    { text: 'baseline', x: bx + 2 * r, y: YB - 12, dot: [bx + 2.05 * r, YB] },
    { text: 'descender', x: bx - 186, y: YD - 12, dot: [bx - 150, YD] },
    { text: 'bowl', x: bx - 186, y: bcy + 5, dot: [bx - r + 3, bcy], lead: [[bx - 150, bcy], [bx - r + 3, bcy]] },
    { text: 'ear', x: bx + 1.44 * r, y: YX - 46, dot: ear[2], lead: [[bx + 1.52 * r, YX - 40], [ear[2][0] - 2, ear[2][1] - 4]] },
    { text: 'loop', x: bx + 2.1 * r, y: lcy + 30, dot: [lcx + 0.94 * lrx, lcy + 0.42 * lry], lead: [[bx + 2.06 * r, lcy + 25], [lcx + 0.94 * lrx + 4, lcy + 0.42 * lry]] },
  ];
}

// The drafting plate: a lighter sheet on the editor's desk, with a fine dot grid and captions.
function drawPanel() {
  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fillStyle = '#35404f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 205, 230, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(16, 22, 32, 0.55)';
  for (let gx = panel.x + 24; gx < panel.x + panel.w - 12; gx += 44) {
    for (let gy = panel.y + 52; gy < panel.y + panel.h - 16; gy += 44) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }
  ctx.font = '600 12px "Inter Var"';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(205, 216, 230, 0.75)';
  ctx.fillText('SPECIMEN PLATE · SERIF g', panel.x + 26, panel.y + 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(205, 216, 230, 0.5)';
  ctx.fillText('UPRIGHT · 12 UNITS / EM', panel.x + panel.w - 26, panel.y + 34);
  ctx.textAlign = 'left';
}

function drawGuides(alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(143, 176, 234, 0.42)';
  ctx.lineWidth = 1.6;
  for (const y of [YX, YB, YD]) {
    ctx.beginPath();
    ctx.moveTo(bx - 200, y);
    ctx.lineTo(bx + 250, y);
    ctx.stroke();
  }
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = 'rgba(143, 176, 234, 0.5)';
  ctx.beginPath();
  ctx.arc(bx, bcy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(lcx, lcy, lrx, lry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(143, 176, 234, 0.55)';
  for (const [cxx, cyy] of [[bx, bcy], [lcx, lcy]]) {
    ctx.beginPath();
    ctx.moveTo(cxx - 9, cyy);
    ctx.lineTo(cxx + 9, cyy);
    ctx.moveTo(cxx, cyy - 9);
    ctx.lineTo(cxx, cyy + 9);
    ctx.stroke();
  }
  const dg = r * 1.45;
  ctx.strokeStyle = 'rgba(143, 176, 234, 0.25)';
  ctx.beginPath();
  ctx.moveTo(bx - dg, bcy - dg);
  ctx.lineTo(bx + dg, bcy + dg);
  ctx.moveTo(bx - dg, bcy + dg);
  ctx.lineTo(bx + dg, bcy - dg);
  ctx.stroke();
  ctx.restore();
}

function strokePartial(pts, frac, width, color) {
  const p = partial(pts, frac);
  if (p.length < 2) return p;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2;
    const my = (p[i][1] + p[i + 1][1]) / 2;
    ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my);
  }
  const last = p[p.length - 1];
  ctx.lineTo(last[0], last[1]);
  ctx.stroke();
  return p;
}

function drawSlab(s, k) {
  const sc = Math.max(0.01, back(k));
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.rot);
  ctx.scale(sc, sc);
  ctx.beginPath();
  ctx.roundRect(-s.len / 2, -s.w / 2, s.len, s.w, s.w * 0.3);
  ctx.fillStyle = '#ece7db';
  ctx.fill();
  ctx.restore();
}

function drawLabel(L, k) {
  const a = ease(k);
  if (a <= 0.02) return;
  const rise = (1 - a) * 8;
  ctx.globalAlpha = a;
  if (L.lead) {
    ctx.strokeStyle = 'rgba(159, 180, 212, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(L.lead[0][0], L.lead[0][1] + rise);
    ctx.lineTo(L.lead[1][0], L.lead[1][1]);
    ctx.stroke();
  }
  ctx.fillStyle = '#8fb0ea';
  ctx.beginPath();
  ctx.arc(L.dot[0], L.dot[1], 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cdd6e2';
  ctx.font = '500 15px "Inter Var"';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(L.text, L.x, L.y + rise);
  ctx.globalAlpha = 1;
}

function phaseOf(t) {
  if (t < T.skeleton[0]) return ['1', 'GUIDES'];
  if (t < T.weight[0]) return ['2', 'SKELETON'];
  if (t < T.serifs[0]) return ['3', 'WEIGHT'];
  if (t < T.labels[0]) return ['4', 'SERIFS'];
  return ['5', 'SET'];
}

function render(nowMs) {
  const t = Math.max(0, (nowMs - t0) / 1000) % LOOP;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#111419';
  ctx.fillRect(0, 0, W, H);
  const ga = 1 - norm(t, T.fade[0], T.fade[1]);
  drawPanel();

  const ghost = ease(norm(t, T.guidesIn[0], T.guidesIn[1]));
  const dim = lerp(1, 0.25, ease(norm(t, T.guidesDim[0], T.guidesDim[1])));
  drawGuides(ga * ghost * dim);

  const sk = norm(t, T.skeleton[0], T.skeleton[1]);
  const wm = norm(t, T.weight[0], T.weight[1]);
  const wt = lerp(6, WEIGHT, ease(wm));
  const col = mix([150, 178, 214], [236, 231, 219], wm);
  let acc = 0;
  let pen = null;
  for (const sg of segs) {
    const f = norm(sk, acc, acc + sg.share);
    acc += sg.share;
    if (f <= 0) continue;
    const p = strokePartial(sg.pts, f, wt, col);
    if (sk < 1 && f > 0) pen = p[p.length - 1];
  }
  if (pen) {
    ctx.globalAlpha = ga * 0.22;
    ctx.fillStyle = '#8fb0ea';
    ctx.beginPath();
    ctx.arc(pen[0], pen[1], 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = ga;
    ctx.fillStyle = '#d9e2f0';
    ctx.beginPath();
    ctx.arc(pen[0], pen[1], 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  slabs.forEach((s, i) => {
    const s0 = T.serifs[0] + i * 0.13;
    const k = norm(t, s0, s0 + 0.2);
    if (k > 0) drawSlab(s, k * ga);
  });
  labels.forEach((L, i) => {
    const l0 = T.labels[0] + i * 0.055;
    drawLabel(L, norm(t, l0, l0 + 0.22) * ga);
  });

  const [n, name] = phaseOf(t);
  const key = n + name;
  if (key !== chipKey) {
    stepEl.textContent = n;
    phEl.textContent = name;
    chipKey = key;
  }
}

document.fonts.ready.then(() => {
  t0 = performance.now();
});

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
