/**
 * Tunnel bore breakthrough. A pinned cut-away: scroll drives a tunnel boring machine into
 * the mountain — chips flying at the dark face, muck riding the belt — until the face
 * breaks open and valley light floods past the shield. Pure function of (progress, time).
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560; // track height lives in CSS; kept as the catalog knob
const BREAK_AT = 0.78; // scroll fraction where the face reaches the far valley side
const BELT_SPEED = 72; // px/s the muck chunks ride rearward along the belt
const CHIP_COUNT = 14; // rock chips in flight around the face
// ---------------------------------------------------------------------------------------------

const GROUND = 250; // valley floor / trench top
const TRENCH_L = 118; // left wall of the cut-and-cover approach
const PORTAL = 666; // mountain left face
const FACE_START = 940; // where the face stands at scroll 0 (machine already half-in)
const FACE_END = 1120; // where the face meets the far valley side
const BORE_T = 250;
const BORE_B = 570;
const AXIS = 410;

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const advOut = document.querySelector('[data-advance]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let dw = 1280;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const rect = (x, y, w, h, c) => {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
};
const dot = (x, y, r, c) => {
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

function layout() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  const s = h / 720;
  ctx.setTransform(DPR * s, 0, 0, DPR * s, 0, 0);
  dw = w / s;
}

function faceX(p) {
  return p < BREAK_AT ? FACE_START + (p / BREAK_AT) * (FACE_END - FACE_START) : FACE_END;
}

function drawSkySide() {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#131624');
  g.addColorStop(0.75, '#2c2233');
  g.addColorStop(1, '#4b3238');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PORTAL, GROUND);
  for (let i = 0; i < 9; i++) dot(40 + i * 63, 30 + ((i * 37) % 150), 1.2, 'rgba(226,222,205,0.5)');
  ctx.fillStyle = '#0e0f16';
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  ctx.lineTo(0, 216);
  ctx.quadraticCurveTo(160, 186, 320, 214);
  ctx.quadraticCurveTo(470, 238, PORTAL, 224);
  ctx.lineTo(PORTAL, GROUND);
  ctx.closePath();
  ctx.fill();
  rect(470, 150, 4, 100, '#0d0e14');
  rect(462, 142, 20, 10, '#0d0e14');
  ctx.fillStyle = 'rgba(255,214,150,0.07)';
  ctx.beginPath();
  ctx.moveTo(472, 152);
  ctx.lineTo(408, GROUND);
  ctx.lineTo(536, GROUND);
  ctx.closePath();
  ctx.fill();
  dot(472, 250, 30, 'rgba(255,214,150,0.1)');
  rect(524, 214, 46, 36, '#12141e');
  rect(576, 222, 40, 28, '#12141e');
  ctx.strokeStyle = '#262a38';
  ctx.lineWidth = 2;
  ctx.strokeRect(524, 214, 46, 36);
  ctx.strokeRect(576, 222, 40, 28);
  rect(608, 148, 4, 102, '#0d0e14');
  ctx.strokeStyle = '#0d0e14';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(580, 154);
  ctx.lineTo(648, 160);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(608, 148);
  ctx.lineTo(636, 158);
  ctx.stroke();
}

function drawGround() {
  rect(0, GROUND, TRENCH_L, 470, '#221b14');
  rect(0, GROUND, TRENCH_L, 4, '#3a2e20');
  rect(TRENCH_L, GROUND, PORTAL - TRENCH_L, 16, '#241d15');
  rect(TRENCH_L, GROUND + 14, 10, 570 - GROUND - 14, '#4e483e');
  rect(PORTAL - 10, GROUND + 14, 10, 570 - GROUND - 14, '#453f34');
  for (let y = 296; y < 560; y += 88) {
    rect(TRENCH_L + 10, y, PORTAL - TRENCH_L - 20, 9, '#514b40');
    dot((TRENCH_L + PORTAL) / 2, y + 4, 7, '#3a352c');
  }
  rect(TRENCH_L, 570, PORTAL - TRENCH_L, 150, '#1d1712');
  ctx.strokeStyle = '#3a362e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(TRENCH_L, 556);
  ctx.lineTo(FACE_END + 60, 556);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(TRENCH_L, 562);
  ctx.lineTo(FACE_END + 60, 562);
  ctx.stroke();
}

function drawStrata() {
  [
    [0, 140, '#38302a'],
    [140, 260, '#443a30'],
    [260, 390, '#4e4034'],
    [390, 500, '#3c322a'],
    [500, 620, '#483c30'],
    [620, 720, '#332b24'],
  ].forEach(([y0, y1, c]) => rect(PORTAL, y0, dw - PORTAL, y1 - y0, c));
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  [140, 260, 390, 500, 620].forEach((y) => ctx.fillRect(PORTAL, y - 1, dw - PORTAL, 2));
  rect(PORTAL, 0, 12, GROUND + 14, 'rgba(0,0,0,0.25)');
  ctx.strokeStyle = '#0d0b08';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(PORTAL, 0);
  ctx.lineTo(PORTAL, GROUND + 14);
  ctx.moveTo(PORTAL, 570);
  ctx.lineTo(PORTAL, 720);
  ctx.stroke();
}

function drawCracks(q) {
  if (q <= 0.05 || q >= 0.6) return;
  const k = clamp01((q - 0.05) / 0.5);
  ctx.strokeStyle = '#0f0d0b';
  ctx.lineWidth = 3;
  [
    [FACE_END, 300, FACE_END + 60, 210],
    [FACE_END, 420, FACE_END + 110, 470],
    [FACE_END, 520, FACE_END + 70, 620],
  ].forEach(([x0, y0, x1, y1]) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k * 0.7);
    ctx.stroke();
  });
}

function drawValley(q, t) {
  const a = clamp01((q - 0.42) / 0.34);
  if (a <= 0) return;
  const x0 = FACE_END;
  ctx.save();
  ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, BORE_T, 0, 470);
  g.addColorStop(0, '#ffe3ae');
  g.addColorStop(0.7, '#cfe0ea');
  g.addColorStop(1, '#a9c8de');
  ctx.fillStyle = g;
  ctx.fillRect(x0, BORE_T, dw - x0, 470 - BORE_T);
  dot(x0 + 116, 322, 52, 'rgba(255,244,210,0.4)');
  dot(x0 + 116, 322, 26, '#fff4d2');
  ctx.fillStyle = '#7a5c40';
  ctx.beginPath();
  ctx.moveTo(x0, 470);
  ctx.quadraticCurveTo(x0 + 60, 408, x0 + 130, 442);
  ctx.quadraticCurveTo(x0 + 190, 466, dw, 436);
  ctx.lineTo(dw, 470);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a4432';
  ctx.beginPath();
  ctx.moveTo(x0, 470);
  ctx.quadraticCurveTo(x0 + 90, 452, dw, 466);
  ctx.lineTo(dw, 470);
  ctx.closePath();
  ctx.fill();
  rect(x0, 470, dw - x0, 12, '#d8e6e8');
  rect(x0, 482, dw - x0, BORE_B - 482, '#8a6a48');
  rect(x0, BORE_B - 10, dw - x0, 10, '#6e523a');
  dot(x0 + 26, 556, 14, '#6e5844');
  dot(x0 + 64, 560, 9, '#5e4a38');
  ctx.restore();
  const fl = ctx.createLinearGradient(x0, 0, PORTAL + 60, 0);
  fl.addColorStop(0, `rgba(255,214,150,${0.4 * a})`);
  fl.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = fl;
  ctx.fillRect(PORTAL + 60, BORE_T, x0 - PORTAL - 60, BORE_B - BORE_T);
  ctx.fillStyle = `rgba(255,224,172,${0.1 * a})`;
  ctx.beginPath();
  ctx.moveTo(x0, BORE_T + 6);
  ctx.lineTo(PORTAL + 120, BORE_T + 70);
  ctx.lineTo(PORTAL + 120, BORE_T + 150);
  ctx.lineTo(x0, BORE_T + 44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x0, BORE_B - 8);
  ctx.lineTo(PORTAL + 120, BORE_B - 60);
  ctx.lineTo(PORTAL + 120, BORE_B - 140);
  ctx.lineTo(x0, BORE_B - 46);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 10; i++) {
    const mx = x0 - ((t * 26 + i * 137) % 460);
    const my = 300 + ((i * 53) % 190);
    dot(mx, my, 2.2, `rgba(255,232,192,${0.5 * a})`);
  }
}

function drawBore(fx) {
  ctx.fillStyle = '#161210';
  ctx.fillRect(PORTAL, BORE_T, Math.max(0, fx - PORTAL), BORE_B - BORE_T);
  const tail = fx - 276;
  for (let x = PORTAL + 34; x < tail - 6; x += 62) {
    ctx.strokeStyle = '#6b6355';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, BORE_T + 6);
    ctx.lineTo(x, BORE_B - 6);
    ctx.stroke();
    ctx.fillStyle = '#4a4438';
    ctx.fillRect(x - 3, BORE_T + 10, 6, 6);
    ctx.fillRect(x - 3, BORE_B - 16, 6, 6);
  }
  ctx.strokeStyle = '#5a5348';
  ctx.lineWidth = 4;
  const end = Math.max(PORTAL, tail);
  ctx.beginPath();
  ctx.moveTo(PORTAL, BORE_T + 12);
  ctx.lineTo(end, BORE_T + 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(PORTAL, BORE_B - 12);
  ctx.lineTo(end, BORE_B - 12);
  ctx.stroke();
  if (fx - PORTAL > 120) {
    dot(fx - 46, 562, 16, '#3a3026');
    dot(fx - 78, 566, 11, '#332a20');
    dot(fx - 24, 566, 9, '#30281e');
  }
}

function drawChips(fx, t, q) {
  if (q > 0.55) return;
  for (let k = 0; k < CHIP_COUNT; k++) {
    const cyc = (t * 0.55 + k * 0.147) % 1;
    const spd = 130 + (k % 5) * 42;
    const x = fx - 12 - cyc * spd * 0.55;
    const y = 396 + (k % 4) * 30 - cyc * 90 + cyc * cyc * 230;
    const s = 3 + (k % 3) * 1.6;
    ctx.fillStyle = ['#8a765a', '#a3896a', '#6a5842'][k % 3];
    ctx.fillRect(x, y, s + 2, s);
  }
  ctx.fillStyle = 'rgba(200,188,168,0.12)';
  ctx.beginPath();
  ctx.ellipse(fx - 26, 384, 46 + 6 * Math.sin(t * 2.6), 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(fx - 20, 456, 38, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 5; k++) {
    const al = Math.max(0, Math.sin(t * 11 + k * 2.4));
    if (al > 0.3) dot(fx - 16 - (k % 3) * 12, AXIS + (k - 2) * 24, 2, `rgba(255,210,122,${al})`);
  }
}

function drawMachine(n, t, q) {
  rect(n - 510, 238, 386, 10, '#4a443a');
  rect(n - 500, 248, 8, 86, '#3f3a32');
  rect(n - 138, 248, 8, 86, '#3f3a32');
  ctx.strokeStyle = '#57503f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(n - 496, 268);
  ctx.lineTo(n - 134, 268);
  ctx.stroke();
  ctx.fillStyle = '#3a352c';
  for (let x = n - 480; x < n - 150; x += 42) ctx.fillRect(x, 272, 6, 6);
  for (let i = 0; i < 7; i++) {
    const cx = n - 138 - ((t * BELT_SPEED + i * 58) % 352);
    ctx.fillStyle = '#46403a';
    ctx.beginPath();
    ctx.ellipse(cx, 260, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e564c';
    ctx.beginPath();
    ctx.ellipse(cx - 3, 257, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const g = ctx.createLinearGradient(0, 330, 0, 500);
  g.addColorStop(0, '#5a554b');
  g.addColorStop(1, '#37332c');
  ctx.fillStyle = g;
  ctx.fillRect(n - 496, 330, 452, 170);
  ctx.strokeStyle = '#2c2822';
  ctx.lineWidth = 2;
  for (let x = n - 440; x < n - 44; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, 334);
    ctx.lineTo(x, 496);
    ctx.stroke();
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(n - 496, 468, 452, 16);
  ctx.clip();
  for (let x = n - 500; x < n - 30; x += 26) {
    ctx.fillStyle = ((x / 26) | 0) % 2 ? '#c8862a' : '#26221c';
    ctx.beginPath();
    ctx.moveTo(x, 484);
    ctx.lineTo(x + 14, 468);
    ctx.lineTo(x + 26, 468);
    ctx.lineTo(x + 12, 484);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  rect(n - 212, 286, 66, 44, '#454036');
  rect(n - 204, 294, 40, 22, 'rgba(255,223,158,0.92)');
  ctx.strokeStyle = '#2c2822';
  ctx.lineWidth = 2;
  ctx.strokeRect(n - 204, 294, 40, 22);
  rect(n - 400, 500, 64, 26, '#3f3a32');
  rect(n - 186, 500, 64, 26, '#3f3a32');
  rect(n - 502, 330, 10, 170, '#2f2b25');
  ctx.fillStyle = '#4a453c';
  ctx.beginPath();
  ctx.ellipse(n, AXIS, 26, 150, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d574c';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = '#57503f';
  ctx.lineWidth = 7;
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(n, AXIS);
    ctx.lineTo(n + Math.cos(a) * 18, AXIS + Math.sin(a) * 142);
    ctx.stroke();
    ctx.fillStyle = '#6a6458';
    ctx.beginPath();
    ctx.arc(n + Math.cos(a) * 24, AXIS + Math.sin(a) * 146, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  dot(n, AXIS, 15, '#d8682c');
  dot(n, AXIS, 6, '#8a3f18');
}

function drawRim(n, q) {
  if (q <= 0.15) return;
  const a = clamp01((q - 0.15) / 0.5);
  ctx.strokeStyle = `rgba(255,207,138,${0.75 * a})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(n, AXIS, 26, 150, 0, -1.1, 1.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(n - 210, 330);
  ctx.lineTo(n - 44, 330);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(n - 212, 286);
  ctx.lineTo(n - 146, 286);
  ctx.stroke();
}

let lastP = -1;
function frame(now) {
  const t = now / 1000;
  const range = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const p = Math.min(1, Math.max(0, (window.scrollY || 0) / range));
  ctx.clearRect(0, 0, dw, 720);
  const q = clamp01((p - BREAK_AT) / (1 - BREAK_AT));
  const fx = faceX(p);
  drawSkySide();
  drawGround();
  drawStrata();
  drawCracks(q);
  drawValley(q, t);
  drawBore(fx);
  drawChips(fx, t, q);
  drawMachine(fx - 26, t, q);
  drawRim(fx - 26, q);
  if (p !== lastP) {
    lastP = p;
    advOut.textContent = `${Math.round(p * 2310).toLocaleString('en-US')} m`;
  }
  requestAnimationFrame(frame);
}

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
