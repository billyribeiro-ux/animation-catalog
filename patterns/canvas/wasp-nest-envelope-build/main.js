/**
 * Paper-wasp nest build on canvas 2D. A single loop clock drives the queen through the whole
 * construction: she chews grey pulp from a weathered fence rail, runs a paper stalk down from
 * the beam, stacks twenty-six hexagonal cells (laying the first eggs), then wraps the comb in
 * four overlapping grey shells and settles at the finished entrance. Everything is a pure
 * function of the loop time in a fixed 1280x720 design space, cover-fitted to the window.
 * The whole plate is magnified about the point where the stalk meets the top rail — close
 * while the queen works her first stalk, easing out as the comb grows, and at a full view
 * once the dome is finished — so the subject reads large while the copy keeps clear wall.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 16.6; // seconds in one build cycle
const T_STALK_END = 4.4; // when the entrance stalk reaches full length
const T_COMB_START = 4.6; // first cell goes down
const CELL_STEP = 0.168; // seconds between one cell and the next
const T_COMB_END = 9.0; // comb finished (26 cells)
const STALK_LEN = 122; // full stalk length in design px
const NEST_X = 680; // centre line of stalk, comb and dome
const TIERS = [
  { top: 250, bottom: 352, hw: 150, tone: '#b9b1a1', g0: 9.6, g1: 10.4 },
  { top: 298, bottom: 428, hw: 184, tone: '#a89f8f', g0: 10.3, g1: 11.1 },
  { top: 388, bottom: 488, hw: 196, tone: '#b3aa99', g0: 11.0, g1: 11.8 },
  { top: 458, bottom: 556, hw: 200, tone: '#9c9383', g0: 11.7, g1: 12.5 },
];
const TIER_EDGES = [[834, 318], [866, 386], [878, 448], [882, 514]];
const ROWS = [2, 3, 4, 5, 5, 4, 3];
const TONES = ['#c2bbab', '#b3ab9b', '#cbc0ae'];
// ---------------------------------------------------------------------------------------------

function seg(t, a, b) {
  const f = (t - a) / (b - a);
  return f < 0 ? 0 : f > 1 ? 1 : f;
}
function ease(f) {
  return f * f * (3 - 2 * f);
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function line(x0, y0, x1, y1) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}
function hexPath(cx, cy, R) {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const px = cx + Math.cos(a) * R;
    const py = cy + Math.sin(a) * R;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

const CELLS = [];
{
  let k = 0;
  for (let r = 0; r < ROWS.length; r++) {
    const n = ROWS[r];
    for (let i = 0; i < n; i++) {
      CELLS.push({
        x: NEST_X + (i - (n - 1) / 2) * 41 + (r % 2 ? 18 : 0),
        y: 276 + r * 30,
        start: T_COMB_START + k * CELL_STEP,
        tone: TONES[k % 3],
      });
      k++;
    }
  }
}
const EGGS = [
  { i: 5, at: 6.6 },
  { i: 12, at: 7.05 },
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chips = {
  stage: document.querySelector('[data-stage]'),
  cells: document.querySelector('[data-cells]'),
  shells: document.querySelector('[data-shells]'),
};
const chipCache = {};
function setChip(el, key, text) {
  if (chipCache[key] !== text) {
    chipCache[key] = text;
    el.textContent = text;
  }
}

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let K = 1;
let OX = 0;
let OY = 0;
function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  K = Math.max(W / 1280, H / 720);
  OX = (W - 1280 * K) / 2;
  OY = (H - 720 * K) / 2;
}
new ResizeObserver(layout).observe(hero);
layout();

const floorGrad = ctx.createLinearGradient(0, 460, 0, 724);
floorGrad.addColorStop(0, 'rgba(150,138,114,0)');
floorGrad.addColorStop(1, 'rgba(150,138,114,0.26)');

function drawBeam() {
  ctx.fillStyle = '#69523a';
  ctx.fillRect(0, 84, 1280, 66);
  ctx.fillStyle = '#7e694e';
  ctx.fillRect(0, 84, 1280, 10);
  ctx.fillStyle = 'rgba(46,32,16,0.35)';
  ctx.fillRect(0, 142, 1280, 8);
  ctx.strokeStyle = 'rgba(52,36,18,0.4)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const y = 100 + i * 11;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 1280; x += 64) ctx.lineTo(x, y + Math.sin(x * 0.013 + i * 2.1) * 2.2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(40,30,16,0.6)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(140 + i * 200, 117, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(46,36,20,0.16)';
  ctx.fillRect(0, 150, 1280, 16);
  ctx.lineWidth = 2;
}

function drawPlank() {
  ctx.fillStyle = '#8a7660';
  ctx.fillRect(936, 528, 344, 70);
  ctx.fillStyle = '#98826a';
  ctx.fillRect(936, 528, 344, 8);
  ctx.strokeStyle = 'rgba(64,50,32,0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) line(936, 548 + i * 13, 1280, 550 + i * 13);
  ctx.fillStyle = '#c8b694';
  ctx.beginPath();
  ctx.ellipse(1042, 528, 27, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,92,60,0.6)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 7; i++) {
    const a = -0.5 + i * 0.22;
    line(1042, 528, 1042 + Math.cos(a) * 22, 528 + Math.sin(a) * 7);
  }
  ctx.fillStyle = '#8d8270';
  ctx.beginPath();
  ctx.ellipse(1026, 523, 15, 7, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1044, 521, 10, 5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
}

function drawStalk(t) {
  const len = STALK_LEN * seg(t, 0.5, T_STALK_END);
  if (len <= 0) return;
  ctx.strokeStyle = '#b1a898';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(NEST_X, 150);
  ctx.quadraticCurveTo(NEST_X + 6, 150 + len * 0.5, NEST_X, 150 + len);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(96,86,70,0.5)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 4; i++) {
    const y = 150 + (len * i) / 5;
    line(NEST_X - 4, y, NEST_X + 6, y + 2);
  }
  if (t < T_STALK_END) {
    ctx.fillStyle = '#c0b7a5';
    ctx.beginPath();
    ctx.ellipse(NEST_X, 150 + len, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 2;
}

function drawEggs(t) {
  for (const E of EGGS) {
    if (t < E.at) continue;
    const C = CELLS[E.i];
    const g = Math.min(1, (t - E.at) / 0.3);
    const y = C.y - 10 + 10 * g;
    ctx.fillStyle = '#f1ecdf';
    ctx.beginPath();
    ctx.ellipse(C.x, y, 4, 7.5, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,105,80,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(C.x, y, 4, 7.5, 0.08, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
}

function drawComb(t) {
  for (let i = 0; i < CELLS.length; i++) {
    const C = CELLS[i];
    if (t < C.start) continue;
    const g = Math.min(1, (t - C.start) / 0.26);
    const e = g * (2 - g);
    const R = 20 * (0.6 + 0.4 * e);
    ctx.globalAlpha = Math.min(1, 0.3 + e);
    ctx.fillStyle = C.tone;
    hexPath(C.x, C.y, R);
    ctx.fill();
    ctx.fillStyle = 'rgba(64,54,40,0.4)';
    hexPath(C.x, C.y, Math.max(4, R - 6));
    ctx.fill();
    ctx.strokeStyle = '#d9d2c2';
    ctx.lineWidth = 3;
    hexPath(C.x, C.y, 20);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  drawEggs(t);
}

function tierPath(top, bot, hw) {
  ctx.beginPath();
  ctx.moveTo(NEST_X - hw, bot);
  ctx.bezierCurveTo(NEST_X - hw, top + 26, NEST_X - hw * 0.55, top, NEST_X, top);
  ctx.bezierCurveTo(NEST_X + hw * 0.55, top, NEST_X + hw, top + 26, NEST_X + hw, bot);
  ctx.quadraticCurveTo(NEST_X, bot + 12, NEST_X - hw, bot);
  ctx.closePath();
}

function drawTiers(t) {
  for (let i = 0; i < TIERS.length; i++) {
    const T = TIERS[i];
    const g = seg(t, T.g0, T.g1);
    if (g <= 0) continue;
    const e = ease(g);
    const bot = T.top + (T.bottom - T.top) * e;
    const hw = T.hw * (0.82 + 0.18 * e);
    ctx.fillStyle = T.tone;
    tierPath(T.top, bot, hw);
    ctx.fill();
    ctx.save();
    tierPath(T.top, bot, hw);
    ctx.clip();
    ctx.strokeStyle = 'rgba(78,66,50,0.28)';
    ctx.lineWidth = 2;
    for (let s = 0; s < 3; s++) {
      const y = T.top + 22 + s * 26 + (bot - T.top) * 0.12;
      if (y > bot - 6) break;
      ctx.beginPath();
      ctx.moveTo(NEST_X - hw, y);
      ctx.bezierCurveTo(NEST_X - hw * 0.4, y - 4, NEST_X + hw * 0.4, y + 4, NEST_X + hw, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(60,52,40,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(NEST_X - hw, bot);
    ctx.quadraticCurveTo(NEST_X, bot + 10, NEST_X + hw, bot);
    ctx.stroke();
    ctx.restore();
  }
  if (t >= TIERS[3].g1 - 0.05) {
    ctx.fillStyle = '#332b22';
    ctx.beginPath();
    ctx.ellipse(NEST_X, 528, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#847a6a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(NEST_X, 528, 24, 15, 0, Math.PI * 0.05, Math.PI * 0.95);
    ctx.stroke();
    ctx.fillStyle = '#211b14';
    ctx.beginPath();
    ctx.ellipse(NEST_X, 530, 17, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 2;
}

function queenPos(t) {
  if (t < 0.5) return { x: 1058, y: 514, face: -1, fly: false };
  if (t < 0.95) {
    const s = ease(seg(t, 0.5, 0.95));
    return {
      x: 1058 + (NEST_X + 12 - 1058) * s,
      y: 514 + (180 - 514) * s - Math.sin(Math.PI * s) * 46,
      face: -1,
      fly: true,
    };
  }
  if (t < T_STALK_END) {
    const tip = 150 + STALK_LEN * seg(t, 0.5, T_STALK_END);
    return { x: NEST_X + 12, y: tip + 16, face: 1, fly: false };
  }
  if (t < T_COMB_END) {
    const raw = (t - T_COMB_START) / CELL_STEP;
    const k = Math.max(0, Math.min(CELLS.length - 1, Math.floor(raw)));
    const f = Math.max(0, Math.min(1, raw - k));
    const from = k === 0 ? [NEST_X + 12, 150 + STALK_LEN + 16] : [CELLS[k - 1].x, CELLS[k - 1].y + 6];
    const to = [CELLS[k].x, CELLS[k].y + 6];
    const e = ease(f);
    return {
      x: from[0] + (to[0] - from[0]) * e,
      y: from[1] + (to[1] - from[1]) * e,
      face: to[0] >= from[0] ? 1 : -1,
      fly: false,
    };
  }
  if (t < 9.7) {
    const s = ease(seg(t, 9.0, 9.7));
    const last = CELLS[CELLS.length - 1];
    return {
      x: last.x + (TIER_EDGES[0][0] - last.x) * s,
      y: last.y + 6 + (TIER_EDGES[0][1] - last.y - 6) * s - Math.sin(Math.PI * s) * 30,
      face: 1,
      fly: true,
    };
  }
  if (t < 12.5) {
    const idx = t < 10.3 ? 0 : t < 11.0 ? 1 : t < 11.7 ? 2 : 3;
    return { x: TIER_EDGES[idx][0], y: TIER_EDGES[idx][1], face: -1, fly: false };
  }
  if (t < 12.9) {
    const s = ease(seg(t, 12.5, 12.9));
    return {
      x: TIER_EDGES[3][0] + (NEST_X + 28 - TIER_EDGES[3][0]) * s,
      y: TIER_EDGES[3][1] + (534 - TIER_EDGES[3][1]) * s - Math.sin(Math.PI * s) * 26,
      face: -1,
      fly: true,
    };
  }
  return { x: NEST_X + 28, y: 534, face: -1, fly: false };
}

function drawWasp(x, y, face, t, flying) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.translate(0, Math.sin(t * 9) * 1.4);
  const wa = flying ? 0.75 : 0.5 + Math.sin(t * 17) * 0.08;
  ctx.fillStyle = `rgba(242,238,228,${wa})`;
  ctx.save();
  ctx.rotate(-0.5 + Math.sin(t * 22) * 0.1);
  ctx.beginPath();
  ctx.ellipse(-4, -12, 16, 5.5, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.rotate(-0.2);
  ctx.beginPath();
  ctx.ellipse(-2, -10, 14, 5, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#3d2a17';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const lx = 6 + i * 5;
    ctx.beginPath();
    ctx.moveTo(lx, 4);
    ctx.lineTo(lx + 3 - i, 14 + (i === 1 ? -2 : 0));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2 - lx, 4);
    ctx.lineTo(1 - lx + i, 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#96491f';
  ctx.beginPath();
  ctx.ellipse(-13, 0, 16, 7.5, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d2a17';
  ctx.beginPath();
  ctx.ellipse(-26, -2, 5.5, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2a17';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    const bx = -8 - i * 5;
    ctx.beginPath();
    ctx.moveTo(bx, -6.6 + i * 0.7);
    ctx.quadraticCurveTo(bx - 1, 0, bx, 6.6 - i * 0.7);
    ctx.stroke();
  }
  ctx.fillStyle = '#5d3a1c';
  ctx.beginPath();
  ctx.ellipse(4, -1, 8.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#46290f';
  ctx.beginPath();
  ctx.arc(14.5, -2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d2a17';
  ctx.lineWidth = 1.3;
  const tw = Math.sin(t * 13) * 2;
  ctx.beginPath();
  ctx.moveTo(17, -6);
  ctx.quadraticCurveTo(22, -14, 26 + tw, -16);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(15, -6);
  ctx.quadraticCurveTo(19, -15, 23 - tw, -18);
  ctx.stroke();
  ctx.restore();
  ctx.lineWidth = 2;
}

function drawFlecks(t) {
  const action =
    t < 0.55
      ? { x: 1042, y: 528, spread: 40 }
      : t > 0.95 && t < T_STALK_END
        ? { x: NEST_X + 12, y: 150 + STALK_LEN * seg(t, 0.5, T_STALK_END) + 18, spread: 24 }
        : null;
  if (!action) return;
  ctx.fillStyle = '#8d8270';
  for (let i = 0; i < 10; i++) {
    const ph = (t + i * 0.31) % 1.1;
    if (ph > 0.9) continue;
    const vx = ((i % 5) - 2) * 26 + 6;
    const x = action.x + vx * ph + Math.sin(i * 2.7) * 8;
    const y = action.y + 60 * ph * ph + 18 * ph;
    ctx.globalAlpha = ph < 0.65 ? 1 : 1 - (ph - 0.65) / 0.25;
    ctx.fillRect(x - 2, y - 1.5, 4, 3);
  }
  ctx.globalAlpha = 1;
}

function stageName(t) {
  return t < 0.5 ? 'PULP' : t < T_STALK_END ? 'STALK' : t < 9.4 ? 'COMB' : t < 12.7 ? 'ENVELOPE' : 'FINISHED';
}

// One magnification for the whole plate, anchored where the stalk meets the top rail so the
// anchor stays in the right half of the frame, clear of the copy block at every zoom.
function zoomAt(t) {
  if (t <= T_STALK_END) return 2.6;
  if (t <= T_COMB_END) {
    const f = seg(t, T_STALK_END, T_COMB_END);
    return 2.6 - 1.1 * f * f;
  }
  if (t <= TIERS[3].g1) return 1.5 - 0.5 * ease(seg(t, T_COMB_END, TIERS[3].g1));
  return 1;
}

function render(t) {
  ctx.setTransform(DPR * K, 0, 0, DPR * K, DPR * OX, DPR * OY);
  const z = zoomAt(t);
  ctx.translate(NEST_X, 150);
  ctx.scale(z, z);
  ctx.translate(-NEST_X, -150);
  ctx.fillStyle = '#dcd7ca';
  ctx.fillRect(-4, -4, 1288, 728);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 460, 1280, 264);
  ctx.strokeStyle = 'rgba(122,110,90,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20.5, 20.5, 1239, 679);
  ctx.strokeStyle = 'rgba(122,110,90,0.3)';
  ctx.strokeRect(27.5, 27.5, 1225, 665);
  ctx.lineWidth = 2;
  drawBeam();
  drawPlank();
  // Wall shadow of the nest: light from the upper left throws it down and to the right of
  // the comb, and it grows as the comb stacks and again as the envelope shells wrap it.
  const sg = seg(t, 4.5, T_COMB_END);
  const eg = seg(t, T_COMB_END, TIERS[3].g1);
  if (sg > 0) {
    const es = ease(sg);
    const ee = ease(eg);
    const sx = NEST_X + 24 + 46 * es + 20 * ee;
    const sy = 386 + 34 * es + 44 * ee;
    const srx = 126 + 62 * es + 48 * ee;
    const sry = 86 + 40 * es + 26 * ee;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(srx, sry);
    const shGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shGrad.addColorStop(0, 'rgba(86,74,54,0.30)');
    shGrad.addColorStop(0.55, 'rgba(86,74,54,0.15)');
    shGrad.addColorStop(1, 'rgba(86,74,54,0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawStalk(t);
  drawComb(t);
  drawTiers(t);
  const q = queenPos(t);
  drawWasp(q.x, q.y, q.face, t, q.fly);
  drawFlecks(t);

  const veil = Math.max(1 - Math.min(1, t / 0.5), Math.max(0, (t - 15.9) / 0.7));
  if (veil > 0.004) {
    ctx.globalAlpha = Math.min(1, veil);
    ctx.fillStyle = '#dcd7ca';
    ctx.fillRect(-4, -4, 1288, 728);
    ctx.globalAlpha = 1;
  }

  setChip(chips.stage, 'stage', stageName(t));
  let cellsBuilt = 0;
  for (let i = 0; i < CELLS.length; i++) if (t >= CELLS[i].start) cellsBuilt++;
  setChip(chips.cells, 'cells', cellsBuilt + '/26');
  let shells = 0;
  for (let i = 0; i < TIERS.length; i++) if (t >= TIERS[i].g0) shells++;
  setChip(chips.shells, 'shells', String(shells));
}

let t0 = null;
function frame(nowMs) {
  if (t0 === null) t0 = nowMs;
  const t = ((nowMs - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}
render(0);
requestAnimationFrame(frame);
