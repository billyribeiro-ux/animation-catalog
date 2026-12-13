/**
 * Tardigrade tun curl — a pure canvas 2D life-cycle loop. The animal ambles across macro
 * moss on eight stubby legs, desiccates and folds into a dry tun when the drought comes,
 * then rehydrates and unfolds plump again as rain falls. Every frame is a pure function of
 * the clock, so the loop warms up, wraps and resizes without keeping state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 13.6; // seconds for the full wet → dry → wet cycle
const STRIDES = 19; // leg strides per loop (an integer keeps the loop seamless)
const AMBLE_END = 4.0; // ambling until the drought begins
const CURL_AT = 4.2; // curling into the tun starts
const RAIN_AT = 7.3; // rain returns
const UNFOLD_END = 9.6; // fully unfolded again
const ZOOM = 1.55; // macro push-in while the animal is a tun
const BODY_LEN = 430; // body length in px at unit scale
const BODY_W = 146; // full body width in px at unit scale
const SEGS = 16; // segments along the spine
const LEG_AT = [0.14, 0.32, 0.5, 0.68]; // spine positions of the four leg pairs
// ----------------------------------------------------------------------------------------------

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (v) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, k) => a + (b - a) * k;
const mix3 = (a, b, k) => [
  Math.round(lerp(a[0], b[0], k)),
  Math.round(lerp(a[1], b[1], k)),
  Math.round(lerp(a[2], b[2], k)),
];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chip = document.querySelector('[data-state]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let cx = 0;
let cy = 0;
let bgDry = null;
let bgLush = null;
let lastLabel = '';

const DROPS = [];
const BEADS = [];
const GRAIN = [];
const WRINKLE_AT = [];
for (let i = 0; i < 36; i++) DROPS.push({ nx: Math.random(), ny: Math.random(), spd: 0.55 + Math.random() * 0.5, len: 13 + Math.random() * 18 });
for (let i = 0; i < 26; i++) BEADS.push({ nx: Math.random(), ny: 0.6 + Math.random() * 0.37, r: 1.6 + Math.random() * 3.2 });
for (let i = 0; i < 46; i++) GRAIN.push({ s: 0.07 + Math.random() * 0.86, n: (Math.random() - 0.5) * 1.1, r: 0.9 + Math.random() * 1.6 });
for (let i = 0; i < 9; i++) WRINKLE_AT.push(0.12 + (i / 8) * 0.76);

const px = new Float64Array(SEGS);
const py = new Float64Array(SEGS);
const pr = new Float64Array(SEGS);
const pa = new Float64Array(SEGS);

function paintMoss(dry) {
  const W = Math.ceil(w * 1.4);
  const H = Math.ceil(h * 1.65);
  const g = document.createElement('canvas');
  g.width = W;
  g.height = H;
  const c = g.getContext('2d');
  const rand = rng(7);
  const P = {
    top: mix3([13, 26, 16], [24, 22, 14], dry),
    bot: mix3([21, 39, 27], [33, 30, 20], dry),
    blob: mix3([44, 94, 54], [80, 74, 46], dry),
    blade: mix3([62, 120, 68], [108, 99, 57], dry),
    hi: mix3([112, 170, 98], [152, 140, 86], dry),
    shaft: mix3([190, 230, 150], [214, 202, 150], dry),
  };
  const base = c.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, rgba(P.top, 1));
  base.addColorStop(1, rgba(P.bot, 1));
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 16; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = (50 + rand() * 90) * (W / 1280 + 0.4);
    const gr = c.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(P.blob, 0.34));
    gr.addColorStop(1, rgba(P.blob, 0));
    c.fillStyle = gr;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  const sh = c.createRadialGradient(W * 0.74, -H * 0.1, 0, W * 0.74, -H * 0.1, H * 1.05);
  sh.addColorStop(0, rgba(P.shaft, 0.17 - dry * 0.06));
  sh.addColorStop(1, rgba(P.shaft, 0));
  c.fillStyle = sh;
  c.fillRect(0, 0, W, H);
  const blade = (x, yb, len, bend, wdt, col, a) => {
    c.strokeStyle = rgba(col, a);
    c.lineWidth = wdt;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, yb);
    c.quadraticCurveTo(x + bend * 0.25, yb - len * 0.55, x + bend, yb - len);
    c.stroke();
  };
  for (let i = 0; i < 210; i++) {
    const x = rand() * W;
    const yb = H * (0.52 + rand() * 0.5);
    blade(x, yb, 26 + rand() * 86, (rand() - 0.5) * 64, 1.8 + rand() * 3.2, rand() < 0.22 ? P.hi : P.blade, 0.45 + rand() * 0.45);
  }
  for (let i = 0; i < 26; i++) {
    const x = rand() * W;
    blade(x, -6, 36 + rand() * 90, (rand() - 0.5) * 70, 1.6 + rand() * 2.6, P.blade, 0.4 + rand() * 0.3);
  }
  for (let i = 0; i < 24; i++) {
    const x = rand() < 0.5 ? rand() * W * 0.3 : W - rand() * W * 0.3;
    blade(x, H * (0.86 + rand() * 0.16), 90 + rand() * 90, (rand() - 0.5) * 90, 6 + rand() * 5, P.blade, 0.6 + rand() * 0.3);
  }
  return g;
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(1.3, Math.max(0.72, Math.min(w / 1280, h / 720)));
  cx = w * 0.655;
  cy = h * 0.56;
  bgDry = paintMoss(1);
  bgLush = paintMoss(0);
}

function poseAt(t) {
  const dry = ease((t - AMBLE_END) / 1.1) * (1 - ease((t - 7.7) / 1.2));
  const curl = ease((t - CURL_AT) / 0.7) * (1 - ease((t - 7.6) / (UNFOLD_END - 7.6)));
  let plump;
  if (t < AMBLE_END) plump = 1 + Math.sin(t * 2.2) * 0.015;
  else if (t < 7.6) plump = 1 - 0.28 * ease((t - AMBLE_END) / 0.9);
  else if (t < 9.0) plump = 0.72 + 0.42 * ease((t - 7.6) / 1.4);
  else plump = 1.14 - 0.14 * ease((t - 9.0) / 0.8) + Math.sin(t * 2.2) * 0.012;
  const lush = 1 - 0.88 * ease((t - AMBLE_END) / 0.8) * (1 - ease((t - RAIN_AT) / 0.9));
  const rain = ease((t - RAIN_AT) / 0.7) * (1 - ease((t - 8.6) / 0.6));
  const wet = ease((t - RAIN_AT) / 0.9) * (1 - ease((t - 11.8) / 1.4));
  return { dry, curl, plump, lush, rain, wet };
}

function render(t) {
  const p = poseAt(t);
  const ce = ease(p.curl);
  const amp = 1 - ce;
  const strideT = ((t * STRIDES) / LOOP) * Math.PI * 2;
  const lenScale = 1 + Math.max(0, p.plump - 1) * 1.15;
  const LEN = BODY_LEN * u * lenScale;
  const W2 = BODY_W * u;
  const drift = Math.sin((t / LOOP) * Math.PI * 6) * 13 * u * amp;
  const bob = Math.sin(strideT * 2) * 3 * u * amp;
  const zoom = 1 + (ZOOM - 1) * ce;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  const bw = w * 1.4;
  const bh = h * 1.65;
  ctx.drawImage(bgDry, -w * 0.2, -h * 0.35, bw, bh);
  if (p.lush > 0.01) {
    ctx.globalAlpha = p.lush;
    ctx.drawImage(bgLush, -w * 0.2, -h * 0.35, bw, bh);
    ctx.globalAlpha = 1;
  }
  if (p.rain > 0.02) {
    ctx.strokeStyle = `rgba(176, 214, 238, ${0.52 * p.rain})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const d of DROPS) {
      const cyc = d.ny + t * d.spd * 0.12;
      const yy = (cyc % 1) * h;
      const xx = d.nx * w - (cyc % 1) * 14;
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx + 2.4, yy + d.len * u);
    }
    ctx.stroke();
  }
  if (p.wet > 0.02) {
    ctx.globalAlpha = p.wet * 0.62;
    for (const b of BEADS) {
      ctx.fillStyle = 'rgba(196, 228, 244, 0.7)';
      ctx.beginPath();
      ctx.arc(b.nx * w, b.ny * h, b.r * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(240, 250, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(b.nx * w - b.r * u * 0.3, b.ny * h - b.r * u * 0.35, b.r * u * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Spine: a straight ambling posture blended onto the curled tun. The curled pose folds
  // the spine into a tight three-pass serpentine whose passes overlap, so the tun reads
  // as one closed, lumpy barrel with the legs tucked in — no hole through its middle.
  const HALF = LEN * 0.23; // half width of the folded barrel
  const rMid = (W2 / 2) * p.plump * (1 - 0.42 * ce); // mid-body radius while curling
  const ROW = rMid * 1.12; // pass spacing: passes overlap and fuse into one solid barrel
  for (let i = 0; i < SEGS; i++) {
    const sI = i / (SEGS - 1);
    const wProf = Math.sin(Math.PI * (0.08 + 0.84 * sI));
    const r = (W2 / 2) * wProf * p.plump * (1 - 0.42 * ce);
    const exX = cx - LEN * 0.48 + sI * LEN * 0.96 + drift;
    const exY = cy - Math.sin(sI * Math.PI) * LEN * 0.055 + Math.sin(sI * 6.5 - strideT * 1.1) * 4 * u * amp + bob;
    const pass = Math.max(0, sI * 3 - 0.001); // three passes: top →, middle ←, bottom →
    const k = Math.min(2, Math.floor(pass));
    const f = pass - k;
    const qX = cx + (k === 1 ? HALF - 2 * HALF * f : -HALF + 2 * HALF * f);
    const qY = cy + (k - 1) * ROW;
    px[i] = lerp(exX, qX, ce);
    py[i] = lerp(exY, qY, ce);
    pr[i] = Math.max(1, r);
  }
  for (let i = 0; i < SEGS; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(SEGS - 1, i + 1);
    pa[i] = Math.atan2(py[b] - py[a], px[b] - px[a]);
  }

  const bodyCol = mix3([142, 178, 118], [188, 170, 118], p.dry);
  const darkCol = mix3([46, 74, 42], [98, 86, 55], p.dry);
  const legCol = mix3([96, 128, 82], [140, 124, 80], p.dry);
  const perp = (i, sign) => {
    const s = Math.sin(pa[i]);
    const c0 = Math.cos(pa[i]);
    let nx = -s;
    let ny = c0;
    if (ny < 0) {
      nx = s;
      ny = -c0;
    }
    return [nx * sign, ny * sign];
  };
  function leg(k, far) {
    const fi = LEG_AT[k] * (SEGS - 1);
    const i0 = Math.min(SEGS - 2, Math.floor(fi));
    const fr = fi - i0;
    const x = lerp(px[i0], px[i0 + 1], fr);
    const y = lerp(py[i0], py[i0 + 1], fr);
    const r = lerp(pr[i0], pr[i0 + 1], fr);
    const n = perp(i0, 1);
    const sx = x + n[0] * r * 0.72;
    const sy = y + n[1] * r * 0.72;
    const phase = k * 1.7 + (far ? 1.1 : 0);
    const swing = Math.sin(strideT + phase) * 0.55 * amp;
    const lift = Math.max(0, Math.sin(strideT + phase + 0.9)) * 0.3 * amp;
    const legLen = LEN * 0.17 * (1 - 0.85 * ce);
    const fx = sx + Math.sin(swing) * legLen * 0.55;
    const fy = sy + Math.cos(swing) * legLen * (1 - lift);
    ctx.strokeStyle = rgba(legCol, far ? 0.5 : 0.78);
    ctx.lineWidth = Math.max(1.5, r * 0.34);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + (fx - sx) * 0.35, sy + (fy - sy) * 0.5, fx, fy);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 4 * u, fy + 3 * u);
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx - 2 * u, fy + 4 * u);
    ctx.stroke();
  }

  for (let k = 0; k < 4; k++) leg(k, true);
  ctx.fillStyle = rgba(darkCol, 0.9);
  for (let i = 0; i < SEGS; i++) {
    ctx.beginPath();
    ctx.ellipse(px[i], py[i], pr[i] * 1.1, pr[i] * 1.02, pa[i], 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = rgba(bodyCol, 0.5);
  for (let i = 0; i < SEGS; i++) {
    ctx.beginPath();
    ctx.ellipse(px[i], py[i], pr[i], pr[i] * 0.93, pa[i], 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = rgba([228, 242, 200], 0.2 + 0.16 * (1 - p.dry));
  ctx.lineWidth = 1.6;
  for (let i = 1; i < SEGS - 1; i++) {
    if (pr[i] < 5) continue;
    ctx.beginPath();
    ctx.ellipse(px[i], py[i] - pr[i] * 0.3, pr[i] * 0.72, pr[i] * 0.4, pa[i], 0, Math.PI * 2);
    ctx.stroke();
  }

  const organA = 1 - ce * 0.75;
  const n0 = perp(1, 1);
  const ox = px[1] + n0[0] * pr[1] * 0.12;
  const oy = py[1] + n0[1] * pr[1] * 0.12;
  ctx.fillStyle = rgba([74, 100, 58], 0.5 * organA);
  ctx.beginPath();
  ctx.arc(ox, oy, pr[1] * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba([166, 196, 136], 0.34 * organA);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ox, oy, pr[1] * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = rgba([124, 90, 42], 0.32 * organA);
  for (let g2 = 0; g2 < 7; g2++) {
    const fi = (0.24 + g2 * 0.104) * (SEGS - 1);
    const i0 = Math.min(SEGS - 2, Math.floor(fi));
    const fr = fi - i0;
    const x = lerp(px[i0], px[i0 + 1], fr);
    const y = lerp(py[i0], py[i0 + 1], fr);
    const r = lerp(pr[i0], pr[i0 + 1], fr);
    const n = perp(i0, 1);
    ctx.beginPath();
    ctx.arc(x + n[0] * r * 0.18, y + n[1] * r * 0.18, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = rgba([58, 84, 46], 0.4 * (1 - p.dry * 0.5));
  for (const gr of GRAIN) {
    const fi = gr.s * (SEGS - 1);
    const i0 = Math.min(SEGS - 2, Math.floor(fi));
    const fr = fi - i0;
    const x = lerp(px[i0], px[i0 + 1], fr);
    const y = lerp(py[i0], py[i0 + 1], fr);
    const r = lerp(pr[i0], pr[i0 + 1], fr);
    const n = perp(i0, 1);
    ctx.beginPath();
    ctx.arc(x + n[0] * gr.n * r, y + n[1] * gr.n * r, gr.r * u, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.dry > 0.05) {
    ctx.strokeStyle = rgba([72, 62, 36], 0.5 * p.dry);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const ws of WRINKLE_AT) {
      const fi = ws * (SEGS - 1);
      const i0 = Math.min(SEGS - 2, Math.floor(fi));
      const fr = fi - i0;
      const x = lerp(px[i0], px[i0 + 1], fr);
      const y = lerp(py[i0], py[i0 + 1], fr);
      const r = lerp(pr[i0], pr[i0 + 1], fr);
      const tx = Math.cos(pa[i0]);
      const ty = Math.sin(pa[i0]);
      const n = perp(i0, 1);
      ctx.moveTo(x + n[0] * r * 0.92, y + n[1] * r * 0.92);
      ctx.quadraticCurveTo(x + tx * 5 * u, y + ty * 5 * u, x - n[0] * r * 0.92, y - n[1] * r * 0.92);
    }
    ctx.stroke();
  }
  for (let k = 0; k < 4; k++) leg(k, false);
  const th0 = pa[0];
  const tx0 = Math.cos(th0);
  const ty0 = Math.sin(th0);
  const nh = perp(0, -1);
  const tipX = px[0] + tx0 * pr[0] * 0.9;
  const tipY = py[0] + ty0 * pr[0] * 0.9;
  ctx.strokeStyle = rgba(darkCol, 0.75);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX + tx0 * pr[0] * 0.8 + nh[0] * pr[0] * 0.34, tipY + ty0 * pr[0] * 0.8 + nh[1] * pr[0] * 0.34);
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX + tx0 * pr[0] * 0.8 - nh[0] * pr[0] * 0.34, tipY + ty0 * pr[0] * 0.8 - nh[1] * pr[0] * 0.34);
  ctx.stroke();
  ctx.fillStyle = rgba([30, 42, 26], 0.85);
  ctx.beginPath();
  ctx.arc(px[0] + nh[0] * pr[0] * 0.45 + tx0 * pr[0] * 0.3, py[0] + nh[1] * pr[0] * 0.45 + ty0 * pr[0] * 0.3, 2.3 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  let label;
  if (t < AMBLE_END + 0.15) label = 'Active · ambling the moss';
  else if (t < RAIN_AT + 0.1) label = 'Anhydrobiosis · dried tun';
  else if (t < 8.7) label = 'Rain · imbibing water';
  else if (t < UNFOLD_END + 0.4) label = 'Rehydrating · unfolding';
  else label = 'Rehydrated · feeding again';
  if (label !== lastLabel) {
    chip.textContent = label;
    lastLabel = label;
  }
}

function frame(now) {
  render((now / 1000) % LOOP);
  requestAnimationFrame(frame);
}
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
