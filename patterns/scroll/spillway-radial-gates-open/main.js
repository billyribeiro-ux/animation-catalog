/**
 * Scroll-scrubbed spillway opening, drawn on a 2D canvas in a front elevation along the crest.
 *
 * Three radial gates lift in sequence: each leaf rolls up along its trunnion arc (its face
 * shortens and the ribs bunch toward the pivot), a sheet of water pours under the lifted leaf,
 * thickens, and kicks out at the apron, and the stilling basin boils under the falling sheets.
 * Every position is a pure function of scroll progress, and the discharge chip counts the same
 * gate values that draw the sheets.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the drawing lags behind the scroll
const GATES = [
  [0.08, 0.3],
  [0.54, 0.74],
  [0.78, 0.97],
]; // progress span in which each gate lifts
const GATE_ARC = 62; // degrees each leaf rolls along its trunnion arc
const Q_PER_GATE = 520; // m3/s a fully open gate adds to the discharge chip
// geometry, as shares of the frame
const DAM_L = 0.125;
const DAM_R = 0.875;
const SPILL_L = 0.234;
const EDGE = 0.0125;
const BAY_W = 0.156;
const PIER_W = 0.0188;
const RES_T = 0.278;
const RES_B = 0.317;
const DECK_B = 0.35;
const LEAF_T = 0.358;
const TR_Y = 0.375;
const LEAF_H = 0.353;
const SILL = 0.736;
const APRON_B = 0.778;
const BASIN_B = 0.9;
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const qEl = document.querySelector('[data-q]');
const gEl = document.querySelector('[data-g]');
const fill = document.querySelector('[data-fill]');
const bayLabels = [...document.querySelectorAll('[data-bay]')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let U = 1;

const hash = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const BAY_X = [0, 1, 2].map((i) => SPILL_L + EDGE + i * (BAY_W + PIER_W));
const RIGHT_AB = BAY_X[2] + BAY_W + EDGE;
const state = { p: 0 };

function draw(p) {
  const opens = GATES.map((w) => smooth(w[0], w[1], p));
  const total = opens[0] + opens[1] + opens[2];
  const resT = (RES_T + 0.012 * (total / 3)) * H;
  const resB = RES_B * H;
  const deckB = DECK_B * H;
  const sill = SILL * H;
  const apronB = APRON_B * H;
  const basinB = BASIN_B * H;
  const trY = TR_Y * H;
  const leafT = LEAF_T * H;
  const hang = LEAF_H * H;
  const bays = BAY_X.map((x) => [x * W, (x + BAY_W) * W]);

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, resB);
  sky.addColorStop(0, '#eeebe2');
  sky.addColorStop(1, '#e2e5e1');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, resB);

  // reservoir, high and still behind the crest
  const rg = ctx.createLinearGradient(0, resT, 0, resB);
  rg.addColorStop(0, '#7fb9a7');
  rg.addColorStop(1, '#639e8c');
  ctx.fillStyle = rg;
  ctx.fillRect(DAM_L * W, resT, (DAM_R - DAM_L) * W, resB - resT);
  for (let i = 0; i < 7; i++) {
    const x = DAM_L * W + hash(i + 5) * (DAM_R - DAM_L) * 0.94 * W;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(x, resT + (0.2 + 0.6 * hash(i)) * (resB - resT), (16 + hash(i + 2) * 26) * U, 1.2 * U);
  }

  // dam body: abutments, crest deck, piers
  ctx.fillStyle = '#75828e';
  ctx.fillRect(DAM_L * W, resB, (SPILL_L - DAM_L) * W, apronB - resB);
  ctx.fillRect(RIGHT_AB * W, resB, (DAM_R - RIGHT_AB) * W, apronB - resB);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  for (let j = 1; j <= 4; j++) {
    const y = resB + (j * (apronB - resB)) / 5;
    ctx.fillRect(DAM_L * W, y, (SPILL_L - DAM_L) * W, 1);
    ctx.fillRect(RIGHT_AB * W, y, (DAM_R - RIGHT_AB) * W, 1);
  }
  const spillW = (RIGHT_AB - SPILL_L) * W;
  ctx.fillStyle = '#828f9b';
  ctx.fillRect(SPILL_L * W, resB, spillW, deckB - resB);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillRect(SPILL_L * W, resB, spillW, 1.5 * U);
  const piers = [
    [SPILL_L, EDGE],
    [BAY_X[0] + BAY_W, PIER_W],
    [BAY_X[1] + BAY_W, PIER_W],
    [BAY_X[2] + BAY_W, EDGE],
  ];
  for (const [x, w] of piers) {
    ctx.fillStyle = '#6c7987';
    ctx.fillRect(x * W, resB, w * W, apronB - resB);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(x * W, resB, 1.5 * U, apronB - resB);
  }

  // bay throats behind the gates
  for (const [bx0, bx1] of bays) {
    ctx.fillStyle = '#39434e';
    ctx.fillRect(bx0, deckB, bx1 - bx0, sill - deckB);
  }

  // gates: sheet under the leaf, then the leaf rolling up its arc
  for (let i = 0; i < 3; i++) {
    const [bx0, bx1] = bays[i];
    const cx = (bx0 + bx1) / 2;
    const q = opens[i];
    const th = q * GATE_ARC * (Math.PI / 180);
    const bottomY = trY + hang * Math.cos(th);

    if (q > 0.01) {
      const lx = bx0 + 0.008 * W;
      const rx = bx1 - 0.008 * W;
      const sg = ctx.createLinearGradient(0, bottomY, 0, apronB);
      sg.addColorStop(0, `rgba(222, 240, 234, ${0.4 + 0.3 * q})`);
      sg.addColorStop(1, `rgba(148, 196, 182, ${0.26 + 0.34 * q})`);
      ctx.fillStyle = sg;
      ctx.fillRect(lx, bottomY - 6 * U, rx - lx, apronB - bottomY + 6 * U);
      const nS = Math.round(4 + 9 * q);
      ctx.lineWidth = 1.4 * U;
      for (let s = 0; s < nS; s++) {
        const x = lx + (0.07 + 0.86 * hash(i * 17 + s)) * (rx - lx);
        const sway = (hash(i * 17 + s + 4) - 0.5) * 10 * U;
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.18 + 0.4 * hash(i * 17 + s + 8)})`;
        ctx.beginPath();
        ctx.moveTo(x, bottomY);
        ctx.quadraticCurveTo(x + sway, lerp(bottomY, apronB, 0.5), x + sway * 0.4, apronB);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(242, 250, 247, ${0.5 + 0.45 * q})`;
      ctx.fillRect(lx, bottomY - 6 * U, rx - lx, 5 * U);
      ctx.fillStyle = `rgba(230, 246, 240, ${0.28 + 0.4 * q})`;
      ctx.beginPath();
      ctx.ellipse(cx, apronB - 2 * U, (rx - lx) / 2 + 14 * U * q, (0.028 + 0.02 * q) * H, 0, 0, TAU);
      ctx.fill();
    }

    const lg = ctx.createLinearGradient(bx0, 0, bx1, 0);
    lg.addColorStop(0, '#96a3af');
    lg.addColorStop(0.55, '#7f8c99');
    lg.addColorStop(1, '#6a7784');
    ctx.fillStyle = lg;
    ctx.fillRect(bx0 + 4 * U, leafT, bx1 - bx0 - 8 * U, bottomY - leafT);
    ctx.strokeStyle = 'rgba(58, 70, 82, 0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx0 + 4 * U, leafT, bx1 - bx0 - 8 * U, bottomY - leafT);
    ctx.beginPath();
    ctx.moveTo(bx0 + 4 * U, bottomY - 4 * U);
    ctx.quadraticCurveTo(cx, bottomY + 7 * U, bx1 - 4 * U, bottomY - 4 * U);
    ctx.lineTo(bx1 - 4 * U, bottomY - 10 * U);
    ctx.quadraticCurveTo(cx, bottomY + 1 * U, bx0 + 4 * U, bottomY - 10 * U);
    ctx.closePath();
    ctx.fillStyle = '#57646f';
    ctx.fill();
    ctx.strokeStyle = 'rgba(64, 76, 88, 0.5)';
    ctx.lineWidth = 2 * U;
    for (let k = 1; k <= 6; k++) {
      const ry = trY + ((hang * k) / 6.5) * Math.cos(th);
      if (ry > bottomY - 8 * U) break;
      ctx.beginPath();
      ctx.moveTo(bx0 + 7 * U, ry);
      ctx.lineTo(bx1 - 7 * U, ry);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let k = 1; k <= 3; k++) {
      const x = lerp(bx0, bx1, k / 4);
      ctx.beginPath();
      ctx.moveTo(x, leafT + 6 * U);
      ctx.lineTo(x, bottomY - 10 * U);
      ctx.stroke();
    }
    const armTop = leafT + (bottomY - leafT) * 0.42;
    ctx.strokeStyle = '#47535f';
    ctx.lineWidth = 3.5 * U;
    ctx.beginPath();
    ctx.moveTo(bx0 + 12 * U, trY);
    ctx.lineTo(bx0 + 16 * U, armTop);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx1 - 12 * U, trY);
    ctx.lineTo(bx1 - 16 * U, armTop);
    ctx.stroke();
    for (const tx of [bx0 + 12 * U, bx1 - 12 * U]) {
      ctx.fillStyle = '#333e48';
      ctx.beginPath();
      ctx.arc(tx, trY, 4.5 * U, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#93a0ac';
      ctx.beginPath();
      ctx.arc(tx, trY, 1.8 * U, 0, TAU);
      ctx.fill();
    }
  }

  // hoist blocks on the deck and their cables
  for (let i = 0; i < 3; i++) {
    const cx = (bays[i][0] + bays[i][1]) / 2;
    ctx.fillStyle = '#4e5b67';
    ctx.fillRect(cx - 0.023 * W, resT + 0.01 * H, 0.046 * W, resB - resT - 0.01 * H);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(cx - 0.023 * W, resT + 0.01 * H, 0.046 * W, 1.5 * U);
    ctx.strokeStyle = 'rgba(32, 42, 52, 0.55)';
    ctx.lineWidth = 1.5 * U;
    ctx.beginPath();
    ctx.moveTo(cx, deckB);
    ctx.lineTo(cx, leafT + 2);
    ctx.stroke();
  }

  // spillway face below the sills, wet under each sheet
  ctx.fillStyle = '#5d6a76';
  ctx.fillRect(SPILL_L * W, sill, spillW, apronB - sill);
  for (let i = 0; i < 3; i++) {
    if (opens[i] > 0.02) {
      ctx.fillStyle = `rgba(112, 162, 148, ${0.4 * opens[i]})`;
      ctx.fillRect(bays[i][0], sill, bays[i][1] - bays[i][0], apronB - sill);
    }
  }

  // stilling basin
  const basinL = 0.06 * W;
  const basinR = 0.94 * W;
  const bg = ctx.createLinearGradient(0, apronB, 0, basinB);
  bg.addColorStop(0, '#6fae9e');
  bg.addColorStop(1, '#528879');
  ctx.fillStyle = bg;
  ctx.fillRect(basinL, apronB, basinR - basinL, basinB - apronB);
  const rf = ctx.createLinearGradient(0, apronB, 0, basinB);
  rf.addColorStop(0, 'rgba(28, 38, 48, 0.22)');
  rf.addColorStop(1, 'rgba(28, 38, 48, 0)');
  ctx.fillStyle = rf;
  ctx.fillRect(DAM_L * W, apronB, (DAM_R - DAM_L) * W, (basinB - apronB) * 0.7);
  const calm = 1 - Math.min(1, total);
  for (let i = 0; i < 9; i++) {
    const x = basinL + hash(i + 30) * (basinR - basinL) * 0.96;
    ctx.fillStyle = `rgba(230, 246, 240, ${0.3 * calm + 0.06})`;
    ctx.fillRect(x, apronB + (0.15 + 0.75 * hash(i + 40)) * (basinB - apronB), (14 + hash(i + 50) * 30) * U, 1.3 * U);
  }
  for (let i = 0; i < 3; i++) {
    const q = opens[i];
    if (q < 0.02) continue;
    const cx = (bays[i][0] + bays[i][1]) / 2;
    ctx.fillStyle = `rgba(238, 248, 244, ${0.28 + 0.32 * q})`;
    ctx.beginPath();
    ctx.ellipse(cx, apronB + 0.014 * H, (0.06 + 0.03 * q) * W, 0.013 * H, 0, 0, TAU);
    ctx.fill();
    for (let k = 0; k < 8; k++) {
      const mx = cx + (hash(i * 9 + k) - 0.5) * (0.05 + 0.1 * q) * W;
      const my = apronB + (0.006 + hash(i * 9 + k + 3) * 0.05) * H;
      const r = (4 + hash(i * 9 + k + 6) * 8) * U * (0.5 + 0.7 * q);
      ctx.fillStyle = `rgba(240, 249, 245, ${0.32 + 0.45 * q})`;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    const nD = Math.round(10 * q);
    for (let k = 0; k < nD; k++) {
      const sx = cx + (hash(i * 13 + k + 20) - 0.5) * 0.05 * W;
      const sy = apronB - hash(i * 13 + k + 26) * 0.05 * H * q;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 * U, 0, TAU);
      ctx.fill();
    }
    for (let k = 0; k < 5; k++) {
      const dir = k % 2 === 0 ? 1 : -1;
      const fx = cx + dir * (0.05 + 0.1 * q) * W * (0.3 + 0.7 * hash(i * 7 + k));
      const fy = apronB + (0.02 + 0.06 * hash(i * 7 + k + 9)) * (basinB - apronB);
      ctx.fillStyle = `rgba(244, 251, 248, ${0.22 + 0.3 * q})`;
      ctx.fillRect(fx, fy, (18 + hash(i + k) * 30) * U, 2 * U);
    }
  }

  // coping and forecourt in warm stone
  ctx.fillStyle = '#a8906f';
  ctx.fillRect(0.03 * W, basinB, 0.94 * W, 0.039 * H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.fillRect(0.03 * W, basinB, 0.94 * W, 1.5 * U);
  ctx.fillStyle = 'rgba(62, 48, 30, 0.3)';
  for (let x = 0.03 * W; x < 0.97 * W; x += 0.05 * W) {
    ctx.fillRect(x, basinB + 0.006 * H, 1.2 * U, 0.027 * H);
  }
  ctx.fillStyle = '#8d7757';
  ctx.fillRect(0, basinB + 0.039 * H, W, H - basinB - 0.039 * H);

  // readouts from the same gate values that drew the sheets
  qEl.textContent = `${Math.round(total * Q_PER_GATE)} M³/S`;
  gEl.textContent = `${Math.round(total)} / 3`;
  bayLabels.forEach((el, i) => {
    el.textContent = `GATE ${i + 1} · ${opens[i] > 0.5 ? 'OPEN' : 'DOWN'}`;
  });
  fill.style.transform = `scaleX(${p})`;
}

function resize() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  U = Math.max(0.5, H / 720);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(state.p);
}

resize();
window.addEventListener('resize', resize);

gsap
  .timeline({
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  })
  .to(state, { p: 1, ease: 'none', duration: 1, onUpdate: () => draw(state.p) });
