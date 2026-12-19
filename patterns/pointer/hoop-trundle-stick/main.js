/**
 * Hoop trundling. A wooden hoop with a brass rim leans at the chalked start of a lane on a
 * Victorian street. Pressing the hoop and dragging right rolls it along the lane while a boy
 * behind nudges it upright with his stick; past the finish chalk the run stalls and the hoop
 * keels over flat. Every stage is a pure function of the drag distance, so each capture lands
 * on a composed still.
 */

// --- Tunables ---
const HOOP_X0 = 0.36; // hoop rest x, fraction of the width
const DRAG_PX = 320; // pointer travel for the full roll (mirrors dragPx)
const HOOP_RX = 130; // rim radius, design px (scaled by S)
const HOOP_RY = 82; // rim's squashed height for the street's viewing angle
const NUDGE_PX = 26; // drag that straightens the starting lean
const ROLL_PER = 90; // design px of travel per rim revolution
const BOY_BACK = 230; // design px the boy trails the hoop by
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hit = document.querySelector('.hoop-hit');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, S = 1, laneY = 0, cy0 = 0, bg = null;
let pressed = false, pressX = 0, dxAtPress = 0, dx = 0, dxT = 0, resetting = false;
let chip = '', chipFill = -1, lastDx = -1;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss01 = (t) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };

function roundRect(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function capsule(g, x1, y1, x2, y2, r, col) {
  g.strokeStyle = col;
  g.lineWidth = r * 2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  S = Math.max(0.45, Math.min(W / 1280, H / 720));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  laneY = 0.781 * H;
  cy0 = laneY - HOOP_RY * S;
  paintBG();
  const w = Math.round(260 * S), h = Math.round(220 * S);
  hit.style.width = `${w}px`;
  hit.style.height = `${h}px`;
  hit.style.left = `${Math.round(HOOP_X0 * W - w / 2)}px`;
  hit.style.top = `${Math.round(cy0 - h / 2)}px`;
}

function paintBG() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const c = bg.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const finX = HOOP_X0 * W + DRAG_PX;

  const sky = c.createLinearGradient(0, 0, 0, H * 0.45);
  sky.addColorStop(0, '#f6efdf');
  sky.addColorStop(1, '#efe2c8');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H * 0.45);
  const haze = c.createRadialGradient(W * 0.4, H * 0.1, 20, W * 0.4, H * 0.1, W * 0.34);
  haze.addColorStop(0, 'rgba(255,246,219,0.85)');
  haze.addColorStop(1, 'rgba(255,246,219,0)');
  c.fillStyle = haze;
  c.fillRect(0, 0, W, H * 0.5);

  // facade row behind the pavement
  const facades = [
    { x: 0.46 * W, w: 0.2 * W, top: 0.155 * H, col: '#c2ad8d', win: '#544a3c' },
    { x: 0.66 * W, w: 0.175 * W, top: 0.115 * H, col: '#b19c7e', win: '#4a4236' },
    { x: 0.835 * W, w: 0.185 * W, top: 0.175 * H, col: '#a8917a', win: '#544a3c' },
  ];
  for (const f of facades) {
    c.fillStyle = f.col;
    c.fillRect(f.x, f.top, f.w, H * 0.42 - f.top);
    c.strokeStyle = 'rgba(70,56,38,0.10)';
    c.lineWidth = 1;
    for (let y = f.top + 14 * S; y < H * 0.42; y += 11 * S) {
      c.beginPath();
      c.moveTo(f.x, y);
      c.lineTo(f.x + f.w, y);
      c.stroke();
    }
    for (let r = 0; r < 3; r++) {
      for (let q = 0; q < 2; q++) {
        const wx = f.x + f.w * (0.16 + q * 0.42);
        const wy = f.top + (0.16 + r * 0.27) * (H * 0.42 - f.top);
        const ww = f.w * 0.26;
        const wh = (H * 0.42 - f.top) * 0.17;
        c.fillStyle = f.win;
        c.fillRect(wx, wy, ww, wh);
        c.strokeStyle = 'rgba(240,232,214,0.5)';
        c.lineWidth = 2 * S;
        c.strokeRect(wx, wy, ww, wh);
        c.strokeStyle = 'rgba(240,232,214,0.35)';
        c.beginPath();
        c.moveTo(wx + ww / 2, wy);
        c.lineTo(wx + ww / 2, wy + wh);
        c.stroke();
      }
    }
    c.fillStyle = 'rgba(60,48,34,0.25)';
    c.fillRect(f.x, f.top, f.w, 5 * S);
    c.fillStyle = '#8a755c';
    c.fillRect(f.x + f.w * 0.3, f.top - 16 * S, 12 * S, 16 * S);
    c.fillRect(f.x + f.w * 0.55, f.top - 22 * S, 12 * S, 22 * S);
  }
  c.fillStyle = 'rgba(52,42,30,0.88)';
  roundRect(c, 0.645 * W, 0.355 * H, 0.16 * W, 0.043 * H, 4);
  c.fill();
  c.fillStyle = '#e9dcc2';
  c.font = `600 ${Math.round(15 * S)}px 'Inter Var', 'Inter', sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('HODGES & SON — TOBACCO', 0.725 * W, 0.377 * H);

  // pavement and kerb
  c.fillStyle = '#c3b494';
  c.fillRect(0, H * 0.42, W, H * 0.108);
  c.strokeStyle = 'rgba(110,96,72,0.35)';
  c.lineWidth = 2;
  for (let x = 0; x < W; x += 96 * S) {
    c.beginPath();
    c.moveTo(x, H * 0.42);
    c.lineTo(x, H * 0.528);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(0, H * 0.47);
  c.lineTo(W, H * 0.47);
  c.stroke();
  c.fillStyle = '#a4947a';
  c.fillRect(0, H * 0.528, W, 0.012 * H);
  c.fillStyle = 'rgba(80,66,48,0.35)';
  c.fillRect(0, H * 0.54, W, 3);

  // gas lamp on the pavement
  const lx = 0.79 * W, lbase = H * 0.435;
  c.strokeStyle = '#4a4238';
  c.lineWidth = 7 * S;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(lx, lbase);
  c.lineTo(lx, H * 0.17);
  c.stroke();
  c.beginPath();
  c.moveTo(lx - 26 * S, H * 0.225);
  c.lineTo(lx + 26 * S, H * 0.225);
  c.stroke();
  c.fillStyle = '#4a4238';
  c.fillRect(lx - 14 * S, lbase - 4, 28 * S, 8 * S);
  c.fillStyle = 'rgba(242,222,168,0.9)';
  roundRect(c, lx - 11 * S, H * 0.175, 22 * S, 26 * S, 4 * S);
  c.fill();
  c.strokeStyle = '#4a4238';
  c.lineWidth = 3 * S;
  c.stroke();
  c.beginPath();
  c.moveTo(lx - 14 * S, H * 0.175);
  c.lineTo(lx, H * 0.15);
  c.lineTo(lx + 14 * S, H * 0.175);
  c.stroke();

  // carriageway and setts
  c.fillStyle = '#665c4e';
  c.fillRect(0, H * 0.528, W, H * 0.472);
  let s2 = 5;
  const rn = () => { s2 = (s2 * 48271) % 2147483647; return s2 / 2147483647; };
  const tones = ['#8d8272', '#97897a', '#7d7365', '#a1957f', '#867b6c'];
  for (let y = H * 0.548; y < H + 40; ) {
    const t = (y - H * 0.548) / (H * 0.452);
    const ch = (24 + t * 22) * S;
    const cw = (52 + t * 42) * S;
    let x = -cw * (0.3 + rn() * 0.6);
    while (x < W + cw) {
      const wobble = (rn() - 0.5) * 4 * S;
      c.fillStyle = tones[Math.floor(rn() * tones.length)];
      roundRect(c, x + 1.5, y + wobble + 1.5, cw - 3, ch - 3, ch * 0.42);
      c.fill();
      c.fillStyle = 'rgba(255,250,238,0.10)';
      roundRect(c, x + 4, y + wobble + 3, cw - 8, ch * 0.3, ch * 0.15);
      c.fill();
      x += cw * (0.92 + rn() * 0.2);
    }
    y += ch;
  }

  // chalked lane
  const y1 = laneY - 57 * S, y2 = laneY - 4 * S;
  let s3 = 9;
  const r3 = () => { s3 = (s3 * 48271) % 2147483647; return s3 / 2147483647; };
  c.strokeStyle = 'rgba(250,247,238,0.85)';
  c.lineWidth = 4.5 * S;
  c.lineCap = 'round';
  for (const yy of [y1, y2]) {
    for (let x = 0.1 * W; x < finX + 0.2 * W; x += 38 * S) {
      c.globalAlpha = 0.55 + r3() * 0.35;
      c.beginPath();
      c.moveTo(x, yy + (r3() - 0.5) * 3 * S);
      c.lineTo(x + 24 * S, yy + (r3() - 0.5) * 3 * S);
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  c.lineWidth = 5 * S;
  for (const tx of [HOOP_X0 * W - 8 * S, HOOP_X0 * W + 8 * S]) {
    c.beginPath();
    c.moveTo(tx, y1);
    c.lineTo(tx, y2);
    c.stroke();
  }
  c.save();
  c.translate(finX, (y1 + y2) / 2);
  c.rotate(0.06);
  c.lineWidth = 6 * S;
  c.beginPath();
  c.moveTo(-19 * S, -19 * S);
  c.lineTo(19 * S, 19 * S);
  c.moveTo(19 * S, -19 * S);
  c.lineTo(-19 * S, 19 * S);
  c.stroke();
  c.restore();
  c.fillStyle = 'rgba(250,247,238,0.92)';
  c.font = `600 ${Math.round(30 * S)}px 'Inter Var', 'Inter', sans-serif`;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillText('FIN', finX + 16 * S, laneY - 76 * S);

  const vig = c.createRadialGradient(W * 0.5, H * 0.5, H * 0.55, W * 0.5, H * 0.5, W * 0.75);
  vig.addColorStop(0, 'rgba(90,74,50,0)');
  vig.addColorStop(1, 'rgba(90,74,50,0.22)');
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);
}

function drawHoop(cx, cy, rot, ryK, hoopX) {
  const rx = HOOP_RX * S;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.lineWidth = 13 * S;
  ctx.strokeStyle = '#8a5a30';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ryK, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 5.5 * S;
  ctx.strokeStyle = '#c2913c';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 7 * S, ryK - 7 * S, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2 * S;
  ctx.strokeStyle = 'rgba(60,38,18,0.6)';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 11 * S, ryK - 11 * S, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const th = hoopX / (ROLL_PER * S) + i * 2.094;
    ctx.fillStyle = '#e6c887';
    ctx.beginPath();
    ctx.arc(Math.cos(th) * (rx - 7 * S), Math.sin(th) * (ryK - 7 * S), 3.4 * S, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBoy(bx, hoopX, cx, cy, rot, ryK, keel, p) {
  const gy = laneY + 23 * S;
  const wRun = ss01((p - 0.03) / 0.09) * (1 - ss01((keel - 0.4) / 0.25));
  const wDismay = ss01((keel - 0.4) / 0.3);
  const stride = Math.sin(hoopX / (44 * S)) * wRun;
  const lean = 0.2 * wRun - 0.07 * wDismay;

  ctx.fillStyle = 'rgba(70,56,36,0.20)';
  ctx.beginPath();
  ctx.ellipse(bx + 12 * S, gy + 7 * S, 62 * S, 10 * S, 0, 0, Math.PI * 2);
  ctx.fill();

  const hipX = bx, hipY = gy - 112 * S;
  const leg = (ph) => {
    const fx = hipX + 12 * S + 30 * S * ph;
    const fy = gy - 5 * S * Math.abs(ph);
    const kx = (hipX + fx) / 2 + 10 * S * Math.abs(ph);
    const ky = (hipY + fy) / 2 + 4 * S;
    capsule(ctx, hipX, hipY, kx, ky, 11 * S, '#4e463c');
    capsule(ctx, kx, ky, fx, fy - 10 * S, 8 * S, '#4e463c');
    ctx.fillStyle = '#d9cdb4';
    ctx.beginPath();
    ctx.arc(fx, fy - 12 * S, 7 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#33291f';
    roundRect(ctx, fx - 8 * S, fy - 8 * S, 30 * S, 12 * S, 5 * S);
    ctx.fill();
  };
  leg(stride);
  leg(-stride);

  const shX = hipX + Math.sin(lean) * 60 * S + 4 * S;
  const shY = hipY - Math.cos(lean) * 60 * S;
  capsule(ctx, hipX, hipY, shX, shY, 17 * S, '#a34a24');
  ctx.strokeStyle = 'rgba(60,32,16,0.4)';
  ctx.lineWidth = 3 * S;
  ctx.beginPath();
  ctx.moveTo(hipX - 14 * S, hipY - 6 * S);
  ctx.lineTo(hipX + 14 * S, hipY - 2 * S);
  ctx.stroke();
  ctx.fillStyle = '#a33c2c';
  roundRect(ctx, shX - 10 * S, shY - 4 * S, 20 * S, 12 * S, 5 * S);
  ctx.fill();

  const hdX = shX + 6 * S - 10 * S * wDismay;
  const hdY = shY - 30 * S;
  ctx.fillStyle = '#e6b48c';
  ctx.beginPath();
  ctx.arc(hdX, hdY, 24 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d19a70';
  ctx.beginPath();
  ctx.arc(hdX - 10 * S, hdY + 2 * S, 6 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3c352c';
  ctx.beginPath();
  ctx.arc(hdX - 2 * S, hdY - 4 * S, 24 * S, Math.PI * 1.02, Math.PI * 1.98);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(hdX + 14 * S, hdY - 8 * S, 15 * S, 5 * S, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c241c';
  ctx.beginPath();
  ctx.arc(hdX + 12 * S, hdY - 1 * S, 3.2 * S, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d19a70';
  ctx.beginPath();
  ctx.arc(hdX + 22 * S, hdY + 4 * S, 4.5 * S, 0, Math.PI * 2);
  ctx.fill();

  const cph = 3.75;
  const exOff = Math.cos(cph) * (HOOP_RX * S - 10 * S);
  const eyOff = Math.sin(cph) * (ryK - 10 * S);
  const cosr = Math.cos(rot), sinr = Math.sin(rot);
  const contactX = cx + exOff * cosr - eyOff * sinr;
  const contactY = cy + exOff * sinr + eyOff * cosr;

  if (wDismay < 0.6) {
    const hndX = shX + (contactX - shX) * 0.42;
    const hndY = shY + (contactY - shY) * 0.42;
    capsule(ctx, shX, shY, hndX, hndY, 8.5 * S, '#a34a24');
    const fAx = shX + 22 * S + 16 * S * stride;
    const fAy = shY + 42 * S - 10 * S * stride;
    capsule(ctx, shX, shY, fAx, fAy, 8 * S, '#8f4220');
    ctx.strokeStyle = '#6e4a28';
    ctx.lineWidth = 6 * S;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hndX - 26 * S, hndY + 26 * S);
    ctx.lineTo(contactX, contactY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(contactX, contactY, 11 * S, rot - 2.4, rot - 0.6);
    ctx.stroke();
    ctx.fillStyle = '#c99a5e';
    ctx.beginPath();
    ctx.arc(hndX, hndY, 6.5 * S, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const h1X = shX + 26 * S, h1Y = shY - 40 * S;
    const h2X = shX - 24 * S, h2Y = shY - 36 * S;
    capsule(ctx, shX, shY, h1X, h1Y, 8.5 * S, '#a34a24');
    capsule(ctx, shX, shY, h2X, h2Y, 8.5 * S, '#a34a24');
    ctx.strokeStyle = '#6e4a28';
    ctx.lineWidth = 6 * S;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h2X, h2Y);
    ctx.lineTo(h2X + 34 * S, h2Y + 66 * S);
    ctx.stroke();
    ctx.fillStyle = '#c99a5e';
    ctx.beginPath();
    ctx.arc(h1X, h1Y, 6.5 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(h2X, h2Y, 6.5 * S, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDust(cx, keel, nudge) {
  const a = ss01((keel - 0.5) / 0.4);
  if (a > 0.01) {
    const puffs = [[-105, -8, 26], [70, -14, 20], [150, 2, 30]];
    for (const [ox, oy, r] of puffs) {
      ctx.fillStyle = `rgba(216,202,176,${(0.3 * a).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx + ox * S, laneY + oy * S, r * S, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(232,220,196,${(0.75 * a).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx + ox * S, laneY + oy * S, r * 0.45 * S, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const w = nudge * (1 - keel) * 0.8;
  if (w > 0.01) {
    for (const [ox, oy, r] of [[-150, -2, 11], [-196, 6, 8]]) {
      ctx.fillStyle = `rgba(222,208,182,${(0.5 * w).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx + ox * S, laneY + oy * S, r * S, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function updateChip(p, keel) {
  const state = keel > 0.5 ? 'Dropped at the chalk' : p > 0.05 ? `Rolling · ${Math.round(dx / 26)} ft` : 'At the start';
  if (state !== chip) {
    chip = state;
    stateEl.textContent = state;
  }
  const pct = Math.round(p * 100);
  if (pct !== chipFill) {
    chipFill = pct;
    fillEl.style.width = `${pct}%`;
  }
}

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (resetting && dx < 2) resetting = false;
  dx += (dxT - dx) * (1 - Math.exp(-(pressed && !resetting ? 15 : 6) * dt));

  const hoopX = HOOP_X0 * W + dx;
  const p = clamp(dx / DRAG_PX, 0, 1);
  const nudge = ss01(dx / NUDGE_PX);
  const finX = HOOP_X0 * W + DRAG_PX;
  const keel = ss01((hoopX - (finX - 45 * S)) / (45 * S));

  const fallRot = Math.sin(Math.min(1, keel * 1.3) * Math.PI) * 0.34;
  const rot = -(1 - nudge) * 0.244 * (1 - keel) + fallRot;
  const ryK = HOOP_RY * S * (1 - 0.62 * keel);
  const rx = HOOP_RX * S;
  const lowest = Math.hypot((rx + 6.5 * S) * Math.sin(rot), (ryK + 6.5 * S) * Math.cos(rot));
  const cx = hoopX;
  const cy = laneY - lowest;

  ctx.drawImage(bg, 0, 0, W, H);
  ctx.fillStyle = 'rgba(70,56,36,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, laneY + 8 * S, (rx + 10 * S) * (1 - 0.3 * keel), 14 * S, 0, 0, Math.PI * 2);
  ctx.fill();
  drawDust(cx, keel, nudge);
  drawHoop(cx, cy, rot, ryK, hoopX);
  drawBoy(hoopX - BOY_BACK * S, hoopX, cx, cy, rot, ryK, keel, p);

  if (Math.round(dx) !== lastDx) {
    lastDx = Math.round(dx);
    hit.style.transform = `translateX(${lastDx}px)`;
  }
  updateChip(p, keel);
  requestAnimationFrame(frame);
}

hit.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  pressed = true;
  pressX = e.clientX;
  dxAtPress = dx;
  if (dx > 8) {
    resetting = true;
    dxT = 0;
  }
});
window.addEventListener('pointermove', (e) => {
  if (!pressed || resetting) return;
  dxT = clamp(dxAtPress + (e.clientX - pressX), 0, DRAG_PX);
});
const endDrag = () => {
  if (!pressed) return;
  pressed = false;
  if (dx < DRAG_PX - 4) dxT = 0;
};
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);
window.addEventListener('resize', layout);

layout();
document.fonts.ready.then(() => paintBG()).catch(() => {});
requestAnimationFrame(frame);
