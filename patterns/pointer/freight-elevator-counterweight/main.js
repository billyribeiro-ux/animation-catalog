/**
 * Freight elevator cutaway. The pointer's y is the call button: the iron cage chases it up
 * the shaft on its guide rails, the counterweight rides the same cables in honest
 * opposition over the sheave, and when the car levels with the call its lattice gate parts.
 * The masonry is pre-rendered once; only the machines move per frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_TAU = 0.35; // seconds — how quickly the cage chases the call
const DOOR_TIME = 0.8; // seconds for the gate to part once the car is level
const DOOR_SHUT = 0.45; // seconds for the gate to close again when the call moves
const ARRIVE_PX = 60; // how close the car must level before the gate parts
const SHAFT_BOX = { x: 0.465, w: 0.445, top: 0.075, bottom: 0.925 };
const CAGE_WF = 0.42; // cage width, fraction of shaft width
const CAGE_HF = 0.34; // cage height, fraction of shaft height
const WEIGHT_HF = 0.2; // counterweight height, fraction of shaft height
const MAX_LEVEL_M = 9; // shaft travel in metres, for the level readout
const ACCENT = '#c2402e';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const roLevel = document.querySelector('[data-ro-level]');
const roWeight = document.querySelector('[data-ro-weight]');
const roDoors = document.querySelector('[data-ro-doors]');
const roCall = document.querySelector('[data-ro-call]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let seed = 9;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const setText = (el, v) => {
  if (el && el.__v !== v) {
    el.__v = v;
    el.textContent = v;
  }
};

let W = 2;
let H = 2;
const s = { h: 0 };
let bg = null;
let cageY = 0;
let callY = 0;
let pointerSeen = false;
let px = 0;
let py = 0;
let doors = 0;
let sheaveAng = 0;
let last = performance.now();

const hiY = () => s.t + 100 + s.cageH / 2;
const loY = () => s.b - 44 - s.cageH / 2;

function weightTopNow() {
  const wMin = s.t + s.h * 0.16;
  const wMax = s.b - 56 - s.weightH;
  const f = (loY() - cageY) / Math.max(1, loY() - hiY());
  return wMin + f * (wMax - wMin);
}

function layout() {
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const had = s.h > 0;
  const frac = had ? clamp((loY() - cageY) / Math.max(1, loY() - hiY()), 0, 1) : 0;
  s.l = SHAFT_BOX.x * W;
  s.r = s.l + SHAFT_BOX.w * W;
  s.t = SHAFT_BOX.top * H;
  s.b = SHAFT_BOX.bottom * H;
  s.w = s.r - s.l;
  s.h = s.b - s.t;
  s.cageW = s.w * CAGE_WF;
  s.cageH = s.h * CAGE_HF;
  s.cageCx = s.l + s.w * 0.36;
  s.weightCx = s.l + s.w * 0.74;
  s.weightW = Math.min(96, s.w * 0.17);
  s.weightH = s.h * WEIGHT_HF;
  s.sheaveCx = s.l + s.w * 0.55;
  s.sheaveCy = s.t + 34;
  s.sheaveR = 24;
  if (had) cageY = loY() - frac * (loY() - hiY());
  else cageY = loY();
  callY = cageY;
}

function buildBg() {
  bg = document.createElement('canvas');
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  // plaster wall
  b.fillStyle = '#ebe3d3';
  b.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    b.fillStyle = `rgba(120,100,70,${0.02 + rand() * 0.03})`;
    b.fillRect(rand() * W, rand() * H, 60 + rand() * 200, 14 + rand() * 40);
  }

  // masonry band around the shaft opening (the cut plane)
  const m = 46;
  const ox = s.l - m;
  const oy = s.t - m;
  const ow = s.w + m * 2;
  const oh = s.h + m * 2;
  b.save();
  b.beginPath();
  b.rect(ox, oy, ow, oh);
  b.rect(s.l, s.t, s.w, s.h);
  b.clip('evenodd');
  const bh = 18;
  const bw = 46;
  let row = 0;
  for (let y = oy; y < oy + oh; y += bh, row++) {
    for (let x = ox - (row % 2) * (bw / 2); x < ox + ow; x += bw) {
      b.fillStyle = ['#97573d', '#8b4d36', '#a2654a', '#935a41'][Math.floor(rand() * 4)];
      b.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      if (rand() < 0.18) {
        b.fillStyle = 'rgba(60,30,20,0.18)';
        b.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    }
  }
  b.restore();
  b.strokeStyle = 'rgba(70,45,30,0.55)';
  b.lineWidth = 3;
  b.strokeRect(s.l, s.t, s.w, s.h);

  // shaft interior
  const grad = b.createLinearGradient(0, s.t, 0, s.b);
  grad.addColorStop(0, '#2b2119');
  grad.addColorStop(0.75, '#1e1712');
  grad.addColorStop(1, '#14100c');
  b.fillStyle = grad;
  b.fillRect(s.l, s.t, s.w, s.h);
  b.fillStyle = 'rgba(236,228,212,0.04)';
  for (let y = s.t + 80; y < s.b - 60; y += 18) {
    let r2 = 0;
    for (let x = s.l + ((y / 18) % 2) * 23; x < s.r; x += 46, r2++) {
      b.fillRect(x + 1, y + 1, 43, 15);
    }
  }

  // landing beams + stencilled levels (top to bottom)
  s.levels = [];
  const labels = ['4', '3', '2', '1', 'B'];
  for (let i = 0; i < 5; i++) {
    const ly = s.t + s.h * (0.2 + i * 0.155);
    s.levels.push({ y: ly, label: labels[i] });
    b.fillStyle = '#4a3526';
    b.fillRect(s.l + 6, ly, s.w - 12, 9);
    b.fillStyle = 'rgba(0,0,0,0.35)';
    b.fillRect(s.l + 6, ly + 9, s.w - 12, 4);
    b.fillStyle = 'rgba(236,228,212,0.55)';
    b.font = '600 13px ui-monospace, Menlo, monospace';
    b.fillText(labels[i], s.l + 20, ly - 9);
  }

  // guide rails: two for the cage, two for the counterweight
  const rail = (x) => {
    b.fillStyle = '#4d463e';
    b.fillRect(x - 5, s.t + 66, 10, s.h - 128);
    b.fillStyle = '#8f8678';
    b.fillRect(x - 5, s.t + 66, 2.5, s.h - 128);
  };
  rail(s.cageCx - s.cageW / 2 - 10);
  rail(s.cageCx + s.cageW / 2 + 10);
  rail(s.weightCx - s.weightW / 2 - 6);
  rail(s.weightCx + s.weightW / 2 + 6);

  // machine slab + sheave housing
  b.fillStyle = '#3a3128';
  b.fillRect(s.l, s.t, s.w, 66);
  b.fillStyle = 'rgba(0,0,0,0.3)';
  b.fillRect(s.l, s.t + 66, s.w, 5);
  b.strokeStyle = '#5c5245';
  b.lineWidth = 6;
  b.beginPath();
  b.arc(s.sheaveCx, s.sheaveCy, s.sheaveR + 11, 0, Math.PI * 2);
  b.stroke();
  b.fillStyle = '#554a3d';
  b.fillRect(s.r - 150, s.t + 12, 122, 42);
  b.fillStyle = 'rgba(0,0,0,0.25)';
  b.fillRect(s.r - 150, s.t + 34, 122, 2);
  b.textAlign = 'center';
  b.fillStyle = 'rgba(236,228,212,0.92)';
  b.font = '700 13px ui-monospace, Menlo, monospace';
  b.fillText('NO. 7', s.r - 89, s.t + 28);
  b.fillStyle = 'rgba(236,228,212,0.78)';
  b.font = '500 11px ui-monospace, Menlo, monospace';
  b.fillText('1800 KG', s.r - 89, s.t + 48);
  b.textAlign = 'left';

  // pit
  b.fillStyle = 'rgba(0,0,0,0.45)';
  b.fillRect(s.l, s.b - 52, s.w, 52);
  b.fillStyle = 'rgba(90,110,120,0.14)';
  b.beginPath();
  b.ellipse(s.cageCx, s.b - 16, s.cageW * 0.42, 10, 0, 0, Math.PI * 2);
  b.fill();
}

function drawGatePanel(x, y, w, h) {
  ctx.fillStyle = 'rgba(34,28,22,0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(120,110,96,0.5)';
  for (let sx = x + 8; sx < x + w - 4; sx += 15) ctx.fillRect(sx, y + 5, 3, h - 10);
}

function drawCage(top) {
  const left = s.cageCx - s.cageW / 2;
  const glow = ctx.createRadialGradient(s.cageCx, top + 40, 8, s.cageCx, top + 40, s.cageW * 0.62);
  glow.addColorStop(0, 'rgba(255,179,92,0.5)');
  glow.addColorStop(1, 'rgba(255,179,92,0)');
  ctx.fillStyle = '#191410';
  ctx.fillRect(left + 4, top + 8, s.cageW - 8, s.cageH - 16);
  ctx.fillStyle = glow;
  ctx.fillRect(left + 4, top + 8, s.cageW - 8, s.cageH - 16);

  ctx.fillStyle = '#7c5c38';
  ctx.fillRect(left + 22, top + s.cageH - 84, 84, 62);
  ctx.fillRect(left + 118, top + s.cageH - 66, 62, 44);
  ctx.fillStyle = 'rgba(40,24,10,0.45)';
  ctx.fillRect(left + 22, top + s.cageH - 60, 84, 5);
  ctx.fillRect(left + 118, top + s.cageH - 48, 62, 4);
  ctx.fillStyle = 'rgba(236,228,212,0.5)';
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  ctx.fillText('G-7', left + 44, top + s.cageH - 38);

  // lattice gate panels slide into pockets outside the clip
  ctx.save();
  ctx.beginPath();
  ctx.rect(left + 4, top + 6, s.cageW - 8, s.cageH - 12);
  ctx.clip();
  const pw = s.cageW / 2 - 2;
  const off = doors * (pw - 10);
  drawGatePanel(left + 2 - off, top + 6, pw, s.cageH - 12);
  drawGatePanel(left + s.cageW / 2 + off, top + 6, pw, s.cageH - 12);
  ctx.restore();

  ctx.fillStyle = '#26201a';
  ctx.fillRect(left, top, 10, s.cageH);
  ctx.fillRect(left + s.cageW - 10, top, 10, s.cageH);
  ctx.fillRect(left - 4, top - 6, s.cageW + 8, 12);
  ctx.fillRect(left - 4, top + s.cageH - 6, s.cageW + 8, 12);
  ctx.fillRect(left + 10, top + s.cageH * 0.34, s.cageW - 20, 5);
  ctx.fillRect(left + 10, top + s.cageH * 0.66, s.cageW - 20, 5);
  ctx.fillStyle = 'rgba(143,134,120,0.7)';
  ctx.fillRect(left + 1, top + 2, 2, s.cageH - 4);
  ctx.fillStyle = '#3c362e';
  ctx.fillRect(s.cageCx - 12, top - 10, 24, 6);
}

function drawWeight(wt) {
  const w = s.weightW;
  const plates = 5;
  const ph = s.weightH / plates;
  ctx.fillStyle = '#37312a';
  for (let i = 0; i < plates; i++) ctx.fillRect(s.weightCx - w / 2, wt + i * ph + 1.5, w, ph - 3);
  ctx.fillStyle = 'rgba(160,150,132,0.35)';
  for (let i = 0; i < plates; i++) ctx.fillRect(s.weightCx - w / 2, wt + i * ph + 1.5, w, 2);
  ctx.fillStyle = '#57503f';
  ctx.fillRect(s.weightCx - 14, wt - 10, 28, 10);
  ctx.fillStyle = '#6b6156';
  ctx.fillRect(s.weightCx - w / 2 - 8, wt + 6, 8, 16);
  ctx.fillRect(s.weightCx + w / 2, wt + 6, 8, 16);
}

function drawSheave() {
  ctx.save();
  ctx.translate(s.sheaveCx, s.sheaveCy);
  ctx.rotate(sheaveAng);
  ctx.fillStyle = '#2c2620';
  ctx.beginPath();
  ctx.arc(0, 0, s.sheaveR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b6156';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
    ctx.lineTo(Math.cos(a) * (s.sheaveR - 3), Math.sin(a) * (s.sheaveR - 3));
    ctx.stroke();
  }
  ctx.fillStyle = '#8f8678';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMarker() {
  if (!pointerSeen) return;
  const ly = clamp(py, hiY(), loY());
  ctx.setLineDash([7, 9]);
  ctx.strokeStyle = 'rgba(194,64,46,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(s.l + 10, ly);
  ctx.lineTo(s.r - 10, ly);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ACCENT;
  ctx.beginPath();
  ctx.moveTo(s.l - 4, ly - 7);
  ctx.lineTo(s.l + 10, ly);
  ctx.lineTo(s.l - 4, ly + 7);
  ctx.closePath();
  ctx.fill();
  if (px > s.l - 80 && px < s.r + 60) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function render() {
  ctx.drawImage(bg, 0, 0, W, H);
  const cageTop = cageY - s.cageH / 2;
  const wt = weightTopNow();
  const r = s.sheaveR + 1;
  ctx.beginPath();
  ctx.moveTo(s.cageCx, cageTop - 8);
  ctx.lineTo(s.sheaveCx - r * 0.707, s.sheaveCy - r * 0.707);
  ctx.arc(s.sheaveCx, s.sheaveCy, r, -Math.PI * 0.75, -Math.PI * 0.25, false);
  ctx.lineTo(s.weightCx, wt - 12);
  ctx.strokeStyle = '#d9d2c2';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,78,58,0.6)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  drawSheave();
  drawWeight(wt);
  drawCage(cageTop);
  drawMarker();
}

function readouts() {
  const travel = Math.max(1, loY() - hiY());
  const levelM = ((loY() - cageY) / travel) * MAX_LEVEL_M;
  setText(roLevel, `${levelM.toFixed(2)} m`);
  const wMin = s.t + s.h * 0.16;
  const wMax = s.b - 56 - s.weightH;
  const ride = ((weightTopNow() - wMin) / Math.max(1, wMax - wMin)) * 100;
  setText(roWeight, `${Math.round(ride)} %`);
  setText(roDoors, doors > 0.97 ? 'OPEN' : doors < 0.03 ? 'CLOSED' : 'PARTING');
  let call = '—';
  if (pointerSeen) {
    const ly = clamp(py, hiY(), loY());
    let best = s.levels[0];
    for (const lv of s.levels) if (Math.abs(lv.y - ly) < Math.abs(best.y - ly)) best = lv;
    call = best.label;
  }
  setText(roCall, call);
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const target = pointerSeen ? clamp(py, hiY(), loY()) : loY();
  const prev = cageY;
  cageY += (target - cageY) * (1 - Math.exp(-dt / FOLLOW_TAU));
  sheaveAng -= (cageY - prev) / s.sheaveR;
  const want = pointerSeen && Math.abs(target - cageY) < ARRIVE_PX ? 1 : 0;
  doors += clamp(want - doors, -dt / DOOR_SHUT, dt / DOOR_TIME);
  render();
  readouts();
  requestAnimationFrame(frame);
}

window.addEventListener('pointermove', (e) => {
  px = e.clientX;
  py = e.clientY;
  pointerSeen = true;
});

window.addEventListener('resize', () => {
  layout();
  buildBg();
});

layout();
buildBg();
render();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render());
requestAnimationFrame(frame);
