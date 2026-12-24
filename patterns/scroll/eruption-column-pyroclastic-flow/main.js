/**
 * Scroll-scrubbed volcanic eruption, drawn on a 2D canvas.
 *
 * Scroll progress builds the eruption in stages: the crater widens and glows, an ash column
 * climbs and spreads into an umbrella cloud, a glowing pyroclastic flow runs half-way down the
 * seaward flank, and ash begins to fall. Every position is a pure function of progress, so each
 * captured stop is a settled still, and the column chip reads the same value that draws the
 * column.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the drawing lags behind the scroll
const KM_MAX = 12; // column height in km at the end of the climb
const VENT_SPAN = [0.08, 0.24]; // progress span in which the crater widens
const COLUMN_SPAN = [0.26, 1.0]; // progress span of the column climb
const COL_HEIGHT = 0.41; // share of the canvas height the column covers at full growth
const UMBRELLA_SPAN = [0.64, 1.0]; // progress span of the umbrella spread
const FLOW_SPAN = [0.62, 1.0]; // progress span of the pyroclastic flow
const FLOW_REACH = 0.5; // share of the flank the flow covers at the end
const ASH_SPAN = [0.55, 1.0]; // progress span over which ash fall builds
const BOMBS = [
  [0.26, 0.46],
  [0.34, 0.58],
  [0.42, 0.66],
  [0.52, 0.78],
  [0.62, 0.88],
  [0.74, 1.0],
]; // progress window in which each bomb flies
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipColumn = document.querySelector('[data-column]');
const chipPhase = document.querySelector('[data-phase]');
const fill = document.querySelector('[data-fill]');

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
const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));
const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

const GREY_LIGHT = [150, 157, 167];
const GREY_MID = [112, 119, 130];
const GREY_DARK = [76, 82, 92];
const EMBER_DARK = [126, 52, 18];
const EMBER = [214, 102, 36];
const EMBER_CORE = [255, 196, 120];
const TAU = Math.PI * 2;

const state = { p: 0 };

function draw(p) {
  const ventWiden = smooth(VENT_SPAN[0], VENT_SPAN[1], p);
  const glow = smooth(0.1, 0.3, p);
  const col = smooth(COLUMN_SPAN[0], COLUMN_SPAN[1], p);
  const umb = smooth(UMBRELLA_SPAN[0], UMBRELLA_SPAN[1], p);
  const flow = smooth(FLOW_SPAN[0], FLOW_SPAN[1], p) * FLOW_REACH;
  const ash = smooth(ASH_SPAN[0], ASH_SPAN[1], p);

  const horizon = 0.868 * H;
  const vx = 0.635 * W;
  const vy = 0.44 * H;
  const ventY = vy + 0.012 * H;
  const craterHalf = W * (0.022 + 0.013 * ventWiden);
  const baseLX = 0.205 * W;
  const baseRX = 0.985 * W;

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#080a0e');
  sky.addColorStop(0.7, '#0e131a');
  sky.addColorStop(1, '#161d26');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon);

  // faint air glow in the sky behind the summit so the cone reads at a glance
  const ag = ctx.createRadialGradient(vx, vy + 0.03 * H, 0, vx, vy + 0.03 * H, 0.36 * W);
  ag.addColorStop(0, 'rgba(118, 142, 168, 0.22)');
  ag.addColorStop(0.5, 'rgba(100, 122, 146, 0.11)');
  ag.addColorStop(1, 'rgba(100, 122, 146, 0)');
  ctx.fillStyle = ag;
  ctx.fillRect(0, 0, W, horizon);
  const band = ctx.createLinearGradient(0, vy - 0.09 * H, 0, vy + 0.16 * H);
  band.addColorStop(0, 'rgba(106, 128, 152, 0)');
  band.addColorStop(0.45, 'rgba(106, 128, 152, 0.10)');
  band.addColorStop(1, 'rgba(106, 128, 152, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, vy - 0.09 * H, W, 0.25 * H);

  // sea
  const sea = ctx.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, '#101923');
  sea.addColorStop(1, '#0b1017');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, W, H - horizon);
  ctx.fillStyle = 'rgba(88, 106, 124, 0.5)';
  ctx.fillRect(0, horizon, W, 1);
  for (let j = 0; j < 5; j++) {
    const y = horizon + (0.024 + j * 0.026) * H;
    for (let i = 0; i < 12; i++) {
      const x = hash(j * 31 + i) * W;
      const len = (10 + hash(i * 7 + j) * 30) * U;
      ctx.fillStyle = `rgba(64, 82, 100, ${0.45 - j * 0.06})`;
      ctx.fillRect(x, y, len, 1.4 * U);
    }
  }

  // haze along the horizon so the cone separates from the sky
  const haze = ctx.createLinearGradient(0, horizon - 0.09 * H, 0, horizon);
  haze.addColorStop(0, 'rgba(56, 68, 84, 0)');
  haze.addColorStop(1, 'rgba(56, 68, 84, 0.4)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizon - 0.09 * H, W, 0.09 * H);

  // ember reflection on the water once the flow runs
  if (flow > 0.01) {
    const fx = lerp(vx, 0.352 * W, flow);
    const a = 0.24 * (flow / FLOW_REACH);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizon, W, H - horizon);
    ctx.clip();
    const refl = ctx.createRadialGradient(fx, horizon, 0, fx, horizon, 0.1 * W);
    refl.addColorStop(0, `rgba(255, 116, 40, ${a})`);
    refl.addColorStop(1, 'rgba(255, 116, 40, 0)');
    ctx.fillStyle = refl;
    ctx.fillRect(fx - 0.12 * W, horizon, 0.24 * W, Math.min(H - horizon, 0.16 * H));
    ctx.restore();
    for (let i = 0; i < 7; i++) {
      const y = horizon + (0.02 + hash(i + 60) * 0.09) * H;
      ctx.fillStyle = `rgba(255, 150, 66, ${0.3 * (flow / FLOW_REACH)})`;
      ctx.fillRect(fx - 0.03 * W + hash(i + 71) * 0.06 * W, y, (14 + hash(i) * 26) * U, 1.6 * U);
    }
  }

  // island skirt at the shoreline
  ctx.fillStyle = '#10141a';
  ctx.fillRect(baseLX - 0.03 * W, horizon - 1, baseRX - baseLX + 0.05 * W, 0.022 * H);

  // the cone
  const cone = () => {
    ctx.beginPath();
    ctx.moveTo(baseLX, horizon);
    ctx.quadraticCurveTo(0.455 * W, 0.685 * H, vx - craterHalf, vy + 0.004 * H);
    ctx.lineTo(vx - craterHalf * 0.5, vy + 0.016 * H);
    ctx.lineTo(vx - craterHalf * 0.15, vy + 0.008 * H);
    ctx.lineTo(vx + craterHalf * 0.2, vy + 0.015 * H);
    ctx.lineTo(vx + craterHalf * 0.6, vy + 0.006 * H);
    ctx.lineTo(vx + craterHalf, vy + 0.004 * H);
    ctx.quadraticCurveTo(0.8 * W, 0.66 * H, baseRX, horizon);
    ctx.closePath();
  };
  cone();
  const coneFill = ctx.createLinearGradient(0, vy, 0, horizon);
  coneFill.addColorStop(0, '#4a5563');
  coneFill.addColorStop(0.4, '#3d4753');
  coneFill.addColorStop(1, '#2b333d');
  ctx.fillStyle = coneFill;
  ctx.fill();

  // slope shading and ember light on the upper cone
  ctx.save();
  cone();
  ctx.clip();
  ctx.fillStyle = 'rgba(9, 11, 15, 0.38)';
  ctx.beginPath();
  ctx.moveTo(baseLX, horizon);
  ctx.quadraticCurveTo(0.455 * W, 0.685 * H, vx - craterHalf, vy);
  ctx.lineTo(vx - craterHalf * 2.2, vy + 0.06 * H);
  ctx.lineTo(baseLX - 0.03 * W, horizon);
  ctx.closePath();
  ctx.fill();
  if (glow > 0.01) {
    const lg = ctx.createRadialGradient(vx, ventY, 0, vx, ventY, 0.24 * W);
    lg.addColorStop(0, `rgba(255, 122, 44, ${0.34 * glow})`);
    lg.addColorStop(1, 'rgba(255, 122, 44, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(vx - 0.24 * W, ventY - 0.24 * W, 0.48 * W, 0.48 * W);
  }
  ctx.restore();

  // cool rim light along the seaward flank
  ctx.save();
  cone();
  ctx.clip();
  const rimG = ctx.createLinearGradient(baseLX, horizon, vx, vy);
  rimG.addColorStop(0, 'rgba(174, 198, 224, 0.05)');
  rimG.addColorStop(0.55, 'rgba(174, 198, 224, 0.20)');
  rimG.addColorStop(1, 'rgba(200, 220, 240, 0.42)');
  ctx.strokeStyle = rimG;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseLX, horizon);
  ctx.quadraticCurveTo(0.455 * W, 0.685 * H, vx - craterHalf, vy + 0.004 * H);
  ctx.lineWidth = 12 * U;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(206, 224, 242, 0.32)';
  ctx.lineWidth = 3.5 * U;
  ctx.stroke();
  ctx.restore();

  // crater mouth
  if (glow > 0.01) {
    const r = Math.max(8, 0.05 * W) * (0.5 + 0.5 * glow);
    const mg = ctx.createRadialGradient(vx, ventY, 0, vx, ventY, r);
    mg.addColorStop(0, `rgba(255, 176, 96, ${0.55 * glow})`);
    mg.addColorStop(1, 'rgba(255, 122, 44, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(vx, ventY, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 214, 150, ${0.75 * glow})`;
    ctx.beginPath();
    ctx.ellipse(vx, ventY, craterHalf * 0.55, 0.004 * H + 2 * U, 0, 0, TAU);
    ctx.fill();
  }

  // fumes while the mountain is quiet
  const fume = 1 - smooth(0.1, 0.24, p);
  if (fume > 0.01) {
    for (let i = 0; i < 4; i++) {
      const x = vx + (hash(i + 3) - 0.5) * 0.02 * W;
      const y = ventY - (0.018 + i * 0.013) * H;
      const r = (7 + hash(i + 8) * 8) * U;
      ctx.fillStyle = `rgba(150, 158, 168, ${0.14 * fume})`;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.1, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(165, 173, 183, ${0.5 * fume})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }

  // ash column: a climbing stack of billows, widening as it rises, lit from the glow below
  if (col > 0.004) {
    const colH = col * COL_HEIGHT * H;
    const topY = ventY - colH;
    const cg = ctx.createRadialGradient(vx, ventY, 0, vx, ventY, Math.max(0.05 * W, colH * 0.6));
    cg.addColorStop(0, `rgba(255, 122, 44, ${0.3 * Math.min(1, col * 2.5)})`);
    cg.addColorStop(1, 'rgba(255, 122, 44, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(vx - 0.2 * W, topY, 0.4 * W, colH + 0.05 * H);
    const n = Math.max(4, Math.round(3 + 17 * col * col));
    const step = colH / n;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const y = lerp(ventY, topY, t);
      const sway = Math.sin(t * 5.2 + 1.7) * (0.004 * W + t * 0.014 * W);
      const jit = (hash(k + 41) - 0.5) * (0.006 * W + t * 0.016 * W);
      const x = vx + sway + jit;
      const r = Math.max(5, step * (0.72 + t * 0.6) * (0.85 + 0.3 * hash(k + 20)));
      const emberMix = Math.max(0, 1 - t * 2.4);
      ctx.fillStyle = rgba(mix(GREY_DARK, EMBER_DARK, emberMix), 0.45);
      ctx.beginPath();
      ctx.arc(x, y + r * 0.3, r * 1.8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = rgba(mix(GREY_LIGHT, EMBER_CORE, emberMix * 0.85), 0.9);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      if (emberMix > 0.05) {
        ctx.fillStyle = rgba(EMBER_CORE, 0.5 * emberMix);
        ctx.beginPath();
        ctx.ellipse(x, y + r * 0.55, r * 0.8, r * 0.45, 0, 0, TAU);
        ctx.fill();
      }
    }
  }

  // umbrella cloud: a unified grey mass with lumpy texture
  if (umb > 0.004) {
    const uy = 0.056 * H;
    const leftR = umb * 0.62 * W;
    const rightR = umb * 0.55 * W;
    const bandH = 0.075 * H * umb;
    const cxu = vx + (rightR - leftR) / 2;
    const rxu = (leftR + rightR) / 2;
    ctx.fillStyle = 'rgba(93, 100, 111, 0.6)';
    ctx.beginPath();
    ctx.ellipse(cxu, uy + bandH * 0.3, rxu, bandH, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(130, 137, 148, 0.78)';
    ctx.beginPath();
    ctx.ellipse(cxu, uy - bandH * 0.1, rxu * 0.97, bandH * 0.85, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(156, 163, 174, 0.92)';
    ctx.beginPath();
    ctx.ellipse(cxu - rxu * 0.04, uy - bandH * 0.28, rxu * 0.8, bandH * 0.6, 0, 0, TAU);
    ctx.fill();
    const ug = ctx.createRadialGradient(vx, uy + bandH * 0.5, 0, vx, uy + bandH * 0.5, 0.07 * W);
    ug.addColorStop(0, `rgba(255, 122, 44, ${0.3 * umb})`);
    ug.addColorStop(1, 'rgba(255, 122, 44, 0)');
    ctx.fillStyle = ug;
    ctx.fillRect(vx - 0.07 * W, uy - 0.05 * H, 0.14 * W, 0.12 * H);
    for (let row = -1; row <= 1; row++) {
      const rowY = uy + row * 0.022 * H;
      const spread = row === 0 ? 1 : 0.8;
      const count = 22;
      for (let j = 0; j <= count; j++) {
        const t = j / count;
        const x = lerp(vx - leftR * spread, vx + rightR * spread, t);
        if (x < -30 || x > W + 30) continue;
        const y = rowY + (hash(row * 40 + j + 5) - 0.5) * 0.018 * H;
        const r = Math.max(5, (8 + hash(j * 13 + row + 30) * 8) * U * (row === 0 ? 1.1 : 0.85));
        const near = Math.max(0, 1 - Math.abs(x - vx) / (0.05 * W));
        ctx.fillStyle = rgba(mix(row < 1 ? GREY_MID : GREY_DARK, EMBER, near * 0.4), 0.4);
        ctx.beginPath();
        ctx.arc(x, y, r * 1.4, 0, TAU);
        ctx.fill();
        ctx.fillStyle = rgba(mix(row <= 0 ? GREY_LIGHT : GREY_MID, EMBER_CORE, near * 0.3), 0.55);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    }
  }

  // volcanic bombs arcing out of the vent
  for (let i = 0; i < BOMBS.length; i++) {
    const w = BOMBS[i];
    if (p < w[0] || p > w[1]) continue;
    const q = (p - w[0]) / (w[1] - w[0]);
    const dir = i % 2 === 0 ? -1 : 1;
    const span = (0.09 + hash(i + 11) * 0.1) * W * dir;
    const peak = (0.09 + hash(i + 21) * 0.06) * H;
    const bx = vx + span * q + Math.sin(q * 4 + i) * 0.004 * W;
    const by = vy - 4 * peak * q * (1 - q) - 0.01 * H * q;
    const qx = Math.max(0.01, q - 0.06);
    const tx = vx + span * qx + Math.sin(qx * 4 + i) * 0.004 * W;
    const ty = vy - 4 * peak * qx * (1 - qx) - 0.01 * H * qx;
    ctx.strokeStyle = 'rgba(255, 150, 70, 0.55)';
    ctx.lineWidth = 2.5 * U;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 128, 48, 0.28)';
    ctx.beginPath();
    ctx.arc(bx, by, 11 * U, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff8a3a';
    ctx.beginPath();
    ctx.arc(bx, by, 5 * U, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe3ae';
    ctx.beginPath();
    ctx.arc(bx, by, 2.8 * U, 0, TAU);
    ctx.fill();
  }

  // pyroclastic flow down the seaward flank, clipped to the cone
  if (flow > 0.004) {
    const P = [
      [vx, ventY + 0.01 * H],
      [0.52 * W, 0.585 * H],
      [0.425 * W, 0.68 * H],
      [0.352 * W, 0.845 * H],
    ];
    const pt = (s) => {
      const seg = Math.min(2, Math.floor(s * 3));
      const lt = s * 3 - seg;
      return [lerp(P[seg][0], P[seg + 1][0], lt), lerp(P[seg][1], P[seg + 1][1], lt)];
    };
    ctx.save();
    cone();
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const trace = () => {
      ctx.beginPath();
      const n = 26;
      for (let k = 0; k <= n; k++) {
        const s = (k / n) * flow;
        if (k === 0) ctx.moveTo(pt(s)[0], pt(s)[1]);
        else ctx.lineTo(pt(s)[0], pt(s)[1]);
      }
    };
    trace();
    ctx.strokeStyle = 'rgba(118, 54, 20, 0.85)';
    ctx.lineWidth = 24 * U;
    ctx.stroke();
    trace();
    ctx.strokeStyle = 'rgba(214, 102, 36, 0.92)';
    ctx.lineWidth = 15 * U;
    ctx.stroke();
    trace();
    ctx.strokeStyle = 'rgba(255, 202, 134, 0.95)';
    ctx.lineWidth = 6 * U;
    ctx.stroke();
    const front = pt(flow);
    for (let i = 0; i < 3; i++) {
      const x = front[0] + (hash(i + 33) - 0.5) * 0.035 * W;
      const y = front[1] + hash(i + 44) * 0.012 * H;
      ctx.fillStyle = 'rgba(255, 176, 100, 0.9)';
      ctx.beginPath();
      ctx.arc(x, y, (5 + hash(i) * 4) * U, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 10; i++) {
      const x = front[0] + (hash(i + 50) - 0.35) * 0.06 * W * (0.4 + flow);
      const y = front[1] - hash(i + 61) * 0.05 * H * (0.3 + flow);
      ctx.fillStyle = `rgba(255, 170, 90, ${0.35 + 0.5 * hash(i + 70)})`;
      ctx.beginPath();
      ctx.arc(x, y, (1 + hash(i + 80) * 1.6) * U, 0, TAU);
      ctx.fill();
    }
    for (let i = 0; i < 4; i++) {
      const s = Math.min(flow, 0.15 + i * 0.12 * (flow / FLOW_REACH));
      const x = pt(s)[0];
      const y = pt(s)[1];
      ctx.fillStyle = 'rgba(122, 112, 106, 0.3)';
      ctx.beginPath();
      ctx.arc(x + 0.02 * W, y - (0.02 + i * 0.008) * H, (9 + i * 2) * U, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // ash fall
  if (ash > 0.004) {
    const n = Math.round(120 * ash);
    for (let i = 0; i < n; i++) {
      const x = (hash(i * 3 + 7) * 1.06 - 0.03) * W;
      const y = ((hash(i * 3 + 8) * H) + p * H * (0.5 + hash(i * 3 + 9) * 0.8)) % H;
      const s = (1 + hash(i + 90) * 1.9) * U;
      ctx.fillStyle = `rgba(168, 174, 183, ${0.22 + 0.42 * hash(i + 99)})`;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, TAU);
      ctx.fill();
    }
  }

  // readouts come from the same values that drew the scene
  chipColumn.textContent = `COLUMN ${(col * KM_MAX).toFixed(1).padStart(4, '0')} KM`;
  chipPhase.textContent = p < 0.08 ? 'QUIET' : p < 0.3 ? 'VENT OPEN' : p < 0.62 ? 'COLUMN RISING' : 'UMBRELLA · FLOW';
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
