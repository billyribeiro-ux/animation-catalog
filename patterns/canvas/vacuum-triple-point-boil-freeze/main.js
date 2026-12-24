/**
 * Vacuum triple point, bench 4. One click starts the pump; every frame afterwards is a pure
 * function of the seconds since that click, so the mono readout, the boil, the ice skin and
 * the frost ferns always agree with each other and with the drawing. The capture rhythm in
 * pattern.json (one and two steps after the click) lands on the boil peak and on the
 * settled, fully frosted jar.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BOIL_START_S = 0.95; // pumping seconds before the pressure crosses water's boiling point
const FREEZE_START_S = 2.05; // seconds when the ice skin begins to grow across the dish
const FROST_END_S = 2.8; // seconds when the frost ferns on the glass are fully grown
const SETTLE_S = 2.6; // seconds when the ice skin is complete and the run holds
const GLOW = 0.2; // strength of the chartreuse bench glow
// ---------------------------------------------------------------------------------------------

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ss = (a, b, t) => {
  const x = clamp((t - a) / (b - a || 1e-6), 0, 1);
  return x * x * (3 - 2 * x);
};
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// Deterministic per-index hash, stable across frames (unlike rnd(), which is reseeded in layout).
const hN = (n) => {
  const q = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return q - Math.floor(q);
};

const hero = document.querySelector('.hero');
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elP = document.querySelector('[data-pressure]');
const elT = document.querySelector('[data-temp]');
const elS = document.querySelector('[data-state]');
const btn = document.querySelector('[data-pump]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');

const G = {}; // layout geometry
let frost = [];
let airCrystals = [];
let droplets = [];
let wheelTable = null;

let seed = 9;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function layout() {
  const w = Math.max(8, hero.clientWidth);
  const h = Math.max(8, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bg.width = canvas.width;
  bg.height = canvas.height;
  bgx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const u = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35);
  G.w = w;
  G.h = h;
  G.u = u;
  G.benchY = h * 0.9;
  G.cx = w * 0.665; // bell jar centre
  G.r = 152 * u; // jar radius
  G.cyD = G.benchY - 390 * u; // dome ellipse centre
  G.ryD = 78 * u; // dome rise
  G.dishW = 240 * u;
  G.dishH = 44 * u;
  G.dishTop = G.benchY - 16 * u - G.dishH;
  G.waterTop = G.dishTop + 13 * u;
  G.waterBot = G.benchY - 22 * u;
  G.px0 = w * 0.845; // pump body left
  G.pw = 132 * u;
  G.ph = 150 * u;

  // Frost ferns rooted on the inner glass walls and on the base, growing inward; plus a few
  // fine crystals that hang in the cold air.
  const { cx, r, benchY } = G;
  seed = 9;
  frost = [];
  const fern = (fx, fy, fa, fl) => {
    const segs = [];
    const branch = (bx, by, ba, bl, bw, order) => {
      segs.push({ x: bx, y: by, a: ba, len: bl, w: bw, bend: (rnd() - 0.5) * 0.6, order });
      if (order >= 2) return;
      const n = order === 0 ? 3 : 2;
      for (let c = 0; c < n; c++) {
        const tt = 0.34 + c * 0.24 + rnd() * 0.12;
        branch(
          bx + Math.cos(ba) * bl * tt, by + Math.sin(ba) * bl * tt,
          ba + (c % 2 ? 1 : -1) * (0.5 + rnd() * 0.5),
          bl * (0.5 + rnd() * 0.18), Math.max(3, bw - 0.8), order + 1,
        );
      }
    };
    branch(fx, fy, fa, fl, 4.6, 0);
    frost.push({ segs });
  };
  const wl = cx - r + 2 * u; // inner face of the left glass wall
  const wr = cx + r - 2 * u; // inner face of the right glass wall
  fern(wl, benchY - 84 * u, 0.18, 118 * u);
  fern(wl, benchY - 196 * u, -0.12, 96 * u);
  fern(wl, benchY - 300 * u, 0.1, 112 * u);
  fern(wr, benchY - 108 * u, Math.PI - 0.14, 124 * u);
  fern(wr, benchY - 224 * u, Math.PI + 0.16, 92 * u);
  fern(wr, benchY - 318 * u, Math.PI - 0.1, 118 * u);
  fern(cx - 134 * u, benchY - 14 * u, -Math.PI / 2 + 0.22, 88 * u);
  fern(cx + 34 * u, benchY - 14 * u, -Math.PI / 2 - 0.14, 104 * u);
  fern(cx + 128 * u, benchY - 14 * u, -Math.PI / 2 + 0.18, 78 * u);
  airCrystals = [];
  for (let c = 0; c < 7; c++) {
    airCrystals.push({
      x: cx + (rnd() - 0.5) * 160 * u,
      y: benchY - 380 * u + rnd() * 150 * u,
      r0: (6 + rnd() * 6) * u,
      rot: rnd() * Math.PI,
    });
  }
  // Condensation droplets on the upper glass during the boil.
  seed = 31;
  droplets = [];
  for (let d = 0; d < 16; d++) {
    droplets.push({
      x: G.cx + (rnd() - 0.5) * 2 * (G.r - 22 * u),
      y: G.cyD - 30 * u + rnd() * (G.benchY - G.cyD - 220 * u),
      r: (1.2 + rnd() * 1.6) * u,
    });
  }

  // Flywheel angle: numeric integral of the pump rate, plus a closed-form tail.
  wheelTable = [];
  let ang = 0;
  for (let t = 0; t <= 6.001; t += 0.016) {
    wheelTable.push(ang);
    ang += pumpRate(t) * 7.5 * 0.016;
  }
  G.wheel6 = ang;

  paintStatic();
}

// --- The run, as pure functions of seconds since the click ------------------------------------
function pumpRate(t) {
  if (t <= 0) return 0;
  if (t < 0.35) return ss(0, 0.35, t);
  if (t < 2.9) return 1;
  if (t < 4.2) return 1 - 0.84 * ss(2.9, 4.2, t);
  return 0.16;
}
function pressure(t) {
  if (t <= 0) return 1013;
  if (t < BOIL_START_S) return 1013 + (23 - 1013) * Math.pow(ss(0, BOIL_START_S, t), 1.35);
  if (t < 2.6) return 23 + (3.4 - 23) * ss(BOIL_START_S, 2.6, t);
  if (t < 4.4) return 3.4 + (2.2 - 3.4) * ss(2.6, 4.4, t);
  return 2.2;
}
function waterTemp(t) {
  if (t <= BOIL_START_S) return 20 - 0.6 * ss(0, BOIL_START_S, t);
  if (t < FREEZE_START_S) return 19.4 + (4.5 - 19.4) * ss(BOIL_START_S, FREEZE_START_S, t);
  if (t < 2.6) return 4.5 + (0.2 - 4.5) * ss(FREEZE_START_S, 2.6, t);
  if (t < 3.6) return 0.2 + (-2.6 - 0.2) * ss(2.6, 3.6, t);
  return -2.6;
}
function sim(t) {
  return {
    rate: pumpRate(t),
    p: pressure(t),
    temp: waterTemp(t),
    boil: t <= 0 ? 0 : ss(BOIL_START_S, BOIL_START_S + 0.22, t) * (1 - ss(1.95, 2.3, t)),
    ice: ss(FREEZE_START_S, SETTLE_S, t),
    frost: t <= 0 ? 0 : ss(2.2, FROST_END_S, t),
    cond: t <= 0 ? 0 : ss(1.1, 1.5, t) * (1 - ss(2.35, 2.85, t)),
    state: t <= 0 ? 'SEALED · IDLE'
      : t < BOIL_START_S ? 'EVACUATING'
      : t < FREEZE_START_S ? 'BOILING HARD'
      : t < SETTLE_S ? 'SKINNING OVER'
      : 'FROZEN · HOLDING',
  };
}

function wheelAngle(t) {
  if (t <= 0) return 0.9;
  if (t < 6) {
    const i = clamp(Math.floor(t / 0.016), 0, wheelTable.length - 2);
    const f = t / 0.016 - i;
    return 0.9 + wheelTable[i] * (1 - f) + wheelTable[i + 1] * f;
  }
  return 0.9 + G.wheel6 + 1.2 * (t - 6);
}

// --- Static backdrop ---------------------------------------------------------------------------
function paintStatic() {
  const { w, h, u, benchY, cx, r } = G;
  const g = bgx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#141922');
  g.addColorStop(1, '#0d1015');
  bgx.fillStyle = g;
  bgx.fillRect(0, 0, w, h);

  // Chartreuse bench glow behind the jar.
  const glow = bgx.createRadialGradient(cx, benchY - 170 * u, 0, cx, benchY - 170 * u, w * 0.42);
  glow.addColorStop(0, `rgba(215, 239, 110, ${GLOW})`);
  glow.addColorStop(0.55, `rgba(215, 239, 110, ${GLOW * 0.28})`);
  glow.addColorStop(1, 'rgba(215, 239, 110, 0)');
  bgx.fillStyle = glow;
  bgx.fillRect(0, 0, w, h);

  // Slate bench.
  bgx.fillStyle = '#1a1f26';
  bgx.fillRect(0, benchY, w, h - benchY);
  bgx.fillStyle = 'rgba(255,255,255,0.07)';
  bgx.fillRect(0, benchY, w, 1.5 * u);
  bgx.fillStyle = '#151920';
  bgx.fillRect(0, benchY + 16 * u, w, h - benchY);

  // Shadows on the bench.
  bgx.fillStyle = 'rgba(0,0,0,0.4)';
  bgx.beginPath();
  bgx.ellipse(cx + 10 * u, benchY + 9 * u, r * 1.04, 9 * u, 0, 0, Math.PI * 2);
  bgx.fill();
  bgx.beginPath();
  bgx.ellipse(G.px0 + G.pw * 0.5, benchY + 9 * u, G.pw * 0.62, 8 * u, 0, 0, Math.PI * 2);
  bgx.fill();

  // Pump body, panel and stencil.
  const x0 = G.px0;
  const top = benchY - G.ph;
  bgx.fillStyle = '#463a26';
  bgx.beginPath();
  bgx.roundRect(x0, top, G.pw, G.ph - 6 * u, 7 * u);
  bgx.fill();
  bgx.strokeStyle = '#6b5a38';
  bgx.lineWidth = 1.6 * u;
  bgx.stroke();
  bgx.fillStyle = '#3a3121';
  bgx.beginPath();
  bgx.roundRect(x0 + 8 * u, top + 8 * u, G.pw - 16 * u, G.ph - 24 * u, 5 * u);
  bgx.fill();
  bgx.textAlign = 'center';
  bgx.fillStyle = 'rgba(203,191,154,0.85)';
  bgx.font = `600 ${Math.round(10 * u)}px ${MONO}`;
  bgx.fillText('VACUUM PUMP', x0 + G.pw * 0.5, top + 30 * u);
  bgx.font = `500 ${Math.round(8.5 * u)}px ${MONO}`;
  bgx.fillStyle = 'rgba(203,191,154,0.5)';
  bgx.fillText('two-stage · oil sealed', x0 + G.pw * 0.5, top + 46 * u);
  // Feet.
  bgx.fillStyle = '#241d12';
  bgx.fillRect(x0 + 10 * u, benchY - 8 * u, 18 * u, 8 * u);
  bgx.fillRect(x0 + G.pw - 28 * u, benchY - 8 * u, 18 * u, 8 * u);
}

// --- Dynamic drawing ---------------------------------------------------------------------------
function jarPath() {
  const { cx, r, cyD, ryD, benchY } = G;
  ctx.beginPath();
  ctx.moveTo(cx - r, benchY - 6);
  ctx.lineTo(cx - r, cyD);
  ctx.ellipse(cx, cyD, r, ryD, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(cx + r, benchY - 6);
  ctx.closePath();
}

function drawJarInterior(s, t) {
  const { u, cx, r, benchY, dishW, dishH, dishTop, waterTop, waterBot } = G;
  ctx.save();
  jarPath();
  ctx.clip();

  // Glass tint.
  ctx.fillStyle = 'rgba(200,225,215,0.05)';
  ctx.fillRect(cx - r, benchY - 480 * u, r * 2, 480 * u);

  // Crystallizing dish.
  const dl = cx - dishW / 2;
  const dr = cx + dishW / 2;
  ctx.strokeStyle = 'rgba(214,232,224,0.55)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(dl, dishTop);
  ctx.lineTo(dl + 4 * u, dishTop + dishH - 6 * u);
  ctx.quadraticCurveTo(dl + 10 * u, dishTop + dishH, dl + 22 * u, dishTop + dishH);
  ctx.lineTo(dr - 22 * u, dishTop + dishH);
  ctx.quadraticCurveTo(dr - 10 * u, dishTop + dishH, dr - 4 * u, dishTop + dishH - 6 * u);
  ctx.lineTo(dr, dishTop);
  ctx.stroke();

  // Water body with an agitated surface while it boils.
  const amp = s.boil * 6 * u;
  const surf = (x) => waterTop + Math.sin(x * 0.045 + t * 9) * amp + Math.sin(x * 0.11 - t * 13) * amp * 0.6;
  ctx.beginPath();
  ctx.moveTo(dl + 8 * u, surf(dl + 8 * u));
  for (let x = dl + 8 * u; x <= dr - 8 * u; x += 10 * u) ctx.lineTo(x, surf(x));
  ctx.lineTo(dr - 8 * u, waterBot);
  ctx.lineTo(dl + 8 * u, waterBot);
  ctx.closePath();
  ctx.fillStyle = 'rgba(140,182,158,0.32)';
  ctx.fill();
  ctx.fillStyle = 'rgba(90,130,110,0.25)';
  ctx.fillRect(dl + 8 * u, waterBot - 12 * u, dishW - 16 * u, 12 * u);
  ctx.strokeStyle = 'rgba(222,240,228,0.6)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(dl + 8 * u, surf(dl + 8 * u));
  for (let x = dl + 8 * u; x <= dr - 8 * u; x += 10 * u) ctx.lineTo(x, surf(x));
  ctx.stroke();

  // The hard, cold boil: a dense crowd of vapour bubbles climbing a third of the jar's
  // height, a churned domed froth bursting on the surface, bold curls and mist above.
  if (s.boil > 0.04) {
    const B = s.boil;
    // Vapour bubbles rising off the surface, filling the lower third of the jar.
    const riseH = 182 * u;
    for (let k = 0; k < 52; k++) {
      const period = 0.5 + hN(k * 1.83) * 0.5;
      const ph = (t / period + hN(k * 0.77)) % 1;
      const spread = (dishW / 2 - 24 * u) * (0.55 + 0.5 * ph);
      const bx = cx + (hN(k * 2.11) - 0.5) * 2 * spread + Math.sin(t * 2.7 + k * 1.9) * 5 * u;
      const by = waterTop + 3 * u - ph * riseH;
      const br = (2.6 + hN(k * 3.37) * 5.4) * u * (1 - 0.5 * ph);
      const a = B * (0.5 + 0.4 * Math.sin(Math.PI * ph)) * (ph > 0.93 ? (1 - ph) / 0.07 : 1);
      if (a < 0.03) continue;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(216,238,226,${a * 0.3})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(236,248,240,${a * 0.85})`;
      ctx.lineWidth = 1.2 * u;
      ctx.stroke();
    }
    // Churned, domed froth sitting on the water, its bubbles 14-30 px across.
    const domeH = 46 * u;
    const halfW = 104 * u;
    for (let k = 0; k < 42; k++) {
      const fx = (hN(k * 4.19) - 0.5) * 2;
      const bx = cx + fx * halfW;
      const dome = domeH * (1 - fx * fx);
      const br = (7 + hN(k * 5.71) * 8) * u;
      const lift = k < 14 ? 0.12 : 0.45 + 0.5 * hN(k * 6.13);
      const by = waterTop + 3 * u - dome * lift - br * (k < 14 ? 0.5 : 0.62);
      const wob = Math.sin(t * 7 + k * 2.3) * 2.5 * u;
      ctx.beginPath();
      ctx.arc(bx + wob, by + wob * 0.5, br, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(238,248,242,${0.88 * B})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * B})`;
      ctx.lineWidth = 1.6 * u;
      ctx.stroke();
    }
    // Bursting crowns on the froth: open rings throwing flecks.
    for (let k = 0; k < 6; k++) {
      const bx = cx + (hN(k * 7.77) - 0.5) * 2 * (halfW - 30 * u);
      const by = waterTop - domeH * (0.55 + 0.4 * hN(k * 8.13));
      const br = (8 + hN(k * 9.31) * 6) * u;
      const gap = 0.5 + 0.4 * Math.sin(t * 5 + k * 2.1);
      ctx.strokeStyle = `rgba(255,255,255,${0.85 * B})`;
      ctx.beginPath();
      ctx.arc(bx, by, br, -Math.PI / 2 + gap, -Math.PI / 2 - gap + Math.PI * 2);
      ctx.lineWidth = 2.4 * u;
      ctx.stroke();
      for (let f = 0; f < 3; f++) {
        const fa = -Math.PI / 2 + (f - 1) * 0.55;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(fa) * (br + 2 * u), by + Math.sin(fa) * (br + 2 * u));
        ctx.lineTo(bx + Math.cos(fa) * (br + 7 * u), by + Math.sin(fa) * (br + 7 * u));
        ctx.lineWidth = 1.6 * u;
        ctx.stroke();
      }
    }
  }

  // The water frozen to a solid pale slab with dark crack lines, growing from the dish rims.
  if (s.ice > 0.01) {
    const half = (1 - s.ice) * (dishW / 2 - 20 * u);
    const slab = (x0, x1) => {
      if (x1 - x0 < 3) return;
      ctx.beginPath();
      ctx.moveTo(x0, waterTop + 1);
      ctx.lineTo(x1, waterTop + 1);
      ctx.lineTo(x1, waterBot - 2 * u);
      ctx.lineTo(x0, waterBot - 2 * u);
      ctx.closePath();
      ctx.fillStyle = 'rgba(228,241,246,0.96)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.moveTo(x0, waterTop + 1);
      ctx.lineTo(x1, waterTop + 1);
      ctx.stroke();
    };
    slab(dl + 10 * u, cx - half);
    slab(cx + half, dr - 10 * u);
    // Dark crack lines across the settled slab.
    if (s.ice > 0.35) {
      ctx.strokeStyle = `rgba(52,74,92,${0.65 * ss(0.35, 0.8, s.ice)})`;
      ctx.lineWidth = 1.4 * u;
      ctx.lineJoin = 'round';
      for (let c = 0; c < 6; c++) {
        const gx = dl + 24 * u + (c / 5) * (dishW - 48 * u) + hN(c * 7.3) * 10 * u;
        ctx.beginPath();
        ctx.moveTo(gx, waterTop + 1);
        let px = gx;
        let py = waterTop + 1;
        const steps = 3 + Math.floor(hN(c * 3.1) * 2);
        for (let st = 1; st <= steps; st++) {
          px += (hN(c * 13.7 + st) - 0.5) * 26 * u;
          py += ((waterBot - 2 * u - waterTop) / steps) * (0.8 + hN(c + st * 5.3) * 0.5);
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    // A rim of ice climbed up the inner face of both glass walls.
    const rim = (x0, dir) => {
      const hR = 12 * u * s.ice;
      if (hR < 1) return;
      const wR = 5.5 * u * dir;
      ctx.beginPath();
      ctx.moveTo(x0, benchY - 7 * u);
      ctx.lineTo(x0, benchY - 7 * u - hR + 2 * u);
      ctx.lineTo(x0 + wR * 0.5, benchY - 7 * u - hR);
      ctx.lineTo(x0 + wR, benchY - 7 * u - hR + 3 * u);
      ctx.lineTo(x0 + wR, benchY - 7 * u);
      ctx.closePath();
      ctx.fillStyle = 'rgba(228,242,248,0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1 * u;
      ctx.stroke();
    };
    rim(cx - r + 2 * u, 1);
    rim(cx + r - 2 * u, -1);
  }

  // Bold steam curls rising off the froth, with mist hanging above them.
  if (s.boil > 0.05) {
    for (let k = 0; k < 7; k++) {
      const rise = (t * 0.17 + hN(k * 10.7)) % 1;
      const a = s.boil * 0.8 * Math.sin(Math.PI * rise);
      if (a < 0.03) continue;
      const x0 = cx + (hN(k * 11.3) - 0.5) * 2 * 70 * u;
      const y0 = waterTop - 37 * u - rise * 30 * u;
      const L = (120 + hN(k * 12.9) * 70) * u;
      ctx.beginPath();
      for (let yy = 0; yy <= L; yy += 6 * u) {
        const bend = Math.sin(yy * 0.028 + t * 2.1 + k * 2.7) * (6 + 16 * (yy / L)) * u
          + Math.sin(yy * 0.011 - t * 1.3 + k) * 6 * u;
        const px = x0 + bend;
        if (yy === 0) ctx.moveTo(px, y0 - yy); else ctx.lineTo(px, y0 - yy);
      }
      ctx.strokeStyle = `rgba(228,238,230,${a * 0.22})`;
      ctx.lineWidth = 10 * u;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = `rgba(238,246,240,${a})`;
      ctx.lineWidth = (4 + hN(k * 13.7) * 1.2) * u; // bold 4-5 px cores
      ctx.stroke();
    }
    for (let k = 0; k < 5; k++) {
      const mx = cx + (hN(k * 14.1) - 0.5) * 2 * 110 * u;
      const my = waterTop - (150 + hN(k * 15.3) * 90) * u;
      const mr = (52 + hN(k * 16.7) * 34) * u;
      const a = s.boil * (0.1 + 0.06 * hN(k * 17.9)) * (0.7 + 0.3 * Math.sin(t * 0.9 + k * 2.2));
      const gM = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
      gM.addColorStop(0, `rgba(226,236,228,${a})`);
      gM.addColorStop(1, 'rgba(226,236,228,0)');
      ctx.fillStyle = gM;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Frost ferns rooted on the walls and the base, branching inward; strokes 3-5 px, white-blue.
  if (s.frost > 0.02) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(216,233,248,${0.92 * s.frost})`;
    for (const cluster of frost) {
      for (const sg of cluster.segs) {
        const tp = ss(0, 1, s.frost * 2.2 - sg.order * 0.55);
        if (tp < 0.03) continue;
        const ex = sg.x + Math.cos(sg.a) * sg.len * tp;
        const ey = sg.y + Math.sin(sg.a) * sg.len * tp;
        const mx = sg.x + Math.cos(sg.a) * sg.len * 0.5 * tp
          + Math.cos(sg.a + Math.PI / 2) * sg.bend * sg.len * 0.35;
        const my = sg.y + Math.sin(sg.a) * sg.len * 0.5 * tp
          + Math.sin(sg.a + Math.PI / 2) * sg.bend * sg.len * 0.35;
        ctx.lineWidth = sg.w;
        ctx.beginPath();
        ctx.moveTo(sg.x, sg.y);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();
      }
    }
    // A few fine crystals hanging in the cold air.
    ctx.strokeStyle = `rgba(224,238,252,${0.6 * s.frost})`;
    ctx.lineWidth = 1.2 * u;
    const sc = ss(0.3, 1, s.frost);
    for (const c of airCrystals) {
      ctx.beginPath();
      for (let a = 0; a < 6; a++) {
        const an = c.rot + (a / 6) * Math.PI * 2;
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(an) * c.r0 * sc, c.y + Math.sin(an) * c.r0 * sc);
      }
      ctx.stroke();
    }
  }

  // Condensation droplets during the boil.
  if (s.cond > 0.03) {
    ctx.fillStyle = `rgba(222,236,228,${0.55 * s.cond})`;
    for (const d of droplets) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawJarGlass() {
  const { u, cx, r, cyD, ryD, benchY } = G;
  jarPath();
  ctx.strokeStyle = 'rgba(214,232,224,0.6)';
  ctx.lineWidth = 2.2 * u;
  ctx.stroke();
  // Left specular streak.
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 9 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r + 18 * u, benchY - 60 * u);
  ctx.lineTo(cx - r + 22 * u, cyD + 18 * u);
  ctx.stroke();
  // Chartreuse rim light on the right wall.
  ctx.strokeStyle = 'rgba(215,239,110,0.22)';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.moveTo(cx + r - 4 * u, cyD + 10 * u);
  ctx.lineTo(cx + r - 4 * u, benchY - 40 * u);
  ctx.stroke();
}

function drawHardware(s, t) {
  const { u, benchY, cx, r, px0, pw } = G;
  // Base collar and plate under the jar.
  ctx.fillStyle = '#3a3324';
  ctx.fillRect(cx - r - 16 * u, benchY - 12 * u, r * 2 + 32 * u, 12 * u);
  ctx.strokeStyle = '#5e4a28';
  ctx.lineWidth = 1.4 * u;
  ctx.strokeRect(cx - r - 16 * u, benchY - 12 * u, r * 2 + 32 * u, 12 * u);

  // Vacuum tube from the collar to the pump inlet.
  const vib = Math.sin(t * 21) * 1.6 * u * s.rate;
  ctx.strokeStyle = '#5e4a28';
  ctx.lineWidth = 7 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + r - 30 * u, benchY - 16 * u);
  ctx.bezierCurveTo(cx + r + 66 * u, benchY - 4 * u + vib, px0 + 26 * u, benchY - 58 * u, px0 + 40 * u, benchY - 146 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2 * u;
  ctx.stroke();

  // Flywheel, turning with the pump rate.
  const fx = px0 + pw * 0.5;
  const fy = benchY - 56 * u;
  const ang = wheelAngle(t);
  ctx.fillStyle = '#2a2418';
  ctx.beginPath();
  ctx.arc(fx, fy, 36 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b5a38';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();
  ctx.strokeStyle = '#8a6c3a';
  ctx.lineWidth = 3.4 * u;
  for (let k = 0; k < 4; k++) {
    const a = ang + k * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(fx + Math.cos(a) * 8 * u, fy + Math.sin(a) * 8 * u);
    ctx.lineTo(fx + Math.cos(a) * 31 * u, fy + Math.sin(a) * 31 * u);
    ctx.stroke();
  }
  ctx.fillStyle = '#c9a55e';
  ctx.beginPath();
  ctx.arc(fx + Math.cos(ang) * 31 * u, fy + Math.sin(ang) * 31 * u, 5.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6c3a';
  ctx.beginPath();
  ctx.arc(fx, fy, 9 * u, 0, Math.PI * 2);
  ctx.fill();

  // Status LED: lit while the pump runs.
  const on = s.rate > 0.04;
  ctx.beginPath();
  ctx.arc(px0 + pw - 16 * u, benchY - G.ph + 24 * u, on ? 9 * u : 4.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = on ? 'rgba(215,239,110,0.22)' : '#2c3326';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px0 + pw - 20 * u, benchY - G.ph + 24 * u, 4.5 * u, 0, Math.PI * 2);
  ctx.fillStyle = on ? '#d7ef6e' : '#3c4636';
  ctx.fill();
}

// --- DOM readouts, set from the same sim() as the drawing --------------------------------------
const setTxt = (el, str) => {
  if (el.__t !== str) {
    el.__t = str;
    el.textContent = str;
  }
};
function readouts(s) {
  setTxt(elP, `${s.p >= 100 ? Math.round(s.p) : s.p.toFixed(1)} mbar`);
  setTxt(elT, `${s.temp >= 0 ? '' : '-'}${Math.abs(s.temp).toFixed(1)} °C`);
  setTxt(elS, s.state);
  setTxt(btn, s.state === 'SEALED · IDLE' ? 'PUMP DOWN'
    : s.state === 'FROZEN · HOLDING' ? 'HOLDING' : 'PUMPING');
}

let clickAt = -1;
const start = () => {
  clickAt = performance.now();
};
btn.addEventListener('click', start);
stage.addEventListener('click', start);

function render(now) {
  const t = clickAt < 0 ? 0 : Math.max(0, (now - clickAt) / 1000);
  const s = sim(t);
  ctx.clearRect(0, 0, G.w, G.h);
  ctx.drawImage(bg, 0, 0, G.w, G.h);
  drawJarInterior(s, t);
  drawJarGlass();
  drawHardware(s, t);
  readouts(s);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
