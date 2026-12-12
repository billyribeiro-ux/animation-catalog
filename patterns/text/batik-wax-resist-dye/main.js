/**
 * Batik wax-resist reveal, drawn on canvas as a pure function of scroll progress.
 *
 * Phase 1 (tulis): a tjanting travels the stroke skeleton of the word INDIGO, laying wax.
 * The word starts part-written so the first frame is already a composed picture. Phase 2
 * (celup): an indigo flood rises behind the wax — the strokes are painted after the flood,
 * so they resist it exactly the way wax does. Phase 3 (retak): a seeded web of hairline
 * cracks veils the dyed ground and the word sets, white on deep blue. Cracks are painted
 * beneath the word, so no vein ever crosses a letter.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WRITE_END = 0.34; // scroll progress by which the wax word is fully written
const FLOOD_T = [0.36, 0.6]; // scroll window of the indigo flood
const CRACKLE_T = [0.6, 0.86]; // scroll window of the wax crackle
const WORD = ['I', 'N', 'D', 'I', 'G', 'O'];
const SPACING = 16; // letter gap, letter units
const STROKE_U = 6; // wax stroke weight, letter units
const WOBBLE_U = 1.1; // hand-drawn wobble, letter units
const WAX = '#f4e9c9';
const WAX_RIM = 'rgba(84, 56, 24, 0.55)';
const CLOTH = '#e9d7b0';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const mulberry32 = (seed) => {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Letter skeletons in units (cap height 0..100, y down). Two cubics make a bowl or a C-curve.
const DEFS = {
  I: { w: 12, strokes: [{ line: [[6, 4], [6, 96]] }] },
  N: {
    w: 60,
    strokes: [
      { line: [[5, 96], [5, 4]] },
      { line: [[5, 4], [55, 96]] },
      { line: [[55, 96], [55, 4]] },
    ],
  },
  D: {
    w: 60,
    strokes: [
      { line: [[6, 4], [6, 96]] },
      { cubic: [[6, 4], [42, 4], [56, 16], [56, 50]] },
      { cubic: [[56, 50], [56, 84], [42, 96], [6, 96]] },
    ],
  },
  G: {
    w: 64,
    strokes: [
      { cubic: [[62, 14], [38, 2], [8, 12], [8, 50]] },
      { cubic: [[8, 50], [8, 88], [38, 98], [62, 84]] },
      { line: [[62, 52], [34, 52]] },
    ],
  },
  O: { w: 66, strokes: [{ ell: [33, 50, 31, 46] }] },
};

const sampleLine = (a, b, n = 8) => {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  return pts;
};
const sampleCubic = (p0, c1, c2, p1, n = 28) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0],
      u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1],
    ]);
  }
  return pts;
};
const sampleEll = (cx, cy, rx, ry, n = 72) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const th = -Math.PI / 2 + (Math.PI * 2 * i) / n;
    pts.push([cx + rx * Math.cos(th), cy + ry * Math.sin(th)]);
  }
  return pts;
};

// Build the unit-space skeleton with a seeded hand-drawn wobble, then cumulative lengths.
const unitStrokes = [];
let cursor = 0;
{
  const rand = mulberry32(7);
  for (const ch of WORD) {
    const def = DEFS[ch];
    for (const s of def.strokes) {
      let pts;
      if (s.line) pts = sampleLine(s.line[0], s.line[1]);
      else if (s.cubic) pts = sampleCubic(...s.cubic);
      else pts = sampleEll(...s.ell);
      const wob = pts.map((p, i) => {
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const dx = next[0] - prev[0];
        const dy = next[1] - prev[1];
        const len = Math.max(0.001, Math.hypot(dx, dy));
        const k = (rand() - 0.5) * 2 * WOBBLE_U;
        return [cursor + p[0] + (-dy / len) * k, p[1] + (dx / len) * k];
      });
      unitStrokes.push(wob);
    }
    cursor += def.w + SPACING;
  }
}
const TOTAL_U = cursor - SPACING;

const cumOf = (pts) => {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return cum;
};
const unitCum = unitStrokes.map(cumOf);
const unitLens = unitCum.map((c) => c[c.length - 1]);
const unitStarts = [];
let acc = 0;
for (const len of unitLens) {
  unitStarts.push(acc);
  acc += len;
}
const TOTAL_LEN = acc;
// Warm start: the pen sits where "IND" is done (strokes 0..6), at the second I.
const F0 = unitStarts[7] / TOTAL_LEN;

let W = 1;
let H = 1;
let S = 3;
let x0 = 0;
let y0 = 0;
let strokesPx = [];
let clothCanvas = null;
let veins = [];
let currentP = 0;

const noiseImg = new Image();
noiseImg.src = '/assets/noise.png';
noiseImg.onload = () => {
  buildCloth();
  draw(currentP);
};

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wordW = Math.min(W * 0.86, 1080);
  S = wordW / TOTAL_U;
  x0 = (W - TOTAL_U * S) / 2;
  const capH = 100 * S;
  y0 = Math.max(80, H * 0.34 - capH / 2); // keep the word clear of the caption card below
  strokesPx = unitStrokes.map((pts) => pts.map((p) => [x0 + p[0] * S, y0 + p[1] * S]));
  strokesPx = strokesPx.map((pts, i) => {
    const cum = unitCum[i].map((c) => c * S);
    return { pts, cum, len: cum[cum.length - 1] };
  });
  buildCloth();
  buildVeins();
}

function buildCloth() {
  clothCanvas = document.createElement('canvas');
  clothCanvas.width = Math.round(W);
  clothCanvas.height = Math.round(H);
  const c = clothCanvas.getContext('2d');
  c.fillStyle = CLOTH;
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(120, 90, 50, 0.05)';
  for (let x = 0; x < W; x += 3) c.fillRect(x, 0, 1, H);
  c.fillStyle = 'rgba(255, 248, 228, 0.06)';
  for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 1);
  if (noiseImg.complete && noiseImg.naturalWidth) {
    c.globalAlpha = 0.08;
    c.globalCompositeOperation = 'multiply';
    c.drawImage(noiseImg, 0, 0, noiseImg.naturalWidth, noiseImg.naturalHeight, 0, 0, W, H);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }
  const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(96, 66, 30, 0)');
  vg.addColorStop(1, 'rgba(70, 45, 18, 0.2)');
  c.fillStyle = vg;
  c.fillRect(0, 0, W, H);
}

function buildVeins() {
  const rand = mulberry32(20261212);
  veins = [];
  for (let v = 0; v < 26; v++) {
    const pts = [[rand() * W, rand() * H]];
    let ang = rand() * Math.PI * 2;
    const segs = 7 + Math.floor(rand() * 6);
    for (let s = 0; s < segs; s++) {
      ang += (rand() - 0.5) * 1.5;
      const len = 26 + rand() * 60;
      const last = pts[pts.length - 1];
      pts.push([last[0] + Math.cos(ang) * len, last[1] + Math.sin(ang) * len]);
    }
    veins.push({ pts, light: v % 4 === 0 });
  }
}

function pathPartial(st, up) {
  const pts = st.pts;
  const cum = st.cum;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    if (cum[i] <= up) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    } else {
      const t = (up - cum[i - 1]) / Math.max(0.001, cum[i] - cum[i - 1]);
      ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t);
      return;
    }
  }
}

function pointAt(len) {
  for (let i = 0; i < strokesPx.length; i++) {
    const st = strokesPx[i];
    if (len <= unitStarts[i] * S + st.len || i === strokesPx.length - 1) {
      const up = Math.max(0, Math.min(st.len, len - unitStarts[i] * S));
      const pts = st.pts;
      const cum = st.cum;
      for (let j = 1; j < pts.length; j++) {
        if (cum[j] >= up) {
          const t = (up - cum[j - 1]) / Math.max(0.001, cum[j] - cum[j - 1]);
          return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t];
        }
      }
      return pts[pts.length - 1];
    }
  }
  return [x0, y0];
}

function drawWord(f) {
  const target = f * TOTAL_LEN * S;
  const parts = [];
  for (let i = 0; i < strokesPx.length; i++) {
    const st = strokesPx[i];
    if (unitStarts[i] * S >= target) break;
    parts.push({ st, up: Math.min(st.len, target - unitStarts[i] * S) });
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = WAX_RIM;
  ctx.lineWidth = STROKE_U * S + 3;
  for (const { st, up } of parts) {
    pathPartial(st, up);
    ctx.stroke();
  }
  ctx.strokeStyle = WAX;
  ctx.lineWidth = STROKE_U * S;
  for (const { st, up } of parts) {
    pathPartial(st, up);
    ctx.stroke();
  }
  for (const { st } of parts) {
    ctx.fillStyle = WAX_RIM;
    ctx.beginPath();
    ctx.arc(st.pts[0][0], st.pts[0][1], STROKE_U * S * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = WAX;
    ctx.beginPath();
    ctx.arc(st.pts[0][0], st.pts[0][1], STROKE_U * S * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPen(f, alpha) {
  const tip = pointAt(f * TOTAL_LEN * S);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(tip[0], tip[1]);
  ctx.rotate(-0.55);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a5a26';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(16, -12);
  ctx.lineTo(54, -48);
  ctx.stroke();
  ctx.strokeStyle = '#b97a33';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(10, -7);
  ctx.lineTo(1, -0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(16, -12, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = '#b97a33';
  ctx.fill();
  ctx.strokeStyle = '#7c4a18';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = WAX;
  ctx.beginPath();
  ctx.arc(0.5, 1.5, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function draw(p) {
  ctx.clearRect(0, 0, W, H);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.drawImage(clothCanvas, 0, 0, W, H);

  const floodP = p < FLOOD_T[0] ? 0 : p > FLOOD_T[1] ? 1 : smooth((p - FLOOD_T[0]) / (FLOOD_T[1] - FLOOD_T[0]));
  if (floodP > 0) {
    const level = H + 80 - (H + 160) * floodP;
    const wave = (x) => level + Math.sin(x * 0.011 + 1.7) * 13 + Math.sin(x * 0.027 + 0.6) * 6;
    ctx.beginPath();
    ctx.moveTo(0, H + 4);
    ctx.lineTo(0, wave(0));
    for (let x = 24; x <= W + 24; x += 24) ctx.lineTo(Math.min(x, W), wave(Math.min(x, W)));
    ctx.lineTo(W, H + 4);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, level, 0, H);
    grad.addColorStop(0, '#33479e');
    grad.addColorStop(0.25, '#22347a');
    grad.addColorStop(1, '#111b47');
    ctx.fillStyle = grad;
    ctx.fill();
    if (floodP < 0.995) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - floodP) * 3);
      ctx.strokeStyle = 'rgba(163, 180, 235, 0.6)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, wave(0));
      for (let x = 24; x <= W + 24; x += 24) ctx.lineTo(Math.min(x, W), wave(Math.min(x, W)));
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.13;
    ctx.globalCompositeOperation = 'multiply';
    if (noiseImg.complete && noiseImg.naturalWidth) {
      ctx.drawImage(noiseImg, 0, 0, noiseImg.naturalWidth, noiseImg.naturalHeight, 0, 0, W, H);
    }
    ctx.restore();
  }

  const crackleP = p < CRACKLE_T[0] ? 0 : smooth((p - CRACKLE_T[0]) / (CRACKLE_T[1] - CRACKLE_T[0]));
  if (crackleP > 0) {
    ctx.save();
    for (const vein of veins) {
      ctx.globalAlpha = crackleP * (vein.light ? 0.5 : 0.8);
      ctx.strokeStyle = vein.light ? 'rgba(96, 116, 186, 0.7)' : 'rgba(8, 13, 38, 0.85)';
      ctx.lineWidth = vein.light ? 0.9 : 1.4;
      ctx.beginPath();
      ctx.moveTo(vein.pts[0][0], vein.pts[0][1]);
      for (let i = 1; i < vein.pts.length; i++) ctx.lineTo(vein.pts[i][0], vein.pts[i][1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  const writeP = clamp01(p / WRITE_END);
  const f = F0 + (1 - F0) * writeP;
  drawWord(f);

  const penA = p < 0.36 ? 1 : p > 0.44 ? 0 : 1 - (p - 0.36) / 0.08;
  if (penA > 0) drawPen(f, penA);

  ctx.strokeStyle = 'rgba(96, 70, 34, 0.5)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 8]);
  ctx.strokeRect(11, 11, W - 22, H - 22);
  ctx.setLineDash([]);
}

function setProgress(p) {
  currentP = clamp01(p);
  draw(currentP);
  const label =
    currentP < FLOOD_T[0]
      ? '01 · Tulis — laying the wax line'
      : currentP < CRACKLE_T[0] + 0.01
        ? '02 · Celup — the indigo flood'
        : '03 · Retak — the crackle sets';
  if (phaseEl.textContent !== label) phaseEl.textContent = label;
}

layout();
setProgress(0);

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    setProgress(self.progress);
  },
});

window.addEventListener('resize', () => {
  layout();
  setProgress(currentP);
});
new ResizeObserver(() => {
  layout();
  setProgress(currentP);
}).observe(stage);
