/**
 * Red cell capillary file — a warm plasma canvas simulation. Discs drift in from the
 * left, queue single-file at a capillary narrower than themselves, fold into a slipper,
 * squeeze through and spring round again on the far side. Every cell rides the same path
 * with its own clock offset, so the whole file is a pure function of the time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 12; // seconds for one cell's full journey, and the loop
const DISC_R = 66; // radius of a round cell at unit scale
const TUBE_H = 64; // inner height of the capillary at unit scale
const MOUTH = 0.3; // capillary entrance, fraction of the width
const EXIT = 0.72; // capillary exit, fraction of the width
const B = [0, 1.6, 4.2, 5.1, 6.35, 7.0, 8.3, 12]; // stage boundaries per cell — a quicker
// squeeze and spring, so released cells pull clear of the exit while the file still feeds
// Seconds each cell trails the leader: wide gaps at the head so the released discs leave
// the exit separated, tighter at the tail so the queue still arrives as one group.
const OFFSETS = [0, 0.5, 1.0, 1.5, 1.78, 2.04, 2.28, 2.5, 2.7, 2.88];
const LEAD = 1.0; // leader's phase offset into the journey
// ----------------------------------------------------------------------------------------------

const CELLS = OFFSETS.length;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, k) => a + (b - a) * k;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-count]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let mx = 0;
let ex = 0;
let cyT = 0;
let bg = null;
let glow = null;
let lastCount = -1;

// Disc blob chain (DX/DR, DR as a share of DISC_R) and slipper blob chain (SX/SR in px),
// morphed by the fold factor.
const DX = [];
const DR = [];
const SX = [-64, -48, -32, -16, 0, 16, 32, 46, 58];
const SR = [9, 14, 17.5, 19.5, 20, 19.5, 17.5, 14, 9];
for (let j = 0; j < 9; j++) {
  DX.push((j - 4) * 11);
  DR.push(0.55 + 0.12 * Math.cos((j - 4) * 0.8));
}
const SEED_A = [];
const SEED_B = [];
const SEED_C = [];
for (let i = 0; i < CELLS; i++) {
  SEED_A.push(Math.random() * 2 - 1);
  SEED_B.push(Math.random() * Math.PI * 2);
  SEED_C.push(Math.random() * 2 - 1);
}
const SPECKS = [];
const SQUIG = [];
for (let i = 0; i < 26; i++) SPECKS.push({ nx: Math.random(), ny: Math.random(), spd: 0.5 + Math.random(), r: 1.4 + Math.random() * 1.8 });
for (let i = 0; i < 9; i++) SQUIG.push({ nx: 0.78 + Math.random() * 0.19, ny: 0.4 + Math.random() * 0.48, len: 26 + Math.random() * 46, ph: Math.random() * 6 });
const NUC_UP = [0.22, 0.52, 0.8];
const NUC_DN = [0.32, 0.62, 0.88];

function paintPlasma() {
  const g = document.createElement('canvas');
  g.width = Math.ceil(w);
  g.height = Math.ceil(h);
  const c = g.getContext('2d');
  const rand = (() => {
    let s = 11;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  })();
  const base = c.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#180a0d');
  base.addColorStop(1, '#251012');
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 50 + rand() * 120;
    const gr = c.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255, 126, 92, 0.08)');
    gr.addColorStop(1, 'rgba(255, 126, 92, 0)');
    c.fillStyle = gr;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  const vg = c.createRadialGradient(w * 0.55, h * 0.6, Math.min(w, h) * 0.25, w * 0.55, h * 0.6, Math.hypot(w, h) * 0.62);
  vg.addColorStop(0, 'rgba(12, 4, 6, 0)');
  vg.addColorStop(1, 'rgba(12, 4, 6, 0.6)');
  c.fillStyle = vg;
  c.fillRect(0, 0, w, h);
  return g;
}

function paintGlow() {
  const g = document.createElement('canvas');
  g.width = 320;
  g.height = 180;
  const c = g.getContext('2d');
  const gr = c.createRadialGradient(160, 90, 0, 160, 90, 160);
  gr.addColorStop(0, 'rgba(255, 150, 90, 0.5)');
  gr.addColorStop(1, 'rgba(255, 150, 90, 0)');
  c.fillStyle = gr;
  c.fillRect(0, 0, 320, 180);
  return g;
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(1.3, Math.max(0.72, Math.min(w / 1280, h / 720)));
  mx = w * MOUTH;
  ex = w * EXIT;
  cyT = h * 0.7;
  bg = paintPlasma();
  glow = paintGlow();
}

function stageOf(ph) {
  for (let k = 6; k >= 0; k--) if (ph >= B[k]) return k;
  return 0;
}

function cellState(i, T) {
  const ph = ((T + LEAD - OFFSETS[i]) % LOOP + LOOP) % LOOP;
  const k = stageOf(ph);
  const e = (ph - B[k]) / (B[k + 1] - B[k]);
  let x = 0;
  let fold = 0;
  let yOff = 0;
  let wob = 0;
  let al = 1;
  if (k === 0) {
    x = lerp(-80 * u, mx - 330 * u, 1 - (1 - e) * (1 - e));
    al = ease(e / 0.18);
  } else if (k === 1) x = mx - 330 * u + 290 * u * ease(e);
  else if (k === 2) {
    x = lerp(mx - 40 * u, mx + 30 * u, ease(e));
    fold = ease(e);
  } else if (k === 3) {
    x = lerp(mx + 30 * u, ex + 26 * u, ease(e));
    fold = 1;
  } else if (k === 4) {
    x = lerp(ex + 26 * u, ex + 110 * u, e); // springing while the flow carries them: no pile
    fold = 1 - e;
    wob = Math.sin(e * Math.PI * 2.4) * (1 - e);
  } else if (k === 5) {
    x = lerp(ex + 110 * u, w - 10 * u, e); // steady drift separates the discs and carries them off
    yOff = SEED_A[i] * (12 + 105 * ease(e)) * u;
    x += Math.sin(SEED_B[i] + e * 4) * 7 * u;
    al = 1 - ease((e - 0.8) / 0.2);
  } else x = w + 160 * u;
  const y = cyT + yOff + (fold > 0.5 ? Math.sin(x * 0.05 + T * 2.2) * 1.6 * u : 0);
  const rot = SEED_C[i] * 0.14 * (1 - fold);
  return { k, x, y, fold, wob, rot, al };
}

function drawVessel() {
  const ty1 = cyT - (TUBE_H / 2) * u;
  const ty2 = cyT + (TUBE_H / 2) * u;
  ctx.strokeStyle = 'rgba(138, 57, 68, 0.95)';
  ctx.lineWidth = 4 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, cyT - 60 * u);
  ctx.quadraticCurveTo(mx * 0.45, cyT - 98 * u, mx - 96 * u, cyT - 80 * u);
  ctx.quadraticCurveTo(mx - 34 * u, cyT - 64 * u, mx, ty1);
  ctx.moveTo(-8, cyT + 150 * u);
  ctx.quadraticCurveTo(mx * 0.5, cyT + 140 * u, mx - 96 * u, cyT + 80 * u);
  ctx.quadraticCurveTo(mx - 34 * u, cyT + 64 * u, mx, ty2);
  ctx.moveTo(ex, ty1);
  ctx.quadraticCurveTo(ex + 34 * u, cyT - 72 * u, ex + 96 * u, cyT - 100 * u);
  ctx.moveTo(ex, ty2);
  ctx.quadraticCurveTo(ex + 34 * u, cyT + 72 * u, ex + 96 * u, cyT + 100 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 186, 150, 0.28)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(mx, ty1 + 3 * u);
  ctx.lineTo(ex, ty1 + 3 * u);
  ctx.moveTo(mx, ty2 - 3 * u);
  ctx.lineTo(ex, ty2 - 3 * u);
  ctx.stroke();
  ctx.fillStyle = 'rgba(107, 39, 49, 0.9)';
  for (const s of NUC_UP) {
    ctx.beginPath();
    ctx.ellipse(lerp(mx, ex, s), ty1 - 9 * u, 15 * u, 8 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of NUC_DN) {
    ctx.beginPath();
    ctx.ellipse(lerp(mx, ex, s), ty2 + 9 * u, 15 * u, 8 * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(240, 164, 140, 0.13)';
  ctx.lineWidth = 2 * u;
  for (const s of SQUIG) {
    const x0 = s.nx * w;
    const y0 = s.ny * h;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + s.len * 0.5 * u, y0 + Math.sin(s.ph) * 12 * u, x0 + s.len * u, y0 + Math.cos(s.ph) * 8 * u);
    ctx.stroke();
  }
}

function drawCell(st) {
  if (st.x < -140 * u || st.x > w + 140 * u) return;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.rot);
  if (st.wob) ctx.scale(1 - st.wob * 0.45, 1 + st.wob);
  const fm = st.fold;
  ctx.globalAlpha = 0.96 * st.al;
  ctx.fillStyle = '#ad2a40';
  ctx.beginPath();
  for (let j = 0; j < 9; j++) {
    const bxj = lerp(DX[j], SX[j], fm) * u;
    const brj = lerp(DR[j] * DISC_R, SR[j], fm) * u;
    ctx.moveTo(bxj + brj, 0);
    ctx.arc(bxj, 0, brj, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.globalAlpha = st.al;
  ctx.lineWidth = 2.4 * u;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let j = 0; j < 9; j++) {
    const bxj = lerp(DX[j], SX[j], fm) * u;
    const brj = lerp(DR[j] * DISC_R, SR[j], fm) * u;
    if (j === 0) ctx.moveTo(bxj, -brj * 0.8);
    else ctx.lineTo(bxj, -brj * 0.8);
  }
  ctx.strokeStyle = 'rgba(255, 196, 172, 0.42)';
  ctx.stroke();
  ctx.beginPath();
  for (let j = 0; j < 9; j++) {
    const bxj = lerp(DX[j], SX[j], fm) * u;
    const brj = lerp(DR[j] * DISC_R, SR[j], fm) * u;
    if (j === 0) ctx.moveTo(bxj, brj * 0.8);
    else ctx.lineTo(bxj, brj * 0.8);
  }
  ctx.strokeStyle = 'rgba(84, 12, 26, 0.38)';
  ctx.stroke();
  if (fm < 0.55) {
    const dim = 1 - fm / 0.55;
    ctx.fillStyle = `rgba(110, 18, 36, ${0.62 * dim})`;
    ctx.beginPath();
    ctx.ellipse(2 * u, 2 * u, DISC_R * u * 0.48, DISC_R * u * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render(T) {
  ctx.drawImage(bg, 0, 0, w, h);
  ctx.globalAlpha = 0.14 + 0.06 * Math.sin(T * 0.8);
  ctx.drawImage(glow, mx - 80 * u, cyT - 300 * u, ex - mx + 320 * u, 600 * u);
  ctx.globalAlpha = 1;
  drawVessel();
  ctx.fillStyle = 'rgba(237, 162, 137, 0.3)';
  for (const s of SPECKS) {
    const sx = ((s.nx * w + T * 26 * u * s.spd) % (w + 60)) - 30;
    const sy = (0.3 + s.ny * 0.66) * h;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r * u, 0, Math.PI * 2);
    ctx.fill();
  }
  let transit = 0;
  let queued = 0;
  for (let i = 0; i < CELLS; i++) {
    const st = cellState(i, T);
    if (st.k === 6) continue;
    if (st.k === 2 || st.k === 3) transit++; // still in the capillary; past the exit is through
    else if (st.k <= 1) queued++;
    drawCell(st);
  }
  // Vessel junction at the left edge: entering cells slide out from behind it.
  ctx.fillStyle = '#200e11';
  ctx.beginPath();
  ctx.ellipse(0, cyT, 42 * u, 195 * u, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(138, 57, 68, 0.9)';
  ctx.lineWidth = 4 * u;
  ctx.beginPath();
  ctx.ellipse(0, cyT, 42 * u, 195 * u, 0, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 186, 150, 0.22)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.ellipse(0, cyT, 34 * u, 186 * u, 0, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  let label;
  if (transit > 0) label = `${transit} in transit · single file`;
  else if (queued > 0) label = 'Queue at the mouth · none through yet';
  else label = 'Through · discs round again';
  if (label !== lastCount) {
    chip.textContent = label;
    lastCount = label;
  }
}

function frame(now) {
  render((now / 1000) % LOOP);
  requestAnimationFrame(frame);
}
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
