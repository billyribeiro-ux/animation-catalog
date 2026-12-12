/**
 * Brass cash register ring-up on one canvas, driven straight off the clock. A chord of keys
 * slams down (the whole chassis judders with each hit), the brass cover flips open to reveal
 * the total wheels rolling to the sum, then the NO SALE flag pops upright while the chassis
 * recoils, the counter sign lights and the drawer slides open. Every frame is a pure function
 * of the loop time, so the sequence loops and seeks cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 5.4; // seconds in one ring-up loop
const CHORD1_T = 0.24; // first key chord starts
const CHORD1_INT = 0.075; // stagger inside the chord
const CHORD1_TIME = 0.34; // a key from chord one stays down this long
const CHORD2_T = 1.62; // function-key chord (NO / SALE / TOTAL)
const CHORD2_INT = 0.09;
const CHORD2_TIME = 0.36;
const T_FLAP = 1.3; // the wheel cover flips open
const FLAP_D = 0.32;
const T_ROLL = 1.5; // the total wheels start rolling
const ROLL_D = 1.15;
const T_FLAG = 2.5; // the flag pops
const POP_D = 0.5;
const T_SIGN = 2.55; // the counter sign lights
const T_DRAWER = 2.6; // the drawer slides open
const DRAWER_D = 0.55;
const T_RESET = 4.55; // everything returns for the next sale
const TOTAL_VALUE = 147.5;
const TOTAL_DIGITS = [0, 1, 4, 7, 5, 0]; // wheels: $0147.50
const CHORD1 = [ // [col, row, amount] - the amount keys, pressed as one staggered chord
  [0, 0, 3.5],
  [1, 1, 12],
  [2, 0, 5],
  [0, 3, 40],
  [1, 2, 22],
  [2, 1, 65],
];
const CHORD2 = [ // the function keys on the right column
  [3, 1],
  [3, 2],
  [3, 3],
];
// ---------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SANS = 'Inter Var, system-ui, sans-serif';
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ph = (t, t0, d) => clamp01((t - t0) / d);
const smooth = (x) => x * x * (3 - 2 * x);
const outCubic = (x) => 1 - (1 - x) ** 3;
const outBack = (x) => {
  const s = 2.4;
  const q = x - 1;
  return 1 + (s + 1) * (q ** 3) + s * (q ** 2);
};
const money = (v) => '$' + v.toFixed(2);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const totalEl = document.querySelector('[data-total]');

let w = 1;
let h = 1;
let u = 1;

function layout() {
  w = window.innerWidth;
  h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = h / 720;
}
layout();
window.addEventListener('resize', layout);

function brass(x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#f2dfae');
  g.addColorStop(0.35, '#d3a75e');
  g.addColorStop(0.7, '#97713a');
  g.addColorStop(1, '#c99c55');
  return g;
}

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#241a13');
  g.addColorStop(0.6, '#1a120c');
  g.addColorStop(1, '#110a06');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const spot = ctx.createRadialGradient(w * 0.66, h * 0.2, 20, w * 0.66, h * 0.3, h * 0.95);
  spot.addColorStop(0, 'rgba(255, 199, 124, 0.16)');
  spot.addColorStop(1, 'rgba(255, 199, 124, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);
}

function drawCounter(baseY) {
  const g = ctx.createLinearGradient(0, baseY, 0, h);
  g.addColorStop(0, '#38241a');
  g.addColorStop(0.12, '#261108');
  g.addColorStop(1, '#140a05');
  ctx.fillStyle = g;
  ctx.fillRect(0, baseY, w, h - baseY);
  ctx.fillStyle = 'rgba(255, 214, 150, 0.25)';
  ctx.fillRect(0, baseY, w, 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, baseY + (h - baseY) * 0.45, w, 2);
  ctx.fillRect(0, baseY + (h - baseY) * 0.78, w, 2);
}

function drawVignette() {
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.34, w / 2, h / 2, h * 0.95);
  v.addColorStop(0, 'rgba(0, 0, 0, 0)');
  v.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function drawKey(x, y, kr, label, kind, dip) {
  ctx.beginPath();
  ctx.arc(x, y + kr * 0.18, kr * 1.02, 0, TAU);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, kr, 0, TAU);
  ctx.fillStyle = brass(x - kr, y - kr, x + kr, y + kr);
  ctx.fill();
  const ty = y + dip * kr * 0.6;
  const light = kind === 'ivory' ? '#fff8ea' : kind === 'slate' ? '#87a0aa' : '#e08a62';
  const dark = kind === 'ivory' ? '#d9c9a6' : kind === 'slate' ? '#3c4b53' : '#8f2e1c';
  ctx.beginPath();
  ctx.arc(x, ty, kr * 0.78, 0, TAU);
  const eg = ctx.createRadialGradient(x - kr * 0.3, ty - kr * 0.35, kr * 0.15, x, ty, kr * 0.9);
  eg.addColorStop(0, light);
  eg.addColorStop(1, dark);
  ctx.fillStyle = eg;
  ctx.fill();
  ctx.fillStyle = kind === 'ivory' ? '#4a3820' : '#f3e6cf';
  ctx.font = `700 ${Math.round(kr * 0.46)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, ty + 1);
}

function drawWheels(winX, winY, winW, winH, rollP, backP) {
  ctx.beginPath();
  ctx.roundRect(winX - 6 * u, winY - 6 * u, winW + 12 * u, winH + 12 * u, 6 * u);
  ctx.fillStyle = '#3a2a14';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(winX, winY, winW, winH, 4 * u);
  ctx.fillStyle = '#140d06';
  ctx.fill();
  const cells = 6;
  const cw = winW / cells;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < cells; i++) {
    const off = TOTAL_DIGITS[i] * rollP * (1 - backP);
    ctx.save();
    ctx.beginPath();
    ctx.rect(winX + i * cw + 1, winY, cw - 2, winH);
    ctx.clip();
    const d0 = Math.floor(off);
    for (let d = d0; d <= d0 + 1; d++) {
      const shown = ((d % 10) + 10) % 10;
      const yy = winY + winH / 2 + (off - d) * winH;
      ctx.fillStyle = '#f4e6c2';
      ctx.font = `600 ${Math.round(winH * 0.78)}px ${MONO}`;
      ctx.fillText(String(shown), winX + i * cw + cw / 2, yy);
    }
    ctx.restore();
  }
  ctx.fillStyle = '#f4e6c2';
  ctx.beginPath();
  ctx.arc(winX + cw * 4, winY + winH * 0.84, 2.8 * u, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 244, 214, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(winX, winY + 1);
  ctx.lineTo(winX + winW, winY + 1);
  ctx.stroke();
}

function drawFlag(px, py, len, ang) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ang);
  ctx.strokeStyle = '#d9b46b';
  ctx.lineWidth = 5 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -len);
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-3 * u, -len - 30 * u, 74 * u, 34 * u, 6 * u);
  ctx.fillStyle = '#f6ecd4';
  ctx.fill();
  ctx.strokeStyle = '#8f6c34';
  ctx.lineWidth = 1.5 * u;
  ctx.stroke();
  ctx.fillStyle = '#7e2418';
  ctx.font = `800 ${Math.round(14 * u)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NO SALE', 34 * u, -len - 13 * u);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(px, py, 6 * u, 0, TAU);
  ctx.fillStyle = '#f0d9a2';
  ctx.fill();
}

function drawBell(bx, by, r, ringP) {
  const wig = Math.sin(ringP * 26) * 0.34 * (1 - ringP);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(wig);
  const g = ctx.createLinearGradient(bx - r, by - r, bx + r, by);
  g.addColorStop(0, '#f4e2b2');
  g.addColorStop(1, '#9c7638');
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 3.5 * u, 3.5 * u, 0, TAU);
  ctx.fillStyle = '#5d421b';
  ctx.fill();
  ctx.restore();
  if (ringP > 0 && ringP < 1) {
    const a = 0.55 * (1 - ringP);
    for (let i = 1; i <= 3; i++) {
      ctx.strokeStyle = `rgba(246, 231, 198, ${a})`;
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.arc(bx, by - r * 0.5, r + i * 9 * u, -1.15, -0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by - r * 0.5, r + i * 9 * u, 0.35, 1.15);
      ctx.stroke();
    }
  }
}

function drawSign(cx, topY, onP) {
  const sw = 320 * u;
  const sh = 74 * u;
  const sx = w - sw - 30 * u;
  const sy = 30 * u;
  if (onP > 0.02) {
    const halo = ctx.createRadialGradient(sx + sw / 2, sy + sh / 2, 10, sx + sw / 2, sy + sh / 2, sw);
    halo.addColorStop(0, `rgba(255, 196, 110, ${0.28 * onP})`);
    halo.addColorStop(1, 'rgba(255, 196, 110, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - sw, sy - sh, sw * 2, sh * 3);
  }
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, 10 * u);
  ctx.fillStyle = brass(sx, sy, sx + sw, sy + sh);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(sx + 8 * u, sy + 8 * u, sw - 16 * u, sh - 16 * u, 6 * u);
  const inner = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  inner.addColorStop(0, onP > 0.5 ? '#ffce8a' : '#2a2014');
  inner.addColorStop(1, onP > 0.5 ? '#f2a952' : '#1c140c');
  ctx.fillStyle = inner;
  ctx.fill();
  ctx.fillStyle = onP > 0.5 ? '#4a2c10' : 'rgba(214, 187, 138, 0.4)';
  ctx.font = `800 ${Math.round(30 * u)}px ${WIDE_FONT()}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const flick = onP > 0 && onP < 1 ? 0.7 + 0.3 * Math.sin(onP * 40) : 1;
  ctx.globalAlpha = onP <= 0 ? 0.5 : Math.min(1, onP * 1.5) * flick;
  ctx.fillText('S A L E   T O D A Y', sx + sw / 2, sy + sh / 2 + 1);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function WIDE_FONT() {
  return 'Mona Sans Var, Inter Var, system-ui, sans-serif';
}

function drawRegister(tc, rollP, backP, judder, rollTilt, recoilDip, recoilTilt, entry) {
  const H = h * 0.62;
  const W = Math.min(H * 0.82, w * 0.42);
  const cx = w * 0.665;
  const baseY = h * 0.86;
  const plinthH = H * 0.07;
  const bodyH = H * 0.55;
  const topH = H * 0.24;
  const bodyY = baseY - plinthH - bodyH;
  const topY = bodyY - topH;

  // counter sign lives on the wall, outside the chassis transform
  drawSign(cx, topY, ph(tc, T_SIGN, 0.12) * (1 - ph(tc, 4.9, 0.25)));

  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 6 * u, W * 0.62, 16 * u, 0, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.rotate(rollTilt + recoilTilt);
  ctx.translate(0, judder + recoilDip);
  ctx.translate(-cx, -baseY);

  ctx.fillStyle = '#20130a';
  ctx.beginPath();
  ctx.roundRect(cx - W * 0.55, baseY - plinthH, W * 1.1, plinthH, 4 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 205, 140, 0.2)';
  ctx.fillRect(cx - W * 0.55, baseY - plinthH, W * 1.1, 2);

  const bodyG = ctx.createLinearGradient(cx, bodyY, cx, baseY - plinthH);
  bodyG.addColorStop(0, '#5d2a20');
  bodyG.addColorStop(0.5, '#471f18');
  bodyG.addColorStop(1, '#33150f');
  ctx.beginPath();
  ctx.roundRect(cx - W / 2, bodyY, W, bodyH, 12 * u);
  ctx.fillStyle = bodyG;
  ctx.fill();
  const colW = W * 0.1;
  for (const sx of [cx - W / 2, cx + W / 2 - colW]) {
    ctx.beginPath();
    ctx.roundRect(sx, bodyY, colW, bodyH, 8 * u);
    ctx.fillStyle = brass(sx, bodyY, sx + colW, bodyY + bodyH);
    ctx.fill();
  }

  // drawer, sliding open at the pop
  const openP = outCubic(ph(tc, T_DRAWER, DRAWER_D)) * (1 - outCubic(ph(tc, T_RESET + 0.15, 0.45)));
  const dw = W * 0.52;
  const dh = 36 * u;
  const dyy = bodyY + bodyH - dh + 2 * u;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - dw / 2 - 4 * u, dyy - 4 * u, dw + 8 * u, dh + 26 * u * openP + 8 * u, 6 * u);
  ctx.clip();
  ctx.fillStyle = '#170d07';
  ctx.fillRect(cx - dw / 2, dyy, dw, dh + 24 * u * openP);
  ctx.translate(0, 24 * u * openP);
  ctx.beginPath();
  ctx.roundRect(cx - dw / 2, dyy, dw, dh, 5 * u);
  ctx.fillStyle = brass(cx - dw / 2, dyy, cx + dw / 2, dyy + dh);
  ctx.fill();
  ctx.fillStyle = '#4a2c10';
  ctx.beginPath();
  ctx.arc(cx, dyy + dh / 2, 5 * u, 0, TAU);
  ctx.fill();
  ctx.restore();

  const tw = W * 0.74;
  ctx.beginPath();
  ctx.roundRect(cx - tw / 2, topY, tw, topH, 10 * u);
  ctx.fillStyle = brass(cx - tw / 2, topY, cx + tw / 2, topY + topH);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 40, 16, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const sheen = ctx.createLinearGradient(cx - tw / 2, topY, cx + tw / 2, topY + topH);
  sheen.addColorStop(0.22, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.4, 'rgba(255, 248, 225, 0.22)');
  sheen.addColorStop(0.58, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fill();

  // wheel window with its hinged brass cover
  const winW = tw * 0.72;
  const winH = topH * 0.6;
  const winX = cx - winW / 2;
  const winY = topY + topH * 0.1;
  const openP2 = outBack(ph(tc, T_FLAP, FLAP_D)) * (1 - smooth(ph(tc, 5.0, 0.3)));
  if (openP2 > 0.01) drawWheels(winX, winY, winW, winH, rollP, backP);
  // roll-top cover: slides up into the tier and disappears behind its top edge
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - tw / 2, topY, tw, topH, 10 * u);
  ctx.clip();
  ctx.translate(0, -(winH + 14 * u) * openP2);
  ctx.beginPath();
  ctx.roundRect(winX - 6 * u, winY - 6 * u, winW + 12 * u, winH + 12 * u, 6 * u);
  ctx.fillStyle = brass(winX, winY, winX + winW, winY + winH);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 40, 16, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 250, 230, 0.25)';
  ctx.fillRect(winX, winY, winW, 7 * u);
  ctx.restore();

  // entry plate above the keys
  ctx.beginPath();
  ctx.roundRect(cx - 110 * u, bodyY + 10 * u, 220 * u, 30 * u, 5 * u);
  ctx.fillStyle = '#170e08';
  ctx.fill();
  ctx.strokeStyle = 'rgba(201, 154, 78, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffcf8a';
  ctx.font = `600 ${Math.round(16 * u)}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`ENTRY ${money(entry)}`, cx, bodyY + 26 * u);

  // keyboard
  const labels = [
    ['1', '2', '3', 'CL'],
    ['4', '5', '6', 'NO'],
    ['7', '8', '9', 'SALE'],
    ['0', '00', '\u00b7', 'TOTAL'],
  ];
  const kindAt = (c, r) => (c < 3 ? 'ivory' : r === 0 ? 'slate' : 'red');
  const gridW = W * 0.66;
  const colS = gridW / 4;
  const kx0 = cx - gridW / 2 + colS / 2;
  const ky0 = bodyY + bodyH * 0.24;
  const rowS = bodyH * 0.175;
  const kr = Math.min(colS * 0.45, rowS * 0.46);
  const dips = {};
  CHORD1.forEach((p, k) => {
    const q = (tc - (CHORD1_T + k * CHORD1_INT)) / CHORD1_TIME;
    if (q >= 0 && q <= 1) dips[`${p[0]}:${p[1]}`] = Math.max(dips[`${p[0]}:${p[1]}`] || 0, Math.sin(Math.PI * Math.min(1, q * 1.15)));
  });
  CHORD2.forEach((p, k) => {
    const q = (tc - (CHORD2_T + k * CHORD2_INT)) / CHORD2_TIME;
    if (q >= 0 && q <= 1) dips[`${p[0]}:${p[1]}`] = Math.max(dips[`${p[0]}:${p[1]}`] || 0, Math.sin(Math.PI * Math.min(1, q * 1.15)));
  });
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      drawKey(kx0 + c * colS, ky0 + r * rowS, kr, labels[r][c], kindAt(c, r), dips[`${c}:${r}`] || 0);
    }
  }

  const popP = ph(tc, T_FLAG, POP_D);
  const lowerP = outCubic(ph(tc, T_RESET + 0.1, 0.45));
  const ang = (1 - outBack(popP)) * 1.42 * (1 - lowerP);
  drawFlag(cx - tw * 0.38, topY + 3 * u, H * 0.15, ang);
  const ring = Math.max(ph(tc, CHORD1_T, 0.55), ph(tc, CHORD2_T, 0.55), ph(tc, T_FLAG, 0.7));
  drawBell(cx + tw * 0.3, topY + 6 * u, H * 0.055, ring);
  ctx.restore();
}

function updateReadout(tc, rollP, backP, entry) {
  if (tc < T_ROLL) {
    stateEl.textContent = 'Ringing keys';
    totalEl.textContent = money(entry);
  } else if (tc < T_FLAG) {
    stateEl.textContent = 'Rolling the total';
    totalEl.textContent = money(TOTAL_VALUE * rollP);
  } else if (tc < T_RESET) {
    stateEl.textContent = 'Sale \u2014 flag up';
    totalEl.textContent = money(TOTAL_VALUE);
  } else {
    stateEl.textContent = 'Ready for the next sale';
    totalEl.textContent = money(TOTAL_VALUE * (1 - backP));
  }
}

let start = null;
function frame(now) {
  if (start === null) start = now;
  const t = (now - start) / 1000;
  const tc = t % LOOP;
  const rollP = outCubic(ph(tc, T_ROLL, ROLL_D));
  const backP = outCubic(ph(tc, T_RESET + 0.15, 0.55));
  const baseY = h * 0.86;
  const cx = w * 0.665;

  // entry sum while the chord rings
  let entry = 0;
  CHORD1.forEach((p, k) => {
    if (tc >= CHORD1_T + k * CHORD1_INT + CHORD1_TIME * 0.4) entry += p[2];
  });

  // whole-chassis motion: key judder, roll lean, flag recoil
  let judder = 0;
  CHORD1.forEach((p, k) => {
    const q = (tc - (CHORD1_T + k * CHORD1_INT)) / CHORD1_TIME;
    if (q >= 0 && q <= 1) judder += Math.sin(Math.PI * q);
  });
  judder = Math.min(1.6, judder) * 6 * u;
  const rollTilt = 0.05 * Math.sin(Math.PI * ph(tc, T_FLAP, 1.3));
  const rp = ph(tc, T_FLAG, 0.6);
  const recoilDip = Math.sin(Math.min(rp, 1) * Math.PI) * 13 * u;
  const recoilTilt = -0.07 * Math.sin(Math.min(rp, 1) * Math.PI);

  drawBackground();
  drawCounter(baseY);
  drawRegister(tc, rollP, backP, judder, rollTilt, recoilDip, recoilTilt, entry);
  drawVignette();
  updateReadout(tc, rollP, backP, entry);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
