/**
 * Hough vote accumulator. Edge pixels on the plate cast sine curves of votes into a theta–rho
 * accumulator board beside it; where the curves pile up, peaks ignite, and the six strongest
 * lines draw back over the picture. Scroll drives the cast, the ignition and the confirmation;
 * every frame is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SEED = 7; // plate layout randomness
const WORK_W = 400; // detection raster across
const WORK_H = 250; // detection raster down
const EDGE_TARGET = 2400; // strongest edge pixels that get to vote
const THETA_BINS = 90; // accumulator resolution in theta (2 deg per bin)
const RHO_BINS = 150; // accumulator resolution in rho
const RHO_MAX = 0.72; // normalized rho half-range
const PLOT_PAD = 0.17; // plot width fraction kept clear each side, so a peak's glow stays whole
const SNAPSHOTS = 18; // cached vote states along the cast
const VOTE_SPAN = 0.52; // progress when every curve is cast
const VOTE_IDLE = 0.07; // share of curves already cast in the idle frame
const PEAK_START = 0.36; // progress the first peak ignites
const PEAK_GAP = 0.055; // progress between successive peaks, so two are lit at the mid stop
const LINE_START = 0.58; // progress the first line draws back
const LINE_GAP = 0.045; // progress between successive lines
const LINE_DUR = 0.12; // progress a line takes to draw
const LINES_SHOWN = 6; // strongest lines confirmed back onto the plate
const VOTE_ALPHA = 0.06; // ink per vote curve
const WEB_VEIL = 0.28; // navy veil that keeps the dense web from saturating
const PLATE_W = 1600; // printed plate raster across
const PLATE_H = 1000; // printed plate raster down
const PLATE_GROUND = '#efe7d8';
const BAR_FAMILIES = [
  { n: 9, ang: 68, len: 1.0, ink: '#c4501e' },
  { n: 5, ang: -27, len: 0.9, ink: '#a63e14' },
  { n: 4, ang: 6, len: 0.72, ink: '#7c2d10' },
];
const BAR_WIDTH = [13, 19]; // px range of a printed bar
const GRAIN = 4200; // speckles of print grain
// ----------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeOutBack = (t) => {
  t = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const mulberry32 = (s) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const copyEl = document.querySelector('.copy');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let plate = { x: 0, y: 0, w: 1, h: 1 };
let board = { x: 0, y: 0, w: 1, h: 1 };
let plot = { x: 0, y: 0, w: 1, h: 1 };
let lastP = 0;
let ready = false;
let edges = [];
let snaps = [];
let peaks = [];
let per = 1;
let peakCount = 0;
let doneCount = 0;

const rand = mulberry32(SEED);
let plateCanvas = null;

// The plate is a printed study of straight ink bars in three angle families, so every vote
// lands on a real straight edge and the confirmed lines sit exactly on the printed bars.
function buildPlate() {
  plateCanvas = document.createElement('canvas');
  plateCanvas.width = PLATE_W;
  plateCanvas.height = PLATE_H;
  const pc = plateCanvas.getContext('2d');
  pc.fillStyle = PLATE_GROUND;
  pc.fillRect(0, 0, PLATE_W, PLATE_H);
  pc.fillStyle = 'rgba(43, 32, 20, 0.05)';
  for (let i = 0; i < GRAIN; i++) {
    pc.fillRect(rand() * PLATE_W, rand() * PLATE_H, 2, 2);
  }
  const L = Math.hypot(PLATE_W, PLATE_H);
  const cx = PLATE_W / 2;
  const cy = PLATE_H / 2;
  for (const fam of BAR_FAMILIES) {
    const th = (fam.ang * Math.PI) / 180;
    const nx = Math.cos(th);
    const ny = Math.sin(th);
    const dx = -Math.sin(th);
    const dy = Math.cos(th);
    pc.strokeStyle = fam.ink;
    pc.lineCap = 'butt';
    for (let i = 0; i < fam.n; i++) {
      const off = (i / (fam.n - 1) - 0.5) * L * 0.62;
      pc.lineWidth = BAR_WIDTH[0] + rand() * (BAR_WIDTH[1] - BAR_WIDTH[0]);
      pc.beginPath();
      pc.moveTo(cx + nx * off - dx * L * fam.len * 0.5, cy + ny * off - dy * L * fam.len * 0.5);
      pc.lineTo(cx + nx * off + dx * L * fam.len * 0.5, cy + ny * off + dy * L * fam.len * 0.5);
      pc.stroke();
    }
  }
}

function findEdges() {
  const work = document.createElement('canvas');
  work.width = WORK_W;
  work.height = WORK_H;
  const wc = work.getContext('2d');
  wc.drawImage(plateCanvas, 0, 0, WORK_W, WORK_H);
  const d = wc.getImageData(0, 0, WORK_W, WORK_H).data;
  const n = WORK_W * WORK_H;
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    lum[i] = 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
  }
  const mag = new Float32Array(n);
  let maxMag = 0;
  for (let y = 2; y < WORK_H - 2; y++) {
    for (let x = 2; x < WORK_W - 2; x++) {
      const i = y * WORK_W + x;
      const gx =
        -lum[i - WORK_W - 1] - 2 * lum[i - 1] - lum[i + WORK_W - 1] +
        lum[i - WORK_W + 1] + 2 * lum[i + 1] + lum[i + WORK_W + 1];
      const gy =
        -lum[i - WORK_W - 1] - 2 * lum[i - WORK_W] - lum[i - WORK_W + 1] +
        lum[i + WORK_W - 1] + 2 * lum[i + WORK_W] + lum[i + WORK_W + 1];
      mag[i] = Math.hypot(gx, gy);
      if (mag[i] > maxMag) maxMag = mag[i];
    }
  }
  const CELL = 4;
  const cand = [];
  for (let cy = 2; cy < WORK_H - 2; cy += CELL) {
    for (let cx = 2; cx < WORK_W - 2; cx += CELL) {
      let bi = -1;
      let bv = 0;
      const yTop = Math.min(cy + CELL, WORK_H - 2);
      const xLeft = Math.min(cx + CELL, WORK_W - 2);
      for (let y = cy; y < yTop; y++) {
        for (let x = cx; x < xLeft; x++) {
          const v = mag[y * WORK_W + x];
          if (v > bv) {
            bv = v;
            bi = y * WORK_W + x;
          }
        }
      }
      if (bv > maxMag * 0.18) cand.push({ i: bi, v: bv });
    }
  }
  cand.sort((a, b) => b.v - a.v);
  return cand.slice(0, EDGE_TARGET).map((e) => ({
    u: (e.i % WORK_W) / WORK_W - 0.5,
    v: Math.floor(e.i / WORK_W) / WORK_H - 0.5,
  }));
}

function buildAccumulator(list) {
  const S = 320; // snapshot plot size in px
  const votes = new Float32Array(THETA_BINS * RHO_BINS);
  const acc = document.createElement('canvas');
  acc.width = S;
  acc.height = S;
  const ac = acc.getContext('2d');
  ac.fillStyle = '#10141d';
  ac.fillRect(0, 0, S, S);
  ac.globalCompositeOperation = 'lighter';
  ac.strokeStyle = `rgba(255, 176, 96, ${VOTE_ALPHA})`;
  ac.lineWidth = 1.5;
  const snapsOut = [];
  per = Math.max(1, Math.ceil(list.length / SNAPSHOTS));
  let ei = 0;
  for (let s = 0; s < SNAPSHOTS; s++) {
    const end = Math.min(list.length, (s + 1) * per);
    for (; ei < end; ei++) {
      const e = list[ei];
      ac.beginPath();
      for (let a = 0; a <= 30; a++) {
        const th = (a / 30) * Math.PI;
        const rho = e.u * Math.cos(th) + e.v * Math.sin(th);
        const x = S * PLOT_PAD + (a / 30) * S * (1 - 2 * PLOT_PAD);
        const y = (0.5 - rho / (2 * RHO_MAX)) * S;
        if (a) ac.lineTo(x, y);
        else ac.moveTo(x, y);
      }
      ac.stroke();
      for (let a = 0; a < THETA_BINS; a++) {
        const th = ((a + 0.5) / THETA_BINS) * Math.PI;
        const rho = e.u * Math.cos(th) + e.v * Math.sin(th);
        const rb = Math.round(((rho / RHO_MAX + 1) / 2) * (RHO_BINS - 1));
        if (rb >= 0 && rb < RHO_BINS) votes[a * RHO_BINS + rb] += 1;
      }
    }
    const snap = document.createElement('canvas');
    snap.width = S;
    snap.height = S;
    const sc = snap.getContext('2d');
    sc.drawImage(acc, 0, 0);
    sc.fillStyle = `rgba(16, 20, 29, ${WEB_VEIL})`;
    sc.fillRect(0, 0, S, S);
    snapsOut.push(snap);
  }
  return { snapsOut, votes };
}

const rhoAt = (f) => (f / (RHO_BINS - 1) * 2 - 1) * RHO_MAX;

function findPeaks(votes) {
  const list = [];
  for (let a = 0; a < THETA_BINS; a++) {
    for (let r = 0; r < RHO_BINS; r++) {
      const v = votes[a * RHO_BINS + r];
      if (v > 0) list.push({ a, r, v });
    }
  }
  list.sort((x, y) => y.v - x.v);
  const taken = [];
  for (const c of list) {
    if (taken.length >= LINES_SHOWN) break;
    let near = false;
    for (const t of taken) {
      let da = Math.abs(c.a - t.a);
      da = Math.min(da, THETA_BINS - da);
      if (da <= 7 && Math.abs(c.r - t.r) <= 9) {
        near = true;
        break;
      }
    }
    if (!near) taken.push(c);
  }
  const vmax = taken.length ? taken[0].v : 1;
  return taken.map((c) => {
    // refine the bin to the centroid of its neighbourhood, so the drawn line sits on the edge
    let sw = 0;
    let sa = 0;
    let sr = 0;
    for (let da = -2; da <= 2; da++) {
      for (let dr = -2; dr <= 2; dr++) {
        const aa = (c.a + da + THETA_BINS) % THETA_BINS;
        const rr = c.r + dr;
        if (rr < 0 || rr >= RHO_BINS) continue;
        const w = votes[aa * RHO_BINS + rr];
        sw += w;
        sa += w * da;
        sr += w * dr;
      }
    }
    const fa = sw ? c.a + sa / sw : c.a;
    const fr = sw ? c.r + sr / sw : c.r;
    return {
      th: ((fa + 0.5) / THETA_BINS) * Math.PI,
      rho: rhoAt(fr + 0.5),
      strength: c.v / vmax,
    };
  });
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const box = copyEl.getBoundingClientRect();
  const gap = Math.max(18, Math.round(W * 0.02));
  const top = H * 0.07;
  const bh = H * 0.86; // the board stands as tall as the plate
  const bw = clamp(W * 0.27, 300, 360); // large panel, 300-360 px wide
  board = { x: box.right + gap, y: top, w: bw, h: bh };
  plot = { x: board.x + 46, y: board.y + 34, w: board.w - 60, h: board.h - 34 - 78 };
  const left = board.x + board.w + gap;
  plate = {
    x: left,
    y: top,
    w: Math.max(80, W - left - Math.max(24, Math.round(W * 0.03))),
    h: H * 0.86,
  };
}

function drawCover(image, rect, c = ctx) {
  const s = Math.max(rect.w / image.width, rect.h / image.height);
  const dw = image.width * s;
  const dh = image.height * s;
  c.drawImage(image, rect.x + (rect.w - dw) / 2, rect.y + (rect.h - dh) / 2, dw, dh);
}

function drawPlate(P) {
  ctx.save();
  ctx.shadowColor = 'rgba(23, 35, 59, 0.3)';
  ctx.shadowBlur = Math.round(30 * (H / 720));
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(plate.x - 12, plate.y - 12, plate.w + 24, plate.h + 24);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(plate.x, plate.y, plate.w, plate.h);
  ctx.clip();
  drawCover(plateCanvas, plate);

  const s = Math.max(plate.w / WORK_W, plate.h / WORK_H);
  const dw = WORK_W * s;
  const dh = WORK_H * s;
  const ox = plate.x + (plate.w - dw) / 2;
  const oy = plate.y + (plate.h - dh) / 2;

  // the edge pixels that get to vote, revealed with the same vote fraction as the board,
  // thickening along the bars as the curves pile up, fading once the lines are confirmed
  const frac = VOTE_IDLE + (1 - VOTE_IDLE) * clamp(P / VOTE_SPAN, 0, 1);
  const idx = Math.min(SNAPSHOTS - 1, Math.floor(frac * SNAPSHOTS));
  const lit = Math.min(edges.length, (idx + 1) * per);
  const dotA = (0.38 + 0.17 * frac) * (1 - smooth((P - 0.7) / 0.2));
  if (dotA > 0.02) {
    ctx.fillStyle = `rgba(23, 35, 59, ${dotA})`;
    const rr = (1.3 + 1.3 * frac) / s;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    ctx.beginPath();
    for (let i = 0; i < lit; i++) {
      const e = edges[i];
      const x = (e.u + 0.5) * WORK_W;
      const y = (e.v + 0.5) * WORK_H;
      ctx.moveTo(x + rr, y);
      ctx.arc(x, y, rr, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  // the strongest lines draw back over the picture, traced in the page ink
  doneCount = 0;
  ctx.lineWidth = Math.max(4, plate.h * 0.008);
  ctx.strokeStyle = '#17233b';
  ctx.shadowColor = 'rgba(23, 35, 59, 0.55)';
  ctx.shadowBlur = 10;
  ctx.lineCap = 'round';
  peaks.forEach((pk, i) => {
    const q = clamp((P - (LINE_START + i * LINE_GAP)) / LINE_DUR, 0, 1);
    if (q <= 0) return;
    if (q >= 1) doneCount++;
    const c = Math.cos(pk.th);
    const sn = Math.sin(pk.th);
    const t0 = -0.75;
    const t1 = -0.75 + 1.5 * easeOutCubic(q);
    const p0 = [pk.rho * c - t0 * sn, pk.rho * sn + t0 * c];
    const p1 = [pk.rho * c - t1 * sn, pk.rho * sn + t1 * c];
    ctx.beginPath();
    ctx.moveTo(ox + (p0[0] + 0.5) * dw, oy + (p0[1] + 0.5) * dh);
    ctx.lineTo(ox + (p1[0] + 0.5) * dw, oy + (p1[1] + 0.5) * dh);
    ctx.stroke();
  });
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawBoard(P) {
  const frac = VOTE_IDLE + (1 - VOTE_IDLE) * clamp(P / VOTE_SPAN, 0, 1);
  const idx = Math.min(SNAPSHOTS - 1, Math.floor(frac * SNAPSHOTS));

  ctx.fillStyle = '#10141d';
  ctx.fillRect(board.x, board.y, board.w, board.h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(board.x + 0.5, board.y + 0.5, board.w - 1, board.h - 1);

  ctx.fillStyle = '#93a0b4';
  ctx.font = '600 11px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('ACCUMULATOR \u00b7 \u03b8 \u00d7 \u03c1', board.x + 14, board.y + 21);

  ctx.drawImage(snaps[idx], plot.x, plot.y, plot.w, plot.h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.strokeRect(plot.x + 0.5, plot.y + 0.5, plot.w - 1, plot.h - 1);

  // axes
  ctx.fillStyle = '#6f7d92';
  ctx.font = '500 10px Inter, sans-serif';
  ctx.textAlign = 'center';
  const by = plot.y + plot.h + 15;
  [[PLOT_PAD, '0\u00b0'], [0.5, '90\u00b0'], [1 - PLOT_PAD, '180\u00b0']].forEach(([f, t]) => {
    ctx.fillText(t, plot.x + f * plot.w, by);
  });
  ctx.textAlign = 'right';
  [[0.05, '+\u03c1'], [0.5, '0'], [0.95, '\u2212\u03c1']].forEach(([f, t]) => {
    ctx.fillText(t, plot.x - 8, plot.y + 4 + f * plot.h);
  });

  // peaks ignite where the votes piled up
  peakCount = 0;
  peaks.forEach((pk, i) => {
    const ign = clamp((P - (PEAK_START + i * PEAK_GAP)) / 0.1, 0, 1);
    if (ign <= 0) return;
    if (ign >= 0.5) peakCount++;
    const e = easeOutBack(ign);
    const x = plot.x + plot.w * (PLOT_PAD + (pk.th / Math.PI) * (1 - 2 * PLOT_PAD));
    const y = plot.y + (0.5 - pk.rho / (2 * RHO_MAX)) * plot.h;
    const r = (4 + 10 * pk.strength) * e;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 2.8);
    grad.addColorStop(0, `rgba(255, 248, 226, ${0.98 * ign})`);
    grad.addColorStop(0.32, `rgba(255, 176, 96, ${0.7 * ign})`);
    grad.addColorStop(1, 'rgba(255, 176, 96, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 246, 218, ${0.55 * ign})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  });

  // the panel's own stat row, under the plot
  const fy = board.y + board.h - 14;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath();
  ctx.moveTo(board.x + 10, fy - 30);
  ctx.lineTo(board.x + board.w - 10, fy - 30);
  ctx.stroke();
  const groups = [
    ['CURVES', Math.min(edges.length, (idx + 1) * per).toLocaleString('en-US')],
    ['PEAKS', String(peakCount)],
    ['LINES', `${doneCount}/${LINES_SHOWN}`],
  ];
  const colW = (board.w - 20) / 3;
  groups.forEach(([label, value], i) => {
    const gx = board.x + 10 + colW * i;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6f7d92';
    ctx.font = '600 9px Inter, sans-serif';
    ctx.fillText(label, gx, fy - 11);
    ctx.fillStyle = '#f2f5f9';
    ctx.font = '600 15px Inter, sans-serif';
    ctx.fillText(value, gx, fy + 5);
  });
}

function render(p) {
  lastP = clamp(p, 0, 1);
  ctx.fillStyle = '#e9eef3';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(23, 35, 59, 0.05)';
  ctx.lineWidth = 1;
  const gs = Math.max(28, Math.round(46 * (H / 720)));
  ctx.beginPath();
  for (let x = gs; x < W; x += gs) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
  }
  for (let y = gs; y < H; y += gs) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
  }
  ctx.stroke();

  if (ready) {
    drawPlate(lastP);
    drawBoard(lastP);
  }
}

layout();
buildPlate();
edges = findEdges();
const acc = buildAccumulator(edges);
snaps = acc.snapsOut;
peaks = findPeaks(acc.votes);
ready = true;
render(0);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  render(lastP);
});
