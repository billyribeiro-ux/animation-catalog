/**
 * Radiolaria Haeckel plate. Six silica skeletons — helmet, spoked disc, barred sphere,
 * tripod, crowned ellipsoid, rayed star — sit in a plate grid on deep indigo, drawn in fine
 * white enamel line with gold rules. The plate drifts: each figure bobs and slowly turns.
 * Mid-cycle one figure is called forward to the centre, magnified and labelled for study,
 * then it returns and the plate resets. Everything is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 13.5; // seconds: drift, detail call, hold, return
const CALL_START = 4.5; // the plate starts calling Fig. 4 forward
const CALL_END = 6.5; // Fig. 4 reaches the stage
const HOLD_END = 9.5; // the study holds until here
const BACK_END = 11.2; // Fig. 4 is seated again by here
const DETAIL_INDEX = 3;
const DETAIL = { x: 825, y: 392, s: 2.35 }; // stage centre and magnification
const GRID = [[541, 238], [825, 238], [1109, 238], [541, 520], [825, 520], [1109, 520]];
const PLATE = { x0: 392, y0: 42, x1: 1258, y1: 678 };
const GOLD = '#c8a35a';
const GOLD_HI = '#e6cd90';
const ENAMEL = '#eef0ff';
const DESIGN_W = 1280;
const DESIGN_H = 720;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const frac = (x) => x - Math.floor(x);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const viewEl = document.querySelector('[data-view]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let S = 1;

document.fonts.load('500 16px "Lora Var"').catch(() => {});
document.fonts.load('italic 400 14px "Lora Var"').catch(() => {});

const NAMES = [
  'Calocyclas serrata',
  'Actinomma asteracanthion',
  'Acanthosphaera stellata',
  'Tripocalene antennata',
  'Lithoptera fenestrata',
  'Hexaastrella hexagona',
];
const BASE_ROT = [0.5, 1.9, 3.1, 4.4, 5.6, 0.9];
const TURN = [0.09, -0.07, 0.06, -0.08, 0.07, -0.06];

// Indigo field, built once.
let bgGrad = null;
let haloGrad = null;

// Engraved stipple, drawn once to a small offscreen canvas.
const stipple = document.createElement('canvas');
stipple.width = 480;
stipple.height = 270;
{
  const sctx = stipple.getContext('2d');
  for (let i = 0; i < 2600; i++) {
    sctx.fillStyle = 'rgba(220, 225, 255, 0.05)';
    sctx.fillRect(Math.random() * 480, Math.random() * 270, 1.2, 1.2);
  }
  for (let i = 0; i < 120; i++) {
    sctx.fillStyle = 'rgba(200, 163, 90, 0.07)';
    sctx.fillRect(Math.random() * 480, Math.random() * 270, 1.2, 1.2);
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  S = Math.min(W / DESIGN_W, H / DESIGN_H);
  bgGrad = ctx.createRadialGradient(640, 360, 60, 640, 360, 820);
  bgGrad.addColorStop(0, '#252a68');
  bgGrad.addColorStop(1, '#0b0d2c');
  haloGrad = ctx.createRadialGradient(DETAIL.x, DETAIL.y, 40, DETAIL.x, DETAIL.y, 270);
  haloGrad.addColorStop(0, 'rgba(96, 106, 200, 0.3)');
  haloGrad.addColorStop(1, 'rgba(96, 106, 200, 0)');
}

function strokeCircle(r) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
}

// Six silica skeletons. Each is drawn centred on the origin, in figure units.
const FIGS = [
  // 0 — helmet
  function () {
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-30, 8);
    ctx.bezierCurveTo(-30, -34, -14, -56, 0, -56);
    ctx.bezierCurveTo(14, -56, 30, -34, 30, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-30, 8);
    ctx.lineTo(-48, 22);
    ctx.quadraticCurveTo(0, 36, 48, 22);
    ctx.lineTo(30, 8);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(0, -56 + Math.abs(k) * 3);
      ctx.quadraticCurveTo(k * 16, -20, k * 13, 10);
      ctx.stroke();
    }
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -30, 17, 5, 0, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -12, 26, 6, 0, 0, Math.PI);
    ctx.stroke();
    ctx.lineWidth = 1.7;
    const feet = [[-34, 22, -40, 44], [0, 31, 0, 50], [34, 22, 40, 44]];
    for (const [x0, y0, x1, y1] of feet) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2, y0 + 6, x1, y1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x1, y1 + 2, 2.4, 0, TAU);
      ctx.stroke();
    }
    const horns = [[-9, -70], [9, -70]];
    for (const [x, y] of horns) {
      ctx.beginPath();
      ctx.moveTo(0, -54);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 2, 2, 0, TAU);
      ctx.fillStyle = ENAMEL;
      ctx.fill();
    }
  },
  // 1 — spoked disc
  function () {
    ctx.lineWidth = 1.7;
    strokeCircle(88);
    strokeCircle(64);
    strokeCircle(42);
    strokeCircle(20);
    ctx.lineWidth = 1.2;
    const N = 18;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.lineTo(Math.cos(a) * 88, Math.sin(a) * 88);
      ctx.stroke();
      const ta = a + TAU / (N * 2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ta) * 88, Math.sin(ta) * 88);
      ctx.lineTo(Math.cos(ta) * 97, Math.sin(ta) * 97);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 92, Math.sin(a) * 92, 2, 0, TAU);
      ctx.fillStyle = ENAMEL;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, TAU);
    ctx.stroke();
  },
  // 2 — barred sphere
  function () {
    ctx.lineWidth = 1.8;
    strokeCircle(60);
    ctx.lineWidth = 1.2;
    for (const k of [0.38, 0.72]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 60 * k, 60, 0, 0, TAU);
      ctx.stroke();
    }
    for (const k of [0.45, 0.8]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 60, 60 * k, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.35;
      const c = Math.cos(a);
      const s = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(c * 60, s * 60);
      ctx.lineTo(c * 88, s * 88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c * 91, s * 91, 3, 0, TAU);
      ctx.fillStyle = ENAMEL;
      ctx.fill();
    }
  },
  // 3 — tripod
  function () {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-26, -24);
    ctx.bezierCurveTo(-26, -58, -12, -66, 0, -66);
    ctx.bezierCurveTo(12, -66, 26, -58, 26, -24);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -44, 15, 4, 0, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -32, 21, 5, 0, 0, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -28, 7, 3.4, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -6, 46, 13, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    const legs = [[-34, -8, -56, 58], [0, 7, 0, 66], [34, -8, 56, 58]];
    for (const [x0, y0, x1, y1] of legs) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x1 * 0.75, (y0 + y1) / 2 + 6, x1, y1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x1, y1 + 3, 3, 0, TAU);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, -66);
    ctx.lineTo(0, -82);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -85, 2.4, 0, TAU);
    ctx.fillStyle = ENAMEL;
    ctx.fill();
  },
  // 4 — crowned ellipsoid
  function () {
    ctx.save();
    ctx.rotate(-0.16);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 70, 40, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 50, 25, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 13, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 70, 12, 0, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 1.8;
    for (const end of [-96, 96]) {
      ctx.beginPath();
      ctx.moveTo(Math.sign(end) * 70, 0);
      ctx.lineTo(end, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(end + Math.sign(end) * 3, 0, 3, 0, TAU);
      ctx.fillStyle = ENAMEL;
      ctx.fill();
    }
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.3;
      const c = Math.cos(a) * 70;
      const s = Math.sin(a) * 40;
      ctx.beginPath();
      ctx.moveTo(c, s);
      ctx.lineTo(c + Math.cos(a) * 14, s + Math.sin(a) * 10);
      ctx.stroke();
    }
    ctx.restore();
  },
  // 5 — rayed star
  function () {
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * TAU + TAU / 12;
      const x = Math.cos(a) * 26;
      const y = Math.sin(a) * 26;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.75;
    strokeCircle(50);
    strokeCircle(74);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(c * 26, s * 26);
      ctx.lineTo(c * 88, s * 88);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      for (const r of [46, 66]) {
        for (const off of [-0.45, 0.45]) {
          const ba = a + off;
          ctx.beginPath();
          ctx.moveTo(c * r, s * r);
          ctx.lineTo(Math.cos(ba) * (r + 16), Math.sin(ba) * (r + 16));
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.arc(c * 92, s * 92, 2.6, 0, TAU);
      ctx.fillStyle = ENAMEL;
      ctx.fill();
    }
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, TAU);
    ctx.stroke();
  },
];

function detailP(t) {
  if (t < CALL_START) return 0;
  if (t < CALL_END) return smooth((t - CALL_START) / (CALL_END - CALL_START));
  if (t < HOLD_END) return 1;
  if (t < BACK_END) return 1 - smooth((t - HOLD_END) / (BACK_END - HOLD_END));
  return 0;
}

function drawPlateChrome() {
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(PLATE.x0, PLATE.y0, PLATE.x1 - PLATE.x0, PLATE.y1 - PLATE.y0);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  ctx.strokeRect(PLATE.x0 + 7, PLATE.y0 + 7, PLATE.x1 - PLATE.x0 - 14, PLATE.y1 - PLATE.y0 - 14);
  ctx.globalAlpha = 1;
  const corners = [[PLATE.x0, PLATE.y0], [PLATE.x1, PLATE.y0], [PLATE.x0, PLATE.y1], [PLATE.x1, PLATE.y1]];
  for (const [x, y] of corners) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = GOLD;
    ctx.fillRect(-4.5, -4.5, 9, 9);
    ctx.restore();
  }
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.font = '500 15px "Lora Var", serif';
  ctx.fillText('S T R A H L E N T I E R C H E N', (PLATE.x0 + PLATE.x1) / 2, 82);
  ctx.font = '500 12px "Lora Var", serif';
  ctx.textAlign = 'right';
  ctx.globalAlpha = 0.8;
  ctx.fillText('TAF. XI', PLATE.x1 - 16, PLATE.y1 - 14);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawLabel(i, cx, cy, alpha) {
  ctx.textAlign = 'left';
  ctx.font = '500 16px "Lora Var", serif';
  const num = 'Fig. ' + (i + 1) + '.';
  const w1 = ctx.measureText(num).width;
  ctx.font = 'italic 400 14px "Lora Var", serif';
  const w2 = ctx.measureText(NAMES[i]).width;
  const x0 = cx - (w1 + 10 + w2) / 2;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = GOLD;
  ctx.font = '500 16px "Lora Var", serif';
  ctx.fillText(num, x0, cy);
  ctx.fillStyle = 'rgba(217, 221, 184, 0.9)';
  ctx.font = 'italic 400 14px "Lora Var", serif';
  ctx.fillText(NAMES[i], x0 + w1 + 10, cy);
  ctx.globalAlpha = 1;
}

function drawBrackets(alpha) {
  const x0 = DETAIL.x - 250;
  const x1 = DETAIL.x + 250;
  const y0 = DETAIL.y - 250;
  const y1 = DETAIL.y + 250;
  const A = 26;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  const cs = [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]];
  for (const [x, y, sx, sy] of cs) {
    ctx.beginPath();
    ctx.moveTo(x + sx * A, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * A);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawScaleBar(alpha) {
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(DETAIL.x + 265, 620);
  ctx.lineTo(DETAIL.x + 353, 620);
  ctx.moveTo(DETAIL.x + 265, 614);
  ctx.lineTo(DETAIL.x + 265, 626);
  ctx.moveTo(DETAIL.x + 353, 614);
  ctx.lineTo(DETAIL.x + 353, 626);
  ctx.stroke();
  ctx.fillStyle = GOLD_HI;
  ctx.font = '500 13px "Lora Var", serif';
  ctx.textAlign = 'center';
  ctx.fillText('× 2.4', DETAIL.x + 309, 606);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

let lastView = '';
function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const D = detailP(t);
  const dim = 1 - 0.84 * D;

  const view = D < 0.03 ? 'Plate · drift' : D > 0.97 ? 'Detail · Fig. 4' : 'Calling Fig. 4 ···';
  if (view !== lastView) { lastView = view; viewEl.textContent = view; }

  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(S, S);
  ctx.translate(-DESIGN_W / 2, -DESIGN_H / 2);

  ctx.fillStyle = bgGrad;
  ctx.fillRect(-60, -60, DESIGN_W + 120, DESIGN_H + 120);
  ctx.globalAlpha = 0.45;
  ctx.drawImage(stipple, 0, 0, DESIGN_W, DESIGN_H);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(38, 44, 108, 0.35)';
  ctx.fillRect(PLATE.x0 - 10, PLATE.y0 - 10, PLATE.x1 - PLATE.x0 + 20, PLATE.y1 - PLATE.y0 + 20);

  drawPlateChrome();

  // Stage halo behind the enlarged study.
  if (D > 0.02) {
    ctx.globalAlpha = D;
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(DETAIL.x, DETAIL.y, 260, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // The six figures.
  for (let i = 0; i < 6; i++) {
    const mine = i === DETAIL_INDEX;
    const p = mine ? D : 0;
    const bob = 1 - p;
    const cx = lerp(GRID[i][0], DETAIL.x, p);
    const cy = lerp(GRID[i][1], DETAIL.y, p);
    const sc = mine ? lerp(1, DETAIL.s, p) : 1;
    // The enlarged figure rights itself toward its upright pose for study, and keeps a slow
    // turn while it drifts on the grid.
    const drift = BASE_ROT[i] + t * TURN[i];
    const w = drift - Math.PI * 2 * Math.round(drift / (Math.PI * 2));
    const rot = mine
      ? lerp(drift, drift - w, smooth(p)) + Math.sin(t * 0.9) * 0.07 * D
      : drift;
    const dx = Math.sin(t * 0.5 + i * 2.1) * 7 * bob;
    const dy = Math.cos(t * 0.43 + i * 1.4) * 6 * bob;
    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.globalAlpha = mine ? 1 : dim;
    ctx.strokeStyle = ENAMEL;
    FIGS[i]();
    ctx.restore();
    drawLabel(i, GRID[i][0], GRID[i][1] + 122, mine ? 1 - D : dim);
  }
  ctx.globalAlpha = 1;

  // Detail chrome: corner brackets, scale bar, figure caption.
  if (D > 0.02) {
    drawBrackets(D);
    drawScaleBar(D);
    ctx.globalAlpha = D;
    ctx.textAlign = 'left';
    ctx.font = '500 20px "Lora Var", serif';
    const num = 'Fig. 4.';
    const w1 = ctx.measureText(num).width;
    ctx.font = 'italic 400 17px "Lora Var", serif';
    const w2 = ctx.measureText(NAMES[3]).width;
    const x0 = DETAIL.x - (w1 + 10 + w2) / 2;
    ctx.fillStyle = GOLD_HI;
    ctx.font = '500 20px "Lora Var", serif';
    ctx.fillText(num, x0, 652);
    ctx.fillStyle = 'rgba(228, 232, 200, 0.92)';
    ctx.font = 'italic 400 17px "Lora Var", serif';
    ctx.fillText(NAMES[3], x0 + w1 + 10, 652);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
layout();
render(0);
requestAnimationFrame(frame);
new ResizeObserver(layout).observe(hero);
