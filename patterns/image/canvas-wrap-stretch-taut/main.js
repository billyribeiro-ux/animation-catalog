/**
 * Canvas wrap stretch taut. A pure function of one clock: the print face starts sagging over
 * its stretcher bars with slack folds hanging past the sides; the pull flattens the face while
 * the folds wrap around the bars; staples tap in around the sides, corner tucks seat and the
 * gallery shadow sharpens. At the end of the hold the canvas releases back to slack and loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRETCH = 2.4; // seconds of the main pull, sag easing from full slack
const SETTLE = 0.6; // seconds of final tensioning after the main pull
const STAPLE_IN = 0.9; // seconds in, when the first side staple taps
const STAPLE_GAP = 0.085; // seconds between side staple taps
const STAPLES_R = 18; // staples on the right side face
const BOTTOM_IN = 2.45; // seconds in, when the bottom staples start
const BOTTOM_GAP = 0.075; // seconds between bottom staple taps
const STAPLES_B = 10; // staples on the bottom face
const TUCK_AT = 3.05; // seconds in, when the first corner tuck seats
const TUCK_GAP = 0.1; // seconds between tucks
const TUCK_SET = 0.22; // seconds one tuck takes to seat
const HOLD_END = 6.4; // seconds in, when the taut canvas releases for the loop
const FADE = 0.7; // seconds of the release
const LOOP = 8.0; // seconds of the whole loop
const SAG_DIP = 24; // px the loose face hangs below the bottom bar at its centre
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.max(1, Math.min(window.devicePixelRatio || 1, 1.5));
const out = {
  ten: document.querySelector('[data-ten]'),
  sta: document.querySelector('[data-sta]'),
  chip: document.querySelector('[data-chip]'),
};

let W = 2;
let H = 2;
let F = { x: 0, y: 0, w: 10, h: 10, dr: 26, db: 20 };
let art = null;
let shadowC = null;
let washC = null;
let bgGrad = null;
let t0 = -1;
const shown = { ten: '', sta: '', chip: '' };

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * DPR));
  c.height = Math.max(2, Math.round(h * DPR));
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  return [c, g];
}

const easeIO = (q) => (q < 0.5 ? 4 * q * q * q : 1 - ((-2 * q + 2) ** 3) / 2);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function sagAt(t) {
  if (t <= 0) return 1;
  if (t < STRETCH) return 1 - 0.75 * easeIO(t / STRETCH);
  if (t < STRETCH + SETTLE) return 0.25 * (1 - easeIO((t - STRETCH) / SETTLE));
  return 0;
}

// Sag including the loop's release phase.
function sagE(x) {
  const rq = x >= HOLD_END ? Math.min(1, (x - HOLD_END) / FADE) : 0;
  const base = sagAt(Math.max(0, Math.min(x, HOLD_END)));
  return 1 - (1 - base) * (1 - rq);
}

// The print: a cold duotone of a moon over layered hills, painted once.
function buildArt(w, h) {
  const [c, g] = makeCanvas(w, h);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1c2c44');
  sky.addColorStop(0.62, '#3c5470');
  sky.addColorStop(1, '#51708c');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const rnd = mulberry(7);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(242,232,212,${0.2 + rnd() * 0.5})`;
    g.fillRect(rnd() * w, rnd() * h * 0.4, 2, 2);
  }
  const mx = w * 0.66;
  const my = h * 0.28;
  const mr = w * 0.15;
  const halo = g.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 2.6);
  halo.addColorStop(0, 'rgba(242,232,212,0.4)');
  halo.addColorStop(1, 'rgba(242,232,212,0)');
  g.fillStyle = halo;
  g.fillRect(mx - mr * 2.6, my - mr * 2.6, mr * 5.2, mr * 5.2);
  g.beginPath();
  g.arc(mx, my, mr, 0, Math.PI * 2);
  g.fillStyle = '#f2e8d4';
  g.fill();
  for (let i = 0; i < 7; i++) {
    g.fillStyle = 'rgba(242,232,212,0.09)';
    g.fillRect(0, h * (0.5 + i * 0.018), w, 1.5);
  }
  const hills = [
    { y: 0.66, amp: 0.05, col: '#24375a', ph: 1.1 },
    { y: 0.75, amp: 0.07, col: '#1b2a44', ph: 2.6 },
    { y: 0.86, amp: 0.05, col: '#141f33', ph: 4.2 },
  ];
  hills.forEach(({ y, amp, col, ph }) => {
    g.beginPath();
    g.moveTo(0, h * (y + amp * Math.sin(ph)));
    for (let k = 1; k <= 24; k++) {
      const u = k / 24;
      g.lineTo(w * u, h * (y + amp * Math.sin(ph + u * 5.2)));
    }
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.closePath();
    g.fillStyle = col;
    g.fill();
  });
  return c;
}

function buildShadow(w, h) {
  const pad = 45;
  const c = document.createElement('canvas');
  c.width = Math.round((w + pad * 2) * DPR);
  c.height = Math.round((h + pad * 2) * DPR);
  const g = c.getContext('2d');
  g.scale(DPR, DPR);
  g.filter = 'blur(16px)';
  g.beginPath();
  g.roundRect(pad, pad, w, h, 10);
  g.fillStyle = 'rgba(28,30,34,0.5)';
  g.fill();
  return c;
}

function buildWash() {
  const size = 560;
  const [c, g] = makeCanvas(size, size);
  const grd = g.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,252,244,0.55)');
  grd.addColorStop(1, 'rgba(255,252,244,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return c;
}

// Staples are scheduled once; positions derive from the frame at draw time.
const STAPLES = [];
for (let i = 0; i < STAPLES_R; i++) STAPLES.push({ side: 'r', k: i, at: STAPLE_IN + i * STAPLE_GAP });
for (let j = 0; j < STAPLES_B; j++) STAPLES.push({ side: 'b', k: j, at: BOTTOM_IN + j * BOTTOM_GAP });

const TOTAL_STAPLES = STAPLES_R + STAPLES_B;

function layout() {
  const r = stage.getBoundingClientRect();
  W = Math.max(2, Math.round(r.width));
  H = Math.max(2, Math.round(r.height));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const fw = Math.min(W * 0.52, 500);
  const fh = Math.min(H * 0.72, 540);
  const dr = 26;
  const db = 20;
  F = {
    x: Math.round((W - fw - dr * 2) / 2) + dr,
    y: Math.round((H - fh - db) / 2) - 6,
    w: Math.round(fw),
    h: Math.round(fh),
    dr,
    db,
  };
  art = buildArt(F.w, F.h);
  shadowC = buildShadow(F.w + dr * 2, F.h + db);
  washC = buildWash();
  bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#f0efeb');
  bgGrad.addColorStop(1, '#e5e3de');
}

function setText(key, el, value) {
  if (shown[key] !== value) {
    shown[key] = value;
    el.textContent = value;
  }
}

function drawStaple(x, y, flashQ) {
  ctx.fillStyle = '#d8dce2';
  ctx.beginPath();
  ctx.roundRect(x - 4.5, y - 2, 9, 4, 1.5);
  ctx.fill();
  ctx.fillStyle = '#8d949e';
  ctx.fillRect(x - 2.5, y - 0.5, 5, 1);
  if (flashQ < 1) {
    ctx.beginPath();
    ctx.arc(x, y, 7 + flashQ * 11, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(194,58,40,${(1 - flashQ) * 0.7})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function render(t) {
  const relQ = t >= HOLD_END ? Math.min(1, (t - HOLD_END) / FADE) : 0;
  const sag = sagE(t);
  const sagL = sagE(t - 0.09);
  const sagR = sagE(t - 0.18);
  const sagB = sagE(t - 0.27);
  const tight = 1 - sag;

  // Gallery wall and floor.
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.75;
  ctx.drawImage(washC, F.x + F.w / 2 - 280, F.y + F.h / 2 - 280, 560, 560);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#dfddd6';
  ctx.fillRect(0, H - 72, W, 72);
  ctx.fillStyle = 'rgba(40,38,30,0.12)';
  ctx.fillRect(0, H - 72, W, 1);

  // Gallery shadow: soft and thrown while slack, tight against the frame when taut.
  const ox = 20 - 12 * tight;
  const oy = 26 - 16 * tight;
  ctx.globalAlpha = 0.5 + 0.25 * tight;
  ctx.drawImage(shadowC, F.x - F.dr - 45 + ox, F.y - 45 + oy, shadowC.width / DPR, shadowC.height / DPR);
  ctx.globalAlpha = 1;

  // Side and bottom faces of the stretcher box (wood), then the canvas wrap bands.
  const faces = [
    [F.x - F.dr, F.y, F.dr, F.h, '#8f6d44'],
    [F.x + F.w, F.y, F.dr, F.h, '#8f6d44'],
    [F.x - F.dr, F.y + F.h, F.w + F.dr * 2, F.db, '#7e5f39'],
  ];
  faces.forEach(([x, y, w, h, col]) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  });
  ctx.strokeStyle = 'rgba(60,45,25,0.25)';
  ctx.lineWidth = 1;
  [F.x - F.dr * 0.5, F.x + F.w + F.dr * 0.5].forEach((gx) => {
    ctx.beginPath();
    ctx.moveTo(gx - 4, F.y + 6);
    ctx.lineTo(gx - 4, F.y + F.h - 6);
    ctx.moveTo(gx + 4, F.y + 10);
    ctx.lineTo(gx + 4, F.y + F.h - 10);
    ctx.stroke();
  });
  const wrapR = 4 + (F.dr - 8) * (1 - sagR);
  const wrapL = 4 + (F.dr - 8) * (1 - sagL);
  const wrapB = 3 + (F.db - 6) * (1 - sagB);
  ctx.fillStyle = '#d9cfba';
  ctx.fillRect(F.x + F.w, F.y + 2, wrapR, F.h - 4);
  ctx.fillRect(F.x - wrapL, F.y + 2, wrapL, F.h - 4);
  ctx.fillRect(F.x - F.dr + 2, F.y + F.h, F.w + F.dr * 2 - 4, wrapB);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(F.x + F.w, F.y + 2, 1.5, F.h - 4);
  ctx.fillRect(F.x - 1.5, F.y + 2, 1.5, F.h - 4);

  // The face: slices of the print, sagging at the centre while slack.
  const N = 42;
  const slice = F.w / N;
  for (let j = 0; j < N; j++) {
    const u = (j + 0.5) / N;
    const dip = sag * SAG_DIP * Math.sin(Math.PI * u) + sag * 3.5 * Math.sin(u * 15 + t * 0.8);
    ctx.drawImage(
      art,
      j * slice * DPR,
      0,
      (slice + 1) * DPR,
      F.h * DPR,
      F.x + j * slice,
      F.y + dip,
      slice + 1,
      F.h,
    );
  }

  // Catenary shading across the slack face, plus a shadow slipping from the top bar.
  [0.34, 0.62].forEach((fy, bi) => {
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
      const u = k / 40;
      const x = F.x + u * F.w;
      const y = F.y + F.h * fy + sag * 46 * Math.sin(Math.PI * u) + bi * 6;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    for (let k = 40; k >= 0; k--) {
      const u = k / 40;
      ctx.lineTo(F.x + u * F.w, F.y + F.h * fy + sag * 46 * Math.sin(Math.PI * u) + 20);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(12,16,24,${0.16 * sag})`;
    ctx.fill();
  });
  const topSh = ctx.createLinearGradient(0, F.y, 0, F.y + 22);
  topSh.addColorStop(0, `rgba(10,14,22,${0.2 * sag})`);
  topSh.addColorStop(1, 'rgba(10,14,22,0)');
  ctx.fillStyle = topSh;
  ctx.fillRect(F.x, F.y, F.w, 22);
  ctx.strokeStyle = 'rgba(70,58,40,0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(F.x + 0.5, F.y + 0.5, F.w - 1, F.h - 1);

  // Slack folds hanging past the side bars, shrinking as the wrap takes them.
  [sagL, sagR].forEach((sg, side) => {
    const wl = 8 + 56 * sg;
    const x0 = side === 0 ? F.x - F.dr - wl : F.x + F.w + F.dr;
    ctx.fillStyle = '#d3c7b1';
    ctx.fillRect(x0, F.y + 8, wl, F.h - 34);
    ctx.fillStyle = 'rgba(88,74,52,0.18)';
    ctx.fillRect(side === 0 ? x0 + wl * 0.35 : x0 + wl * 0.6, F.y + 8, wl * 0.12, F.h - 34);
    ctx.fillRect(side === 0 ? x0 + wl * 0.7 : x0 + wl * 0.25, F.y + 8, wl * 0.1, F.h - 34);
    if (sg > 0.25) {
      const drop = 34 * sg;
      ctx.beginPath();
      ctx.moveTo(x0, F.y + F.h - 26);
      ctx.bezierCurveTo(
        x0 + wl * 0.2,
        F.y + F.h - 26 + drop,
        x0 + wl * 0.55,
        F.y + F.h - 26 + drop * 0.7,
        x0 + wl,
        F.y + F.h - 26 + drop * 0.3,
      );
      ctx.lineTo(x0 + wl, F.y + F.h - 26);
      ctx.closePath();
      ctx.fillStyle = '#cdc0a8';
      ctx.fill();
    }
  });

  // Staples tap in around the sides.
  const stapleA = 1 - relQ;
  let placed = 0;
  STAPLES.forEach((s) => {
    if (t >= s.at) placed++;
    if (t < s.at || stapleA <= 0.05) return;
    let x;
    let y;
    if (s.side === 'r') {
      x = F.x + F.w + F.dr * 0.5;
      y = F.y + F.h * (0.06 + (0.88 * s.k) / (STAPLES_R - 1));
    } else {
      y = F.y + F.h + F.db * 0.5;
      x = F.x - F.dr + 16 + ((F.w + F.dr * 2 - 32) * s.k) / (STAPLES_B - 1);
    }
    ctx.globalAlpha = stapleA;
    drawStaple(x, y, (t - s.at) / 0.25);
    ctx.globalAlpha = 1;
  });

  // Corner tucks seat last.
  const tuckA = 1 - relQ;
  const corners = [
    [F.x, F.y, 1, 1],
    [F.x + F.w, F.y, -1, 1],
    [F.x, F.y + F.h, 1, -1],
    [F.x + F.w, F.y + F.h, -1, -1],
  ];
  corners.forEach(([cx, cy, sx, sy], k) => {
    const at = TUCK_AT + k * TUCK_GAP;
    if (t < at || tuckA <= 0.05) return;
    const q = clamp01((t - at) / TUCK_SET);
    const s = 22 * (0.3 + 0.7 * q);
    ctx.globalAlpha = tuckA * Math.min(1, q * 1.6);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + sx * s, cy);
    ctx.lineTo(cx, cy + sy * s);
    ctx.closePath();
    ctx.fillStyle = 'rgba(207,196,174,0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,58,40,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + sx * s, cy);
    ctx.lineTo(cx, cy + sy * s);
    ctx.stroke();
    ctx.globalAlpha = 1;
  });

  // Readouts agree with the drawing in every frame.
  const tension = Math.round((1 - sag) * 100);
  const disp = relQ > 0.02 ? Math.round(TOTAL_STAPLES * (1 - relQ)) : placed;
  const chip = relQ > 0.02 ? 'SLACK' : t < 1.25 ? 'SLACK' : t < 2.95 ? 'STRETCHING' : 'TAUT · GALLERY READY';
  setText('ten', out.ten, `${tension}%`);
  setText('sta', out.sta, `${String(disp).padStart(2, '0')} / ${TOTAL_STAPLES}`);
  setText('chip', out.chip, chip);
}

function frame(now) {
  const t = ((now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(stage);
layout();
render(0);

document.fonts.ready.then(() => {
  t0 = performance.now();
  requestAnimationFrame(frame);
});
